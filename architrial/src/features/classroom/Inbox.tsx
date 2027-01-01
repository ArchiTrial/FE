import { useState } from "react";
import { seed } from "./Groups";

const KINDS = {
  system: "Hệ thống",
  tasks: "Bài tập",
  submissions: "Bài nộp",
  grades: "Điểm và xếp hạng",
};

export function buildInbox(base, data, role, prefs, can, classes: any[] = []) {
  const extra: any[] = [];
  if (role === 0) {
    const classCodes = new Set<string>(
      classes.length ? classes.map((c) => c[0]) : data.classCodes || [],
    );
    const hasClasses = classCodes.size > 0;
    const ownerOfClass = (code: string) => data.classMeta?.[code]?.ownerId || "instructor";
    const mineInClass = (code) =>
      data.groups.find((id) => {
        const g = { ...seed[id], ...data.groupMeta?.[id] };
        return (
          (g.classCode || "SE1845") === code &&
          g.status !== "Đã giải thể" &&
          g.members?.includes("@me")
        );
      });
    (data.notices || []).forEach((n) => {
      if (
        hasClasses &&
        classCodes.has(n.code) &&
        n.status === "Đã công bố" &&
        new Date(n.at) <= new Date() &&
        ["Toàn lớp", mineInClass(n.code)].includes(n.target)
      )
        extra.push(["tasks", "class", "Thông báo lớp: " + n.title, n.id + n.at]);
    });
    const sent = data.allSnapshots || data.snapshots;
    (data.assignments || []).forEach((t) => {
      const m = { status: "Đã công bố", ...data.meta?.[t] };
      const inClass =
        hasClasses &&
        (m.classCode && m.classCode !== "Tất cả lớp"
          ? classCodes.has(m.classCode)
          : [...classCodes].some((c) => ownerOfClass(c) === (m.ownerId || "instructor")));
      if (!inClass || m.status !== "Đã công bố" || sent.some((x) => x.task === t)) return;
      if (m.dueMode === "days" && !m.start) {
        extra.push([
          "tasks",
          "task",
          `Chưa bắt đầu (${m.durationDays || 7} ngày): ` + t,
          "unstarted|" + t,
        ]);
        return;
      }
      if (!m.due) return;
      const left = +new Date(m.due) - Date.now();
      extra.push([
        "tasks",
        "task",
        (left < 0 ? "Quá hạn: " : left < 3 * 864e5 ? "Sắp đến hạn: " : "Bài tập mới: ") + t,
        m.due,
      ]);
    });
    (data.groupRequests || []).forEach((r) => {
      if (r.who !== "@me") return;
      if (r.type === "invite" && r.status === "Đang chờ")
        extra.push(["system", "group", "Lời mời vào nhóm " + r.group, r.id, r]);
      if (r.type === "join" && ["Đã chấp nhận", "Đã từ chối"].includes(r.status))
        extra.push(["system", "group", "Yêu cầu vào nhóm " + r.group + ": " + r.status, r.id]);
    });
    (data.events || []).forEach((e) =>
      extra.push(["system", e.dest === "groups" ? "group" : e.dest, e.label, e.at]),
    );
    const hasPublishedRanking =
      hasClasses &&
      Object.values<any>(data.ranking?.snapshots || {}).some(
        (s) =>
          s?.published &&
          (s.code
            ? classCodes.has(s.code)
            : s.classCodes?.length
              ? s.classCodes.some((cc) => classCodes.has(cc))
              : false),
      );
    if (hasPublishedRanking) extra.push(["grades", "rank", "Bảng xếp hạng đã được công bố"]);
    Object.entries<any>(data.grading || {}).forEach(([task, g]) => {
      if (g.review?.status === "Cần chỉnh sửa")
        extra.push(["submissions", "submit", "Yêu cầu chỉnh sửa: " + task, g.review.note]);
      if (g.appeal?.reply)
        extra.push(["grades", "grade", "Trả lời phúc khảo: " + task, g.appeal.reply]);
    });
    // Peer review notifications between group leader and members
    (data.groups || []).forEach((gid) => {
      const g = { ...seed[gid], ...data.groupMeta?.[gid] };
      if (!g || g.status === "Đã giải thể" || !g.peerReviews) return;
      const code = g.classCode || "SE1845";
      if (!hasClasses || !classCodes.has(code)) return;
      const gName = g.name || gid;
      const isLeader = g.leader === "@me";
      const reviews = g.peerReviews;
      const isNested = Object.values(reviews).some(
        (v: any) => v && typeof v === "object" && !v.scores,
      );
      const flat: Record<string, any> = {};
      if (isNested) {
        Object.values<any>(reviews).forEach((bucket) => {
          if (!bucket || typeof bucket !== "object") return;
          Object.entries<any>(bucket).forEach(([k, v]) => {
            if (v && v.scores) flat[k] = v;
          });
        });
      } else {
        Object.assign(flat, reviews);
      }
      const myName = data.members?.[0] || "";
      if (isLeader) {
        Object.entries<any>(flat).forEach(([target, rev]) => {
          if (!rev || target === "@me" || target === myName) return;
          if (rev.status === "disputed") {
            extra.push([
              "system",
              "group",
              `${target} đã từ chối đánh giá (${gName}): ${rev.memberReason || "Xem lý do"}`,
              "pr-disputed|" + gid + "|" + target + "|" + (rev.memberAt || ""),
              undefined,
              { groupId: gid, target },
            ]);
          } else if (rev.status === "accepted") {
            extra.push([
              "system",
              "group",
              `${target} đã chấp nhận đánh giá (${gName})`,
              "pr-accepted|" + gid + "|" + target + "|" + (rev.memberAt || ""),
              undefined,
              { groupId: gid, target },
            ]);
          }
        });
      } else if (g.members?.includes("@me")) {
        const myRev = flat[myName] || flat["@me"];
        if (myRev?.status === "pending") {
          extra.push([
            "system",
            "group",
            `Trưởng nhóm đã gửi đánh giá cho bạn (${gName}) — hãy chấp nhận hoặc phản hồi`,
            "pr-pending|" + gid + "|" + (myRev.at || ""),
            undefined,
            { groupId: gid, target: myName },
          ]);
        } else if (myRev?.status === "rejected_appeal") {
          extra.push([
            "system",
            "group",
            `Trưởng nhóm giữ nguyên đánh giá (${gName}): ${myRev.leaderReply || ""}`,
            "pr-reply|" + gid + "|" + (myRev.leaderReplyAt || ""),
            undefined,
            { groupId: gid, target: myName },
          ]);
        }
      }
    });
  }
  const stamp = {
    submissions: (data.snapshots || []).length,
    grades: JSON.stringify(Object.values<any>(data.grading || {}).map((g) => g.published)),
  };
  return [...base, ...extra.filter(([k, dest]) => prefs.alerts?.[k] !== false && can(dest))].map(
    ([kind, dest, label, mark, invite, peerMeta]) => ({
      id: [kind, label, mark ?? stamp[kind] ?? ""].join("|"),
      kind,
      dest,
      label,
      invite,
      peerMeta,
    }),
  );
}

