import { roster } from "./Students";
import { submissionsOf, total } from "@/features/classroom/records";
import { statusOf } from "@/features/classroom/SubmissionFlow";
import { date } from "@/components/DataGrid";

const WAITING = ["Đã nộp", "Đã nộp lại", "Đang chấm"];

export default function TeacherHome({ data, update, go, classes, Metrics, extra, pick }) {
  const all = data.units.flatMap((u) =>
    submissionsOf(u.record).map((s) => ({
      unit: u.id,
      name: u.name,
      s,
      last: s.snapshots.at(-1),
      status: statusOf(s),
      score: total(s),
    })),
  );
  const groupCode = (gid) => data.groupMeta?.[gid]?.classCode || "SE1845";
  const groups = data.units
    .filter((u) => u.gid && !u.gone)
    .map((u) => ({
      id: u.gid,
      code: groupCode(u.gid),
      name: u.name,
      subs: all.filter((x) => x.unit === u.id),
    }));
  const tasks = data.assignments.map((title) => {
    const m = { due: "2026-06-24T23:59", status: "Đã công bố", ...data.meta?.[title] };
    const scopedGroups = groups.filter(
      (g) => !m.classCode || m.classCode === "Tất cả lớp" || g.code === m.classCode,
    );
    const done = scopedGroups.filter((g) => g.subs.some((x) => x.s.task === title)).length;
    return {
      title,
      ...m,
      totalGroups: scopedGroups.length,
      done,
      overdue:
        m.status === "Đã công bố" && new Date(m.due) < new Date()
          ? Math.max(0, scopedGroups.length - done)
          : 0,
    };
  });
  const live = tasks.filter((t) => t.status === "Đã công bố");
  const scores = all.map((x) => x.score).filter((x) => x !== null);
  const attention = groups.flatMap((g) => {
    const missed = live.filter(
      (t) => new Date(t.due) < new Date() && !g.subs.some((x) => x.s.task === t.title),
    ).length;
    const revise = g.subs.find((x) => x.status === "Cần chỉnh sửa"),
      low = g.subs.find((x) => x.score !== null && x.score < 50);
    const why = revise
      ? "Đang chờ chỉnh sửa"
      : missed
        ? `Quá hạn ${missed} bài chưa nộp`
        : low
          ? `Điểm thấp: ${low.score}`
          : "";
    return why ? [{ ...g, why, hit: revise || low || g.subs[0] }] : [];
  });
  const recent = [...all].sort((a, b) => (b.last.at || "").localeCompare(a.last.at || ""));
  const grade = (x) => {
    pick(x.unit, x.s.task);
    go("grade");
  };
  const statuses = [
    ...all.map((x) => x.status),
    ...groups.filter((g) => !g.subs.length).map(() => "Chưa nộp"),
  ];
  const bars = (title, rows) => (
    <div className="box stack">
      <h2>{title}</h2>
      {rows.map(([label, n]) => (
        <label key={label}>
          {label}: {n}
          <progress value={n} max={statuses.length || 1} style={{ width: "100%" }} />
        </label>
      ))}
    </div>
  );
  const list = (title, rows, empty) => (
    <div className="box stack">
      <h2>{title}</h2>
      {rows.length ? (
        rows.map(([key, text, onClick]) => (
          <button
            className="whitespace-normal text-left h-auto py-2 justify-start w-full"
            key={key}
            onClick={onClick}
          >
            {text}
          </button>
        ))
      ) : (
        <p>{empty}</p>
      )}
    </div>
  );
  const openTask = (title) => {
    update({ task: title });
    go("task");
  };

  return (
    <div className="stack">
      <h1>Tổng quan giảng dạy</h1>
      <div className="row flex-wrap">
        <button className="primary" onClick={() => go("create")}>
          Tạo bài tập
        </button>
        {extra}
        <button onClick={() => go("members")}>Thêm sinh viên</button>
        <button onClick={() => go("groups")}>Tạo nhóm</button>
        <button onClick={() => go("submit")}>Xét duyệt bài nộp</button>
      </div>
      <Metrics
        items={[
          ["Lớp phụ trách", classes.length],
          ["Sinh viên", roster(data, classes).filter((e) => e.status === "Đang học").length],
          ["Nhóm", groups.length],
          ["Bài đang mở", live.length],
        ]}
      />
      <Metrics
        items={[
          ["Bài nháp", tasks.filter((t) => t.status === "Nháp").length],
          ["Bài chờ chấm", all.filter((x) => WAITING.includes(x.status)).length],
          ["Lượt quá hạn", tasks.reduce((n, t) => n + t.overdue, 0)],
          [
            "Điểm trung bình",
            scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : "—",
          ],
        ]}
      />
      <div className="pair">
        {bars(
          "Tiến độ nộp và chấm",
          [...new Set(statuses)].map((x) => [x, statuses.filter((y) => y === x).length]),
        )}
        {bars(
          "Phân bố điểm đã công bố",
          [
            ["Dưới 50", 0, 50],
            ["50–69", 50, 70],
            ["70–84", 70, 85],
            ["85–100", 85, 101],
          ].map(([l, lo, hi]) => [l, scores.filter((x) => x >= +lo && x < +hi).length]),
        )}
      </div>
      <div className="pair">
        {list(
          "Bài nộp gần đây",
          recent.map((x) => [
            x.unit + x.s.task,
            `${x.name} · ${x.s.task}: ${x.status}${x.last.at ? ", " + date(x.last.at) : ""}`,
            () => grade(x),
          ]),
          "Chưa có bài nộp.",
        )}
        {list(
          "Nhóm cần chú ý",
          attention.map((g) => [
            g.id,
            `${g.name}: ${g.why}`,
            () => (g.hit ? grade(g.hit) : go("groups")),
          ]),
          "Không có nhóm nào.",
        )}
      </div>
      <div className="pair">
        {list(
          "Bài tập và hạn nộp",
          [...tasks]
            .sort((a, b) => a.due.localeCompare(b.due))
            .map((t) => [
              t.title,
              `${t.title}: hạn ${date(t.due)}, ${t.done}/${t.totalGroups} nhóm đã nộp`,
              () => openTask(t.title),
            ]),
          "Chưa có bài tập.",
        )}
        {list(
          "Lớp phụ trách",
          classes.map((c, i) => [
            c[0],
            c.join(": "),
            () => {
              update({ class: i });
              go("members");
            },
          ]),
          "Chưa có lớp.",
        )}
      </div>
    </div>
  );
}
