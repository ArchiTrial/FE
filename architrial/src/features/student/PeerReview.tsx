import { useState } from "react";
import { Star } from "lucide-react";

const CRITERIA = [
  ["contrib", "Đóng góp"],
  ["punctual", "Đúng hạn"],
  ["collab", "Phối hợp"],
  ["skill", "Chuyên môn"],
] as const;

const TAGS = [
  "Chủ động, hỗ trợ bạn",
  "Hoàn thành đúng phần việc",
  "Cần phản hồi nhanh hơn",
  "Thỉnh thoảng trễ hạn",
];

const AVATAR_COLORS = ["#2246cf", "#0a7c72", "#0f7a44", "#8a5a00", "#c23b5a", "#6045e2"];
// TODO(BE): Replace DEFAULT_PEER_AVG with real backend peer review aggregation.
const DEFAULT_PEER_AVG = { contrib: 4.4, punctual: 4.0, collab: 4.4, skill: 4.4 };

function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

function shortName(name: string) {
  const parts = name.trim().split(/\s+/);
  return parts[parts.length - 1] || name;
}

function RadarChart({
  peerAvg,
  selfRating,
}: {
  peerAvg: Record<string, number>;
  selfRating?: Record<string, number>;
}) {
  const cx = 140,
    cy = 128,
    maxR = 80;
  // Axes: top, right, bottom, left
  const angles = [-Math.PI / 2, 0, Math.PI / 2, Math.PI];
  const point = (i: number, value: number) => {
    const r = (Math.max(0, Math.min(5, value)) / 5) * maxR;
    return [cx + r * Math.cos(angles[i]), cy + r * Math.sin(angles[i])];
  };
  const poly = (vals: number[]) => vals.map((v, i) => point(i, v).join(",")).join(" ");
  const peerVals = CRITERIA.map(([k]) => peerAvg[k] || 0);
  const selfVals = selfRating ? CRITERIA.map(([k]) => selfRating[k] || 0) : null;
  const labelPos = [
    { x: cx, y: cy - maxR - 14, anchor: "middle" as const },
    { x: cx + maxR + 14, y: cy + 4, anchor: "start" as const },
    { x: cx, y: cy + maxR + 22, anchor: "middle" as const },
    { x: cx - maxR - 14, y: cy + 4, anchor: "end" as const },
  ];

  return (
    <div className="peerRadarWrap">
      <svg
        viewBox="0 0 280 256"
        className="peerRadar"
        role="img"
        aria-label="Biểu đồ đánh giá bốn tiêu chí"
      >
        {[1, 2, 3, 4, 5].map((lv) => (
          <polygon
            key={lv}
            points={poly([lv, lv, lv, lv])}
            fill={lv === 5 ? "var(--bg)" : "none"}
            stroke="var(--line)"
            strokeWidth="1"
          />
        ))}
        {angles.map((_, i) => {
          const [x, y] = point(i, 5);
          return (
            <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke="var(--line)" strokeWidth="1" />
          );
        })}
        <polygon
          points={poly(peerVals)}
          fill="rgba(50, 75, 224, 0.18)"
          stroke="#2f4be0"
          strokeWidth="2"
        />
        {selfVals && (
          <polygon
            points={poly(selfVals)}
            fill="rgba(181, 108, 0, 0.16)"
            stroke="#b56c00"
            strokeWidth="2"
          />
        )}
        {CRITERIA.map(([k, label], i) => (
          <text
            key={k}
            x={labelPos[i].x}
            y={labelPos[i].y}
            textAnchor={labelPos[i].anchor}
            fontSize="12.5"
            fill="var(--text)"
            fontWeight="500"
          >
            {label}
          </text>
        ))}
      </svg>
      <div className="peerLegend">
        <span>
          <i style={{ background: "#2f4be0" }} />
          Bạn bè đánh giá
        </span>
        <span>
          <i style={{ background: "#b56c00" }} />
          Tự đánh giá
        </span>
      </div>
    </div>
  );
}