const tone = (label) => {
  const c = /^Quá hạn/.test(label)
    ? "var(--red)"
    : /sắp đến hạn|^Yêu cầu chỉnh sửa/i.test(label)
      ? "var(--amber)"
      : "";
  return c
    ? { color: c, borderColor: c, background: `color-mix(in srgb, ${c} 12%, transparent)` }
    : undefined;
};

export default function Inbox({ items, state, save, go, onAnswerInvite, onFocusPeerReview }: any) {
  const [kind, setKind] = useState("");
  const unread = items.filter((n) => !state.read.includes(n.id));
  const read = (ids) => save({ ...state, read: [...new Set([...state.read, ...ids])] });
  const rows = items.filter((n) => !kind || n.kind === kind);
  return (
    <div className="stack">
      <div className="row flex-wrap">
        <strong>{unread.length} chưa đọc</strong>
        <select aria-label="Loại thông báo" value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="">Tất cả</option>
          {Object.entries(KINDS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <button disabled={!unread.length} onClick={() => read(unread.map((n) => n.id))}>
          Đánh dấu tất cả đã đọc
        </button>
      </div>
      {!rows.length && <p>Không có thông báo.</p>}
      {rows.map((n) => (
        <div className="stack" key={n.id} style={{ gap: 6 }}>
          <div className="row">
            <button
              className="whitespace-normal h-auto min-h-10 flex-1 text-left"
              style={tone(n.label)}
              onClick={() => {
                read([n.id]);
                if (n.peerMeta && onFocusPeerReview) onFocusPeerReview(n.peerMeta);
                else go(n.dest);
              }}
            >
              {state.read.includes(n.id) ? n.label : <strong>{n.label} (mới)</strong>}
            </button>
            <button
              className="shrink-0"
              onClick={() =>
                state.read.includes(n.id)
                  ? save({ ...state, read: state.read.filter((x) => x !== n.id) })
                  : read([n.id])
              }
            >
              {state.read.includes(n.id) ? "Chưa đọc" : "Đã đọc"}
            </button>
            <button
              className="danger"
              onClick={() => save({ ...state, gone: [...state.gone, n.id] })}
            >
              Xóa
            </button>
          </div>
          {n.invite && onAnswerInvite && (
            <div className="row justify-end" style={{ gap: 6 }}>
              <button
                className="primary"
                onClick={() => {
                  onAnswerInvite(n.invite, "Đã chấp nhận");
                  read([n.id]);
                }}
              >
                Chấp nhận lời mời
              </button>
              <button
                onClick={() => {
                  onAnswerInvite(n.invite, "Đã từ chối");
                  read([n.id]);
                }}
              >
                Từ chối
              </button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
