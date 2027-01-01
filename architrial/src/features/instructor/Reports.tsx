import { useState } from "react";
import { Table } from "@/components/ui";
import { Grid, csv } from "@/components/DataGrid";
import "@/features/admin/admin.css";
import { submissionsOf, total } from "@/features/classroom/records";
import { roster } from "./Students";
import { seed } from "@/features/classroom/Groups";
import { statusOf } from "@/features/classroom/SubmissionFlow";

const ATTEMPT = [
  "Lớp",
  "Bài tập",
  "Nhóm / sinh viên",
  "Lần",
  "Nộp lúc",
  "Muộn",
  "Mô phỏng",
  "Trạng thái",
  "Điểm",
];
const DONE = ["Lớp", "Bài tập", "Nhóm đã nộp", "Tổng nhóm", "Tỷ lệ"];
const doneCells = (r) => [r.classCode, r.task, r.sent, r.total, r.rate];

const BY = {
  classCode: "Theo lớp",
  task: "Theo bài tập",
  name: "Theo nhóm / sinh viên",
  band: "Phân bố điểm",
};
const HEADS = ["Số bài đã nộp", "Tổng lần nộp", "Đã công bố điểm", "Điểm trung bình"];
const DETAIL = ["Lớp", "Bài tập", "Nhóm / sinh viên", "Lần nộp", "Nộp lúc", "Điểm đã công bố"];
const cells = (r) => [
  r.classCode,
  r.task,
  r.name,
  r.tries,
  r.at ? new Date(r.at).toLocaleString("vi-VN") : "—",
  r.score ?? "—",
];

export default function Reports({ data, classes }) {
  const [by, setBy] = useState("classCode");
  const students = roster(data, classes);
  const rows = data.units.flatMap((u) => {
    const classCode = u.gid
      ? { ...seed[u.gid], ...data.groupMeta?.[u.gid] }.classCode || "SE1845"
      : students.find((e) => e.name === u.name)?.code || classes[0]?.[0];
    return submissionsOf(u.record).map((s) => {
      const score = total(s);
      const band =
        score === null
          ? "Chưa công bố"
          : score >= 85
            ? "85–100"
            : score >= 70
              ? "70–84"
              : score >= 50
                ? "50–69"
                : "Dưới 50";
      return {
        classCode,
        task: s.task,
        name: u.name,
        tries: s.snapshots.length,
        at: s.snapshots.at(-1)?.at || "",
        score,
        band,
        attempts: s.snapshots.map((x, i) => {
          const latest = i === s.snapshots.length - 1;
          return [
            classCode,
            s.task,
            u.name,
            i + 1,
            x.at || "",
            x.late ? "Muộn" : "",
            x.run,
            latest ? statusOf(s) : "Bản cũ",
            total(latest ? s : { published: x.grade }) ?? "",
          ];
        }),
      };
    });
  });
  const teams = data.units.filter((u) => u.gid && !u.gone);
  const codeOf = (u) => ({ ...seed[u.gid], ...data.groupMeta?.[u.gid] }).classCode || "SE1845";
  const completion = [...new Set<string>(teams.map(codeOf))].flatMap((code) => {
    const own = teams.filter((u) => codeOf(u) === code);
    return data.assignments
      .filter((t) => {
        const m = data.meta?.[t] || {};
        return (
          (!m.status || ["Đã công bố", "Đã đóng"].includes(m.status)) &&
          [undefined, "", "Tất cả lớp", code].includes(m.classCode)
        );
      })
      .map((task) => {
        const sent = own.filter((u) => u.record.snapshots?.some((x) => x.task === task)).length;
        return {
          classCode: code,
          task,
          sent,
          total: own.length,
          rate: Math.round((sent / own.length) * 100) + "%",
        };
      });
  });
  const summary = (list) =>
    [...new Set<string>(list.map((r) => r[by]))].sort().map((key) => {
      const all = list.filter((r) => r[by] === key),
        done = all.filter((r) => r.score !== null);
      return [
        key,
        all.length,
        all.reduce((a, r) => a + r.tries, 0),
        done.length,
        done.length ? Math.round(done.reduce((a, r) => a + r.score, 0) / done.length) : "—",
      ];
    });

  return (
    <div className="ad ad-grid">
      <h1>Báo cáo</h1>
      <Grid
        heads={DETAIL.join("|")}
        rows={rows}
        cells={cells}
        dates="at"
        search={(r) => r.name + " " + r.task}
        filters={{
          classCode: ["Lớp", classes.map((c) => c[0])],
          task: ["Bài tập", data.assignments],
        }}
        sort={{ at: "Thời gian nộp", score: "Điểm", name: "Tên" }}
      >
        {(list) => (
          <>
            <div className="row">
              <select aria-label="Loại báo cáo" value={by} onChange={(e) => setBy(e.target.value)}>
                {Object.entries(BY).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
              <button
                onClick={() => csv("bao-cao-tong-hop", [[BY[by], ...HEADS], ...summary(list)])}
              >
                Xuất CSV tổng hợp
              </button>
              <button
                onClick={() =>
                  csv("bao-cao-chi-tiet", [ATTEMPT, ...list.flatMap((r) => r.attempts)])
                }
              >
                Xuất CSV chi tiết
              </button>
            </div>
            <Table heads={[BY[by], ...HEADS].join("|")} rows={summary(list)} />
            <h2>Chi tiết bài nộp</h2>
          </>
        )}
      </Grid>
      <h2>Mức độ hoàn thành theo nhóm</h2>
      <Grid
        heads={DONE.join("|")}
        rows={completion}
        cells={doneCells}
        search={(r) => r.task}
        filters={{
          classCode: ["Lớp", classes.map((c) => c[0])],
          task: ["Bài tập", data.assignments],
        }}
      >
        {(list) => (
          <div className="row">
            <button onClick={() => csv("hoan-thanh", [DONE, ...list.map(doneCells)])}>
              Xuất CSV hoàn thành
            </button>
          </div>
        )}
      </Grid>
    </div>
  );
}
