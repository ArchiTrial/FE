import { useState } from "react";
import { seed } from "./Groups";

const KINDS = { system: "Hệ thống", tasks: "Bài tập", submissions: "Bài nộp", grades: "Điểm và xếp hạng" };

export function buildInbox(base, data, role, prefs, can) {
  const extra: any[] = [];
  if (role === 0) {
    const mine = data.groups.find((id) => ({ ...seed[id], ...data.groupMeta?.[id] }).members?.includes("@me"));
    (data.notices || []).forEach((n) => {
      if (n.status === "Đã công bố" && new Date(n.at) <= new Date() && ["Toàn lớp", mine].includes(n.target)) extra.push(["tasks", "class", "Thông báo lớp: " + n.title, n.id + n.at]);
    });
    const sent = data.allSnapshots || data.snapshots;
    (data.assignments || []).forEach((t) => {
      const m = { due: "2026-06-24T23:59", status: "Đã công bố", ...data.meta?.[t] };
      if (m.status !== "Đã công bố" || sent.some((x) => x.task === t)) return;
      const left = +new Date(m.due) - Date.now();
      extra.push(["tasks", "task", (left < 0 ? "Quá hạn: " : left < 3 * 864e5 ? "Sắp đến hạn: " : "Bài tập mới: ") + t, m.due]);
    });
    (data.groupRequests || []).forEach((r) => {
      if (r.who !== "@me") return;
      if (r.type === "invite" && r.status === "Đang chờ") extra.push(["system", "groups", "Lời mời vào nhóm " + r.group, r.id]);
      if (r.type === "join" && ["Đã chấp nhận", "Đã từ chối"].includes(r.status)) extra.push(["system", "groups", "Yêu cầu vào nhóm " + r.group + ": " + r.status, r.id]);
    });
    (data.events || []).forEach((e) => extra.push(["system", e.dest, e.label, e.at]));
    if (data.ranking?.published) extra.push(["grades", "rank", "Bảng xếp hạng đã được công bố"]);
    Object.entries<any>(data.grading || {}).forEach(([task, g]) => {
      if (g.review?.status === "Cần chỉnh sửa") extra.push(["submissions", "submit", "Yêu cầu chỉnh sửa: " + task, g.review.note]);
      if (g.appeal?.reply) extra.push(["grades", "grade", "Trả lời phúc khảo: " + task, g.appeal.reply]);
    });
  }
  if (role === 1)
    (data.groupRequests || []).forEach((r) => { if (r.type === "join" && r.status === "Đang chờ") extra.push(["system", "groups", "Yêu cầu vào nhóm " + r.group + " đang chờ duyệt", r.id]); });
  const stamp = { submissions: (data.snapshots || []).length, grades: JSON.stringify(Object.values<any>(data.grading || {}).map((g) => g.published)) };
  return [...base, ...extra.filter(([k, dest]) => prefs.alerts?.[k] !== false && can(dest))].map(([kind, dest, label, mark]) => ({ id: [kind, label, mark ?? stamp[kind] ?? ""].join("|"), kind, dest, label }));
}

const tone = (label) => {
  const c = /^Quá hạn/.test(label) ? "var(--red)" : /sắp đến hạn|^Yêu cầu chỉnh sửa/i.test(label) ? "var(--amber)" : "";
  return c ? { color: c, borderColor: c, background: `color-mix(in srgb, ${c} 12%, transparent)` } : undefined;
};

export default function Inbox({ items, state, save, go }) {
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
          {Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <button disabled={!unread.length} onClick={() => read(unread.map((n) => n.id))}>Đánh dấu tất cả đã đọc</button>
      </div>
      {!rows.length && <p>Không có thông báo.</p>}
      {rows.map((n) => (
        <div className="row" key={n.id}>
          <button className="whitespace-normal h-auto min-h-10 flex-1 text-left" style={tone(n.label)} onClick={() => { read([n.id]); go(n.dest); }}>
            {state.read.includes(n.id) ? n.label : <strong>{n.label} (mới)</strong>}
          </button>
          <button className="shrink-0" onClick={() => (state.read.includes(n.id) ? save({ ...state, read: state.read.filter((x) => x !== n.id) }) : read([n.id]))}>
            {state.read.includes(n.id) ? "Chưa đọc" : "Đã đọc"}
          </button>
          <button className="danger" onClick={() => save({ ...state, gone: [...state.gone, n.id] })}>Xóa</button>
        </div>
      ))}
    </div>
  );
}