export default function PeerReview({
  group,
  me,
  reviewerKey = "@me",
  savedReviews = {},
  onSave,
  notify,
}: {
  group: any;
  me: string;
  reviewerKey?: string;
  savedReviews?: Record<string, any>;
  onSave: (
    targetKey: string,
    review: { scores: Record<string, number>; tags: string[]; note: string; at: string },
  ) => void;
  notify: (msg: string) => void;
}) {
  const label = (n: string) => (n === "@me" ? me : n);
  const storeKey = (n: string) => (n === "@me" ? me : n);
  const members: string[] = group.members || [];
  const isNested = (obj: any) =>
    obj &&
    typeof obj === "object" &&
    Object.values(obj).some((v: any) => v && typeof v === "object" && !v.scores);
  const myReviews: Record<string, any> = isNested(savedReviews)
    ? savedReviews[reviewerKey] || {}
    : {};
  const selfMember = members.find((m) => label(m) === me) || "@me";
  const [selected, setSelected] = useState<string>(selfMember);
  const currentTarget = members.includes(selected) ? selected : selfMember;
  const currentStoreKey = storeKey(currentTarget);
  const existing = myReviews[currentStoreKey] || myReviews[currentTarget];

  const [scores, setScores] = useState<Record<string, number>>(existing?.scores || {});
  const [tags, setTags] = useState<string[]>(existing?.tags || []);
  const [note, setNote] = useState<string>(existing?.note || "");

  const pickMember = (key: string) => {
    setSelected(key);
    const rev = myReviews[storeKey(key)] || myReviews[key];
    setScores(rev?.scores || {});
    setTags(rev?.tags || []);
    setNote(rev?.note || "");
  };

  const toggleTag = (tag: string) => {
    setTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));
  };

  const filled = CRITERIA.every(([k]) => (scores[k] || 0) >= 1);
  const submit = () => {
    if (!filled) return;
    onSave(currentStoreKey, { scores, tags, note: note.trim(), at: new Date().toISOString() });
    notify(
      currentTarget === selfMember
        ? "Đã lưu tự đánh giá của bạn"
        : `Đã lưu đánh giá cho ${label(currentTarget)}`,
    );
  };

  const selfRating = (myReviews[me] || myReviews[selfMember])?.scores;
  const incoming = isNested(savedReviews)
    ? Object.entries<any>(savedReviews)
        .filter(([rKey]) => rKey !== reviewerKey)
        .map(([, map]) => map?.[me]?.scores || map?.[selfMember]?.scores)
        .filter(Boolean)
    : [];
  const computedPeerAvg = incoming.length
    ? Object.fromEntries(
        CRITERIA.map(([k]) => [
          k,
          incoming.reduce((s, sc) => s + (Number(sc[k]) || 0), 0) / incoming.length,
        ]),
      )
    : DEFAULT_PEER_AVG;

  return (
    <div className="peerGrid">
      <section className="box peerCard">
        <div>
          <h2>Đánh giá thành viên {group.name || group.id}</h2>
          <p className="muted">
            Bấm sao, không cần gõ. Bạn bè chỉ thấy điểm trung bình, không biết ai chấm.
          </p>
        </div>

        <div className="peerMembers" role="tablist" aria-label="Chọn thành viên đánh giá">
          {members.map((m, i) => {
            const isMe = m === selfMember;
            const active = currentTarget === m;
            const done = !!(myReviews[storeKey(m)] || myReviews[m]);
            const displayName = label(m);
            return (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={active}
                className={"peerMemberPill " + (active ? "active" : "")}
                onClick={() => pickMember(m)}
              >
                <span
                  className="peerAvatar"
                  style={{ background: AVATAR_COLORS[i % AVATAR_COLORS.length] }}
                >
                  {initials(displayName)}
                </span>
                <span>{isMe ? "Bản thân" : shortName(displayName)}</span>
                {done && <i className="peerDoneDot" title="Đã đánh giá" />}
              </button>
            );
          })}
        </div>

        <div className="peerCriteria">
          {CRITERIA.map(([key, name]) => {
            const val = scores[key] || 0;
            return (
              <div className="peerRow" key={key}>
                <strong>{name}</strong>
                <div className="peerStars" role="group" aria-label={name}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      className={"peerStar " + (star <= val ? "on" : "")}
                      aria-label={`${name}: ${star} sao`}
                      aria-pressed={val === star}
                      onClick={() => setScores((prev) => ({ ...prev, [key]: star }))}
                    >
                      <Star size={20} fill={star <= val ? "currentColor" : "none"} />
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        <div className="peerTags">
          {TAGS.map((tag) => (
            <button
              key={tag}
              type="button"
              aria-pressed={tags.includes(tag)}
              className={"peerTag " + (tags.includes(tag) ? "on" : "")}
              onClick={() => toggleTag(tag)}
            >
              {tag}
            </button>
          ))}
        </div>

        <input
          className="peerNote"
          placeholder="Nhận xét thêm (không bắt buộc)"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />

        <div>
          <button type="button" className="peerSubmit" disabled={!filled} onClick={submit}>
            {!filled ? "Chấm đủ 4 tiêu chí" : existing ? "Cập nhật đánh giá" : "Gửi đánh giá"}
          </button>
        </div>
      </section>

      <section className="box peerCard">
        <h2>Góc nhìn về bạn</h2>
        <RadarChart peerAvg={computedPeerAvg} selfRating={selfRating} />
        <small className="muted">
          {incoming.length
            ? `Trung bình từ ${incoming.length} lượt đánh giá ẩn danh của thành viên trong nhóm.`
            : "Chưa có thành viên khác đánh giá bạn (đường xanh đang hiển thị dữ liệu mẫu)."}
        </small>
      </section>
    </div>
  );
}
