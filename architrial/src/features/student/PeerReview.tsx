import { useEffect, useRef, useState } from "react";
import { Check, MessageSquareWarning, Star, X } from "lucide-react";
import { Badge, Modal } from "@/components/ui";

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

export type PeerReviewStatus = "pending" | "accepted" | "disputed" | "rejected_appeal";

export type PeerReviewEntry = {
  scores: Record<string, number>;
  tags: string[];
  note: string;
  by?: string;
  byId?: string;
  at: string;
  status?: PeerReviewStatus;
  memberReason?: string;
  memberAt?: string;
  leaderReply?: string;
  leaderReplyAt?: string;
};

const STATUS_META: Record<PeerReviewStatus, { label: string; tone: string }> = {
  pending: { label: "Chờ thành viên xác nhận", tone: "blue" },
  accepted: { label: "Đã chấp nhận", tone: "green" },
  disputed: { label: "Từ chối — cần xem lại", tone: "red" },
  rejected_appeal: { label: "Giữ nguyên đánh giá", tone: "amber" },
};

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

// Read leader-scoped reviews directly (compatible with legacy nested savedReviews[reviewerId][target]).
export function leaderReviewsOf(savedReviews: Record<string, any> | undefined, leaderName: string): Record<string, PeerReviewEntry> {
  if (!savedReviews || typeof savedReviews !== "object") return {};
  const vals = Object.values(savedReviews);
  const looksNested = vals.some((v: any) => v && typeof v === "object" && !v.scores);
  if (!looksNested) return savedReviews as Record<string, PeerReviewEntry>;
  const merged: Record<string, PeerReviewEntry> = {};
  Object.values<any>(savedReviews).forEach((bucket) => {
    if (!bucket || typeof bucket !== "object") return;
    Object.entries<any>(bucket).forEach(([target, rev]) => {
      if (rev && typeof rev === "object" && rev.scores) {
        if (!merged[target] || rev.by === leaderName || (rev.at || "") >= (merged[target].at || "")) {
          merged[target] = rev;
        }
      }
    });
  });
  return merged;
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
          Đánh giá trưởng nhóm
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
  focusTarget = null,
  onClearFocus,
  onSave,
  notify,
}: {
  group: any;
  me: string;
  reviewerKey?: string;
  savedReviews?: Record<string, any>;
  focusTarget?: { groupId: string; target: string; nonce: number } | null;
  onClearFocus?: () => void;
  onSave: (targetKey: string, review: PeerReviewEntry) => void;
  notify: (msg: string) => void;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const label = (n: string) => (n === "@me" ? me : n);
  const storeKey = (n: string) => (n === "@me" ? me : n);
  const members: string[] = group.members || [];
  const leaderName = label(group.leader || "");
  const isLeader = group.leader === "@me" || leaderName === me;
  const reviews = leaderReviewsOf(savedReviews, leaderName);
  const selfMember = members.find((m) => label(m) === me) || "@me";

  const [selected, setSelected] = useState<string>(selfMember);
  const currentTarget = members.includes(selected) ? selected : selfMember;
  const currentStoreKey = storeKey(currentTarget);
  const existing = reviews[currentStoreKey] || reviews[currentTarget];
  const myReview = reviews[me] || reviews[selfMember];

  const [scores, setScores] = useState<Record<string, number>>(existing?.scores || {});
  const [tags, setTags] = useState<string[]>(existing?.tags || []);
  const [note, setNote] = useState<string>(existing?.note || "");
  const [rejectModal, setRejectModal] = useState<null | "member" | "leader">(null);
  const [reason, setReason] = useState("");

  const pickMember = (key: string) => {
    setSelected(key);
    const rev = reviews[storeKey(key)] || reviews[key];
    setScores(rev?.scores || {});
    setTags(rev?.tags || []);
    setNote(rev?.note || "");
  };

  useEffect(() => {
    if (!focusTarget || focusTarget.groupId !== group.id) return;
    if (isLeader) {
      const hit = members.find(
        (m) => label(m) === focusTarget.target || storeKey(m) === focusTarget.target || m === focusTarget.target,
      );
      if (hit) pickMember(hit);
    }
    rootRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    onClearFocus?.();
  }, [focusTarget?.nonce]);

  const toggleTag = (tag: string) => {
    setTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));
  };

  const filled = CRITERIA.every(([k]) => (scores[k] || 0) >= 1);
  const isSelfTarget = currentTarget === selfMember;
  const submitLeader = () => {
    if (!filled || !isLeader) return;
    const isResend = existing?.status === "disputed";
    onSave(currentStoreKey, {
      scores,
      tags,
      note: note.trim(),
      by: me,
      byId: reviewerKey,
      at: new Date().toISOString(),
      status: isSelfTarget ? "accepted" : "pending",
      memberReason: undefined,
      memberAt: undefined,
      leaderReply: undefined,
      leaderReplyAt: undefined,
    });
    notify(
      isSelfTarget
        ? "Đã lưu tự đánh giá của bạn"
        : isResend
          ? `Đã sửa và gửi lại đánh giá cho ${label(currentTarget)}`
          : `Đã gửi đánh giá cho ${label(currentTarget)} (chờ xác nhận)`,
    );
  };

  const acceptAsMember = () => {
    if (!myReview) return;
    onSave(me, {
      ...myReview,
      status: "accepted",
      memberAt: new Date().toISOString(),
    });
    notify("Bạn đã chấp nhận đánh giá của trưởng nhóm");
  };

  const confirmReject = () => {
    const clean = reason.trim();
    if (!clean) return;
    if (rejectModal === "member" && myReview) {
      onSave(me, {
        ...myReview,
        status: "disputed",
        memberReason: clean,
        memberAt: new Date().toISOString(),
      });
      notify("Đã gửi phản hồi từ chối kèm lý do cho trưởng nhóm");
    } else if (rejectModal === "leader" && existing) {
      onSave(currentStoreKey, {
        ...existing,
        status: "rejected_appeal",
        leaderReply: clean,
        leaderReplyAt: new Date().toISOString(),
      });
      notify(`Đã từ chối yêu cầu sửa đánh giá của ${label(currentTarget)}`);
    }
    setReason("");
    setRejectModal(null);
  };

  const peerAvg = myReview?.scores || DEFAULT_PEER_AVG;
  const selfRating = isLeader ? (reviews[me] || reviews[selfMember])?.scores : undefined;

  // Member (non-leader) read-only view with Accept / Reject
  if (!isLeader) {
    const st: PeerReviewStatus = myReview?.status || "pending";
    const stMeta = STATUS_META[st];
    return (
      <div className="peerGrid" ref={rootRef}>
        <section className="box peerCard">
          <div className="row justify-between flex-wrap">
            <div>
              <h2>Đánh giá của bạn · {group.name || group.id}</h2>
              <p className="muted">
                Chỉ trưởng nhóm ({leaderName || "—"}) có quyền đánh giá thành viên và bản thân.
              </p>
            </div>
            {myReview && <Badge tone={stMeta.tone}>{stMeta.label}</Badge>}
          </div>

          {!myReview ? (
            <div className="box stack">
              <strong>Chưa có đánh giá</strong>
              <p className="muted">
                Trưởng nhóm ({leaderName}) chưa gửi đánh giá cho bạn. Bạn sẽ nhận thông báo khi có
                đánh giá mới.
              </p>
            </div>
          ) : (
            <>
              <div className="peerCriteria">
                {CRITERIA.map(([key, name]) => {
                  const val = myReview.scores?.[key] || 0;
                  return (
                    <div className="peerRow" key={key}>
                      <strong>{name}</strong>
                      <div className="peerStars" aria-label={`${name}: ${val} trên 5 sao`}>
                        {[1, 2, 3, 4, 5].map((star) => (
                          <span
                            key={star}
                            className={"peerStar " + (star <= val ? "on" : "")}
                            aria-hidden="true"
                          >
                            <Star size={20} fill={star <= val ? "currentColor" : "none"} />
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              {myReview.tags?.length > 0 && (
                <div className="peerTags">
                  {myReview.tags.map((tag) => (
                    <span key={tag} className="peerTag on">
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              {myReview.note && (
                <div className="box">
                  <small className="muted">Nhận xét từ trưởng nhóm</small>
                  <p>{myReview.note}</p>
                </div>
              )}

              {st === "disputed" && (
                <div className="notice amber" role="status">
                  <strong>Bạn đã từ chối đánh giá này</strong>
                  <p>Lý do: {myReview.memberReason}</p>
                  <small>Đang chờ trưởng nhóm ({leaderName}) xem xét sửa lại hoặc phản hồi.</small>
                </div>
              )}

              {st === "rejected_appeal" && (
                <div className="notice amber" role="status">
                  <strong>Trưởng nhóm giữ nguyên đánh giá</strong>
                  <p>Lý do phản hồi: {myReview.leaderReply}</p>
                </div>
              )}

              {st === "accepted" && (
                <div className="box" style={{ background: "color-mix(in srgb, var(--green) 10%, var(--surface))" }}>
                  <strong className="green row">
                    <Check size={16} />
                    Bạn đã chấp nhận đánh giá này
                  </strong>
                </div>
              )}

              {(st === "pending" || st === "rejected_appeal") && (
                <div className="row flex-wrap">
                  <button type="button" className="primary" onClick={acceptAsMember}>
                    <Check size={15} />
                    Chấp nhận
                  </button>
                  <button
                    type="button"
                    className="danger"
                    onClick={() => {
                      setReason("");
                      setRejectModal("member");
                    }}
                  >
                    <X size={15} />
                    Từ chối (kèm lý do)
                  </button>
                </div>
              )}
            </>
          )}
        </section>

        <section className="box peerCard">
          <h2>Góc nhìn về bạn</h2>
          <RadarChart peerAvg={peerAvg} selfRating={selfRating} />
          <small className="muted">
            {myReview
              ? `Cập nhật từ đánh giá của trưởng nhóm ${leaderName}.`
              : "Chưa có đánh giá từ trưởng nhóm (biểu đồ đang hiển thị dữ liệu mẫu)."}
          </small>
        </section>

        {rejectModal === "member" && (
          <Modal title="Từ chối đánh giá" close={() => setRejectModal(null)}>
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                confirmReject();
              }}
            >
              <p className="muted">
                Nêu rõ lý do để trưởng nhóm ({leaderName}) xem xét điều chỉnh hoặc phản hồi lại cho
                bạn.
              </p>
              <label>
                Lý do từ chối *
                <textarea
                  autoFocus
                  required
                  rows={4}
                  placeholder="Ví dụ: Em đã hoàn thành phần API và test đúng hạn…"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </label>
              <div className="row justify-end">
                <button type="button" onClick={() => setRejectModal(null)}>
                  Hủy
                </button>
                <button className="danger" disabled={!reason.trim()}>
                  Gửi lý do từ chối
                </button>
              </div>
            </form>
          </Modal>
        )}
      </div>
    );
  }

  // Leader view: can evaluate all members + self, handle member rejections
  const existingStatus: PeerReviewStatus | undefined = existing
    ? isSelfTarget
      ? "accepted"
      : existing.status || "pending"
    : undefined;

  return (
    <div className="peerGrid" ref={rootRef}>
      <section className="box peerCard">
        <div className="row justify-between flex-wrap">
          <div>
            <h2>Đánh giá thành viên {group.name || group.id}</h2>
            <p className="muted">
              Bạn là trưởng nhóm — chỉ trưởng nhóm được đánh giá bản thân và các thành viên.
            </p>
          </div>
          {existingStatus && (
            <Badge tone={STATUS_META[existingStatus].tone}>
              {STATUS_META[existingStatus].label}
            </Badge>
          )}
        </div>

        <div className="peerMembers" role="tablist" aria-label="Chọn thành viên đánh giá">
          {members.map((m, i) => {
            const isMe = m === selfMember;
            const active = currentTarget === m;
            const rev = reviews[storeKey(m)] || reviews[m];
            const disputed = rev?.status === "disputed";
            const displayName = label(m);
            return (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={active}
                className={"peerMemberPill " + (active ? "active" : "")}
                onClick={() => pickMember(m)}
                title={
                  disputed
                    ? "Thành viên đã từ chối đánh giá — bấm để xem lý do"
                    : rev
                      ? STATUS_META[rev.status || "pending"].label
                      : "Chưa đánh giá"
                }
              >
                <span
                  className="peerAvatar"
                  style={{ background: AVATAR_COLORS[i % AVATAR_COLORS.length] }}
                >
                  {initials(displayName)}
                </span>
                <span>{isMe ? "Bản thân" : shortName(displayName)}</span>
                {rev && (
                  <i
                    className="peerDoneDot"
                    style={{
                      background: disputed
                        ? "var(--red)"
                        : rev.status === "accepted" || isMe
                          ? "var(--green)"
                          : "var(--accent)",
                    }}
                  />
                )}
              </button>
            );
          })}
        </div>

        {!isSelfTarget && existing?.status === "disputed" && (
          <div className="notice amber stack" role="alert">
            <strong className="row">
              <MessageSquareWarning size={16} />
              {label(currentTarget)} đã từ chối đánh giá này
            </strong>
            <p>Lý do: {existing.memberReason}</p>
            <small>
              Hãy chỉnh điểm phía dưới rồi bấm “Cập nhật & gửi lại”, hoặc từ chối yêu cầu sửa kèm
              lý do.
            </small>
            <div className="row flex-wrap">
              <button
                type="button"
                className="danger"
                onClick={() => {
                  setReason("");
                  setRejectModal("leader");
                }}
              >
                Từ chối yêu cầu sửa (kèm lý do)
              </button>
            </div>
          </div>
        )}

        {!isSelfTarget && existing?.status === "rejected_appeal" && (
          <div className="box">
            <small className="muted">Phản hồi từ chối bạn đã gửi</small>
            <p>{existing.leaderReply}</p>
          </div>
        )}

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

        <div className="row flex-wrap">
          <button type="button" className="peerSubmit" disabled={!filled} onClick={submitLeader}>
            {!filled
              ? "Chấm đủ 4 tiêu chí"
              : existing?.status === "disputed"
                ? "Cập nhật & gửi lại đánh giá"
                : existing
                  ? "Cập nhật đánh giá"
                  : isSelfTarget
                    ? "Lưu tự đánh giá"
                    : "Gửi đánh giá cho thành viên"}
          </button>
        </div>
      </section>

      <section className="box peerCard">
        <h2>Góc nhìn về bạn</h2>
        <RadarChart peerAvg={peerAvg} selfRating={selfRating} />
        <small className="muted">
          {myReview
            ? "Đánh giá tự thân của trưởng nhóm đã được lưu."
            : "Bạn chưa lưu tự đánh giá (biểu đồ đang hiển thị dữ liệu mẫu)."}
        </small>
      </section>

      {rejectModal === "leader" && (
        <Modal
          title={`Từ chối yêu cầu sửa · ${label(currentTarget)}`}
          close={() => setRejectModal(null)}
        >
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              confirmReject();
            }}
          >
            <p className="muted">
              Giải thích lý do giữ nguyên đánh giá hiện tại. {label(currentTarget)} sẽ nhận thông
              báo kèm lý do này.
            </p>
            <label>
              Lý do từ chối *
              <textarea
                autoFocus
                required
                rows={4}
                placeholder="Ví dụ: Đánh giá dựa trên tiến độ đã thống nhất trong sprint 2…"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </label>
            <div className="row justify-end">
              <button type="button" onClick={() => setRejectModal(null)}>
                Hủy
              </button>
              <button className="danger" disabled={!reason.trim()}>
                Xác nhận từ chối
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
