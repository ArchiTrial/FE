import Review from "./Review";
import { statusOf } from "./SubmissionFlow";
import { submissionsOf, total } from "./records";
import { Grid, Flag, date } from "@/features/admin/shared";
import "@/features/admin/admin.css";

const STATUS = ["Chưa nộp", "Đã nộp", "Đã nộp lại", "Đang chấm", "Cần chỉnh sửa", "Đã chấm", "Đã công bố điểm"];

export default function Cohort(props) {
  const { page, data, role, go, notify, pick, update, reviewers = [] } = props;
  if (role !== 1 || page !== "submit") return <Review {...props} />;
  const rows = data.units.flatMap((u) => {
    const subs = submissionsOf(u.record);
    if (!subs.length) return u.gone ? [] : [{ id: u.gid, name: u.name, task: "—", at: "", attempt: "—", score: "—", status: "Chưa nộp" }];
    return subs.map((s) => {
      const last = s.snapshots.at(-1);
      return { id: (u.gid || u.id) + "|" + s.task, unit: u.id, name: u.name + (last.demo ? " (mẫu)" : ""), task: s.task, at: last.at || "", attempt: s.snapshots.length + (last.late ? " (muộn)" : ""), score: total(s) ?? "—", status: statusOf(s) };
    });
  });
  return (
    <div className="ad ad-grid">
      <h1>Bài nộp của lớp</h1>
      <p>{rows.filter((r) => r.unit).length} bài đã nộp.</p>
      <Grid
        rows={rows}
        heads="Nhóm|Bài tập|Nộp lúc|Lần nộp|Điểm|Trạng thái|Người chấm"
        search={(r) => r.name + " " + r.task}
        filters={{ status: ["Trạng thái", STATUS] }}
        sort={{ at: "Ngày nộp", name: "Tên nhóm" }}
        cells={(r) => [r.name, r.task, r.at ? date(r.at) : "—", r.attempt, r.score, <Flag value={r.status} />, r.unit ? <select aria-label="Người chấm" value={data.assignedReviewers?.[r.id] || ""} onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()} onChange={(e) => update({ assignedReviewers: { ...data.assignedReviewers, [r.id]: e.target.value } })}><option value="">Chưa phân công</option>{reviewers.map((n) => <option key={n}>{n}</option>)}</select> : "—"]}
        open={(r) => {
          if (!r.unit) return notify("Nhóm này chưa nộp bài");
          pick(r.unit, r.task);
          go("grade");
        }}
      />
    </div>
  );
}
