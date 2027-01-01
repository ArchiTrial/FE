import { demos } from "@/lib/access";
import { initial } from "@/features/editor/Editor";
import { sample } from "./Review";

// Trạng thái chấm được lưu riêng cho từng bài tập trong record.grading.
const SCOPED = [
  "published",
  "review",
  "draft",
  "private",
  "appeal",
  "history",
  "aiLog",
  "gradeVersions",
];
const BLANK = {
  published: null,
  review: null,
  draft: null,
  private: null,
  appeal: null,
  history: [],
  aiLog: [],
  gradeVersions: [],
};
const SAMPLE = {
  snapshots: [{ ...sample, group: "A02", demo: true, at: "2026-06-23T20:15", graph: initial }],
};

export function gradingOf(record: any) {
  if (record?.grading) return record.grading;
  // Dữ liệu cũ (một ô chung) thuộc về bài nộp gần nhất
  const task = record?.snapshots?.at(-1)?.task;
  return task
    ? {
        [task]: Object.fromEntries(
          SCOPED.filter((k) => record[k] !== undefined).map((k) => [k, record[k]]),
        ),
      }
    : {};
}
export const taskView = (record: any, task: string): any => ({
  ...BLANK,
  ...gradingOf(record)[task],
  task,
  snapshots: (record?.snapshots || []).filter((s) => s.task === task),
});
export const submissionsOf = (record: any) =>
  [...new Set<string>((record?.snapshots || []).map((s) => s.task))].map((t) =>
    taskView(record, t),
  );
export const total = (s: any): number | null =>
  s.published ? s.published.scores.reduce((a, b) => a + b, 0) : null;

export function writeTask(record: any, task: string, patch: any) {
  const grading = gradingOf(record),
    { snapshots, ...state } = patch;
  const next = { ...record, grading: { ...grading, [task]: { ...grading[task], ...state } } };
  SCOPED.forEach((k) => delete next[k]);
  if (snapshots)
    next.snapshots = [...(record.snapshots || []).filter((s) => s.task !== task), ...snapshots];
  return next;
}
export function recordOf(records: any, key: string) {
  const own = records[key];
  if (!key.startsWith("group:") || own?.snapshots?.length || own?.grading) return own || {};
  const id = key.slice(6);
  return { ...own, ...(records[demos[0].id]?.others?.[id] || (id === "A02" ? SAMPLE : {})) };
}
// Mọi nơi chứa bài nộp: từng nhóm, cộng sinh viên nộp khi không thuộc nhóm
export function unitsOf(
  records: any,
  ids: string[],
  groups: any,
  accounts: any[],
  demoName: string,
) {
  const used = new Set<string>();
  const list: any[] = ids.map((gid) => {
    const key = groups[gid]?.members?.includes(demoName) ? demos[0].id : "group:" + gid;
    const record = used.has(key) ? {} : recordOf(records, key);
    used.add(key);
    return {
      id: key,
      gid,
      name: groups[gid]?.name || gid,
      gone: groups[gid]?.status === "Đã giải thể",
      record,
    };
  });
  Object.entries<any>(records).forEach(([key, record]) => {
    if (!key.startsWith("group:") && !used.has(key) && record.snapshots?.length)
      list.push({ id: key, name: accounts.find((a) => a.id === key)?.name || key, record });
  });
  return list;
}

export function Diagram({ graph }: any) {
  if (!graph?.nodes.length) return <p className="muted">Bản nộp này không có sơ đồ được lưu.</p>;
  const { nodes, edges } = graph,
    at = (id) => nodes.find((n) => n.id === id);
  const x = Math.min(...nodes.map((n) => n.x)) - 80,
    y = Math.min(...nodes.map((n) => n.y)) - 30;
  const w = Math.max(...nodes.map((n) => n.x)) - x + 80,
    h = Math.max(...nodes.map((n) => n.y)) - y + 30;
  return (
    <svg
      role="img"
      aria-label="Sơ đồ kiến trúc của bản nộp"
      viewBox={`${x} ${y} ${w} ${h}`}
      style={{ width: "100%", maxHeight: 320 }}
    >
      {edges.map(
        (e, i) =>
          at(e.a) &&
          at(e.b) && (
            <line
              key={i}
              x1={at(e.a).x}
              y1={at(e.a).y}
              x2={at(e.b).x}
              y2={at(e.b).y}
              stroke="var(--muted)"
            />
          ),
      )}
      {nodes.map((n) => (
        <g key={n.id}>
          <rect
            x={n.x - 70}
            y={n.y - 20}
            width={140}
            height={40}
            rx={8}
            fill="var(--surface)"
            stroke="var(--line)"
          />
          <text x={n.x} y={n.y + 4} textAnchor="middle" fontSize={12} fill="var(--text)">
            {n.name}
            {n.rep > 1 ? " ×" + n.rep : ""}
          </text>
        </g>
      ))}
    </svg>
  );
}
