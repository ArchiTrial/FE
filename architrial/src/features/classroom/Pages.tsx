import { total } from "./records";
import Projects from "./Projects";
import { RunHistory } from "./Analytics";
import SimRuns from "./SimRuns";
import Versions from "./Versions";
import { Announcements, Ranking } from "./Extras";
import Students, { roster } from "./Students";
import Reports from "./Reports";
import { demos } from "@/lib/access";
import Classes from "./Classes";
import TeacherHome from "./TeacherHome";
import { useState } from "react";
import { Badge, Field, Metrics, Modal, Table, Tabs } from "@/components/ui";


import Assignments from "./Assignments";
import Groups from "./Groups";
import Rubrics, { rubricFor } from "./Rubrics";
import Analytics, { runs } from "./Analytics";
import Review from "./Cohort";
export const classes = [
    ["SE1845", "Kiến trúc phần mềm"],
    ["SE1832", "Hệ thống phân tán"],
    ["SE1810", "Thiết kế phần mềm"],
  ],
  assignment = "Mô phỏng kiến trúc thương mại điện tử";
const instructor = "ThS. Trần Đức Huy",
  due = "23:59 · 24/06/2026";
export default function Pages(props) {
  const { page, role, data: d, update, go, notify, cls, classes, setClasses, account } = props;
  const [dialog, M] = useState(""),
    [text, T] = useState(""),
    [scenario, U] = useState(d.scenario || String(props.rate)), [rubric, W] = useState(d.rubric || "P95 ≤ 300 ms, hoàn tất ≥ 95%");
  const open = (t) => {
      M(t);
      T("");
    },
    button = (label, to) => (
      <button className="primary" onClick={() => go(to)}>
        {label}
      </button>
    ),
    manage = (t) =>
      role === 1 && (t!=="Tạo bài tập"||props.can("task",1)) ? (
        <button onClick={() => (t === "Tạo bài tập" ? go("create") : open(t))}>{t}</button>
      ) : null;
  const members = (
      <>
        <Table
          heads="Thành viên|Vai trò"
          rows={d.members.map((m, i) => [m, i ? "Thành viên" : "Trưởng nhóm"])}
        />
        {manage("Thêm thành viên")}
      </>
    ),
    groups = <Groups d={d} role={role} update={update} notify={notify} can={props.can} code={cls[0]} />,
    tasks = <Assignments d={d} role={role} update={update} go={go} can={props.can} cls={cls} classes={classes} />,
    history = (
      <Table
        heads="Mã lượt mô phỏng|Thiết kế|Trạng thái"
        rows={runs.slice(0, 2).map((r, i) => [r, d.versions[1 - i], <Badge>Hoàn tất</Badge>])}
        open={(i) => {
          go("run", i);
        }}
      />
    ),
    rank = <Ranking data={d} update={update} role={role} />,
    oldRank = <Ranking {...props} />;
  const content = () => {
    switch (page) {
      case "projects":
        return <Projects {...props} data={d} />;
      case "members":
        if (role === 1) return <Students {...props} data={d} />;
        return (
          <>
            <h1>Thành viên lớp · {cls[0]}</h1>
            {members}
            <h2>Lời mời</h2>
            <Table heads="Người nhận|Trạng thái" rows={d.invites.map((m) => [m, "Đang chờ"])} />
            {manage("Gửi lời mời")}
          </>
        );
      case "groups":
        return (
          <>
            <h1>Quản lý nhóm · {cls[0]}</h1>
            {groups}
          </>
        );
      case "create":
        return <Assignments d={d} role={role} update={update} go={go} can={props.can} classes={classes} creating />;
      case "reports":
        return role === 1 ? <Reports data={d} classes={classes} /> : null;
      case "assistant":
        return <Review {...props} />;
      case "run":
      case "compare":
        return <><h1>{page === "compare" ? "So sánh lượt chạy" : "Lượt mô phỏng"}</h1><SimRuns list={d.simRuns} compare={page === "compare"} save={(simRuns) => update({ simRuns })} /><h2>Dữ liệu mẫu</h2><Analytics key={d.run || 0} compare={page === "compare"} go={go} initial={d.run || 0} role={role} />{page === "run" && <RunHistory go={go} />}</>;
      case "grade":
        if (role === 1)
          return (
            <Tabs items={["Chấm điểm", "Rubric"]}>
              <Review {...props} />
              <Rubrics data={d} update={update} notify={notify} can={props.can} />
            </Tabs>
          );
        return <Review {...props} />;
      case "submit":
        return <Review {...props} />;
      case "rank":
        return rank;
      case "home":
        if (role === 1)
          return <TeacherHome {...props} data={d} Metrics={Metrics} extra={manage("Tạo lớp học")} />;
        {
          const sent = new Set((d.allSnapshots || []).map((s) => s.task));
          const codes = ["Tất cả lớp", "", ...classes.map((c) => c[0])];
          const todo = d.assignments
            .map((title) => ({ due: "2026-06-24T23:59", status: "Đã công bố", classCode: "", ...d.meta?.[title], title }))
            .filter((t) => t.status === "Đã công bố" && codes.includes(t.classCode) && !sent.has(t.title))
            .sort((a, b) => a.due.localeCompare(b.due));
          const scores = Object.values<any>(d.grading || {}).map(total).filter((x) => x !== null) as number[];
          const done = (d.simRuns || []).filter((r) => !r.error && !r.cancelled);
          const news = (d.notices || []).filter((n) => n.status === "Đã công bố" && new Date(n.at) <= new Date() && codes.includes(n.code) && ["Toàn lớp", d.myGroup].includes(n.target));
          const left = (due) => { const days = Math.ceil((+new Date(due) - Date.now()) / 86400000); return days < 0 ? "Quá hạn " + -days + " ngày" : "Còn " + days + " ngày"; };
          return (
            <>
              <div className="row justify-between">
                <h1>Xin chào, {account.name.split(" ").slice(-2).join(" ")}</h1>
                {button("Tiếp tục thiết kế", "editor")}
              </div>
              <Metrics items={[["Lớp đang học", classes.length], ["Bài tập chờ nộp", todo.length], ["Bài đã nộp", sent.size], ["Lượt mô phỏng hoàn tất", done.length], ["Điểm trung bình", scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : "—"]]} />
              <div className="pair">
                <div className="box stack">
                  <h2>Hạn nộp</h2>
                  {todo.length ? todo.map((t) => <button key={t.title} onClick={() => { update({ task: t.title }); go("task"); }}>{t.title}: {left(t.due)}</button>) : <p>Không còn bài chờ nộp.</p>}
                </div>
                <div className="box stack">
                  <h2>Nhóm của tôi</h2>
                  <p>{d.myGroup ? (d.groupMeta?.[d.myGroup]?.name || d.myGroup) + " · " + d.versions.at(-1) : "Bạn chưa có nhóm."}</p>
                  <button onClick={() => go("group")}>Mở không gian nhóm</button>
                </div>
              </div>
              <h2>Lớp học</h2>
              <Table heads="Mã lớp|Tên lớp|Giảng viên" rows={classes.map((c) => [...c, instructor])} open={(i) => { update({ class: i }); go("class"); }} />
              <h2>Mô phỏng gần đây</h2>
              {done.length ? <Table heads="Mã lượt|Thiết kế|P95" rows={done.slice(0, 3).map((r) => [r.id, r.design, r.p95 + " ms"])} open={() => go("run")} /> : <p>Chưa có lượt mô phỏng.</p>}
              <h2>Thông báo gần đây</h2>
              {news.slice(0, 3).map((n) => <p key={n.id}>{n.title}</p>)}
              {d.ranking?.published && <p>Bảng xếp hạng đã được công bố.</p>}
              {!news.length && !d.ranking?.published && <p>Chưa có thông báo.</p>}
            </>
          );
        }
      case "class":
        if (role === 1) return <Classes {...props} data={d} />;
        return (
          <>
            <div className="row justify-between">
              <h1>
                {cls[1]} · {cls[0]}
              </h1>
              <select
                className="w-36"
                aria-label="Đổi lớp"
                value={cls[0]}
                onChange={(e) => update({ class: e.target.selectedIndex })}
              >
                {classes.map((c) => (
                  <option key={c[0]}>{c[0]}</option>
                ))}
              </select>
            </div>
            <div className="row justify-between">
              <p>{role ? account.name : instructor} · Học kỳ hè 2026</p>
              {manage("Tạo lớp học")}
              {!role && (
                <form className="row" onSubmit={(e) => {
                  e.preventDefault();
                  const code = String(new FormData(e.currentTarget).get("code")).trim().toUpperCase();
                  const hit = props.all.find(([c]) => code === String(d.classMeta?.[c]?.enrollCode || c + "-JOIN").toUpperCase());
                  if (!hit) return notify("Mã ghi danh không đúng");
                  if (classes.some((c) => c[0] === hit[0])) return notify("Bạn đã ở trong lớp này");
                  update({ joinedCodes: [...(d.joinedCodes || []), hit[0]], class: classes.length, enrollments: [...roster({ ...d, members: [demos[0].name] }, props.all), { id: "E-" + account.id + hit[0], name: account.name, sid: account.studentId || "", email: account.email, code: hit[0], date: new Date().toISOString().slice(0, 10), status: "Đang học", note: "" }] });
                  notify("Đã tham gia " + hit[0]);
                }}>
                  <input name="code" required aria-label="Mã ghi danh" placeholder="Mã ghi danh" />
                  <button>Tham gia lớp</button>
                </form>
              )}
            </div>
            <Tabs items={["Tổng quan", "Thành viên", "Nhóm", "Bài tập", "Lời mời", "Xếp hạng"]}>
              <>
                <Announcements data={d} update={update} code={cls[0]} />
                <h2>Thiết kế và đánh giá hệ thống</h2>
                <p>
                  Thực hành mô hình hóa kiến trúc, phân tích tải và đánh giá các phương án triển
                  khai theo nhóm.
                </p>
                {tasks}
              </>
              {members}
              {groups}
              {tasks}
              <>
                <Table
                  heads="Người nhận|Trạng thái"
                  rows={d.invites
                    .filter((m) => role === 1 || m === account.email)
                    .map((m) => [m, "Đang chờ"])}
                />
                {manage("Gửi lời mời")}
              </>
              {rank}
            </Tabs>
          </>
        );
      case "group":
        return (
          <>
            <div className="row justify-between">
              <h1>Nhóm của tôi · {cls[0]}</h1>
              {button(role ? "Xem bài nộp" : d.snapshots.length ? "Đã nộp" : "Nộp bài", "submit")}
            </div>
            <Tabs items={["Nhóm", "Thiết kế", "Lịch sử phiên bản", "Mô phỏng"]}>
              {groups}
              <div className="box">
                <h2>{d.versions.at(-1)}</h2>
                <p>{d.task}</p>
                {!role && button("Mở trình thiết kế", "editor")}
              </div>
              <Versions data={d} update={update} role={role} go={go} notify={notify} />
              {history}
            </Tabs>
          </>
        );
      case "task":
        return (
          <>
            <h1>{role ? "Quản lý bài tập" : "Bài tập của tôi"}</h1>
            {tasks}
            <div className="row flex-wrap">
              <Badge tone="brand">{d.snapshots.length ? "Đã nộp" : "Đang mở"}</Badge>
              <div className="grow" />
              {!role && button("Mở trình thiết kế", "editor")}
              {button(role ? "Xem bài nộp" : "Nộp bài", "submit")}
            </div>
            <h1>{d.task}</h1>
            <p>
              {cls[0]} · {instructor} · Hạn nộp {d.meta?.[d.task]?.due ? new Date(d.meta[d.task].due).toLocaleString("vi-VN") : due}
            </p>
            <Tabs items={["Thông tin", "Yêu cầu kiến trúc", "Kịch bản mô phỏng", "Đánh giá"]}>
              <div className="box">
                <h2>Mô tả</h2>
                <p>{d.meta?.[d.task]?.desc || "Xây dựng kiến trúc cho hệ thống bán hàng trực tuyến, mô phỏng lưu lượng cao điểm, so sánh hai phiên bản và giải thích kết quả."}</p>
                <h3>Mục tiêu học tập</h3>
                <p>{d.meta?.[d.task]?.objectives || "Phân tách trách nhiệm giữa các tầng, phát hiện nút thắt và tối ưu độ trễ."}</p>
              </div>
              <div className="box">
                {[["allowed", "Kiến trúc cho phép", "Monolithic · Three-Tier · Simple Microservices"], ["required", "Thành phần bắt buộc"], ["restricted", "Thành phần bị cấm"], ["links", "Kết nối bắt buộc"], ["minimum", "Yêu cầu tối thiểu"], ["resources", "Giới hạn tài nguyên", "Tối đa 24 vCPU"]].map(([k, t, f]) => (
                  <p key={k}><strong>{t}:</strong> {d.meta?.[d.task]?.[k] || f || "Không yêu cầu"}</p>
                ))}
              </div>
              <div className="box">
                {[["distribution", "Phân phối đến", "Poisson"], ["rate", "Lưu lượng (yêu cầu/s)", props.rate], ["duration", "Thời lượng (giây)", 600], ["warmup", "Khởi động (giây)", 30], ["service", "Thời gian phục vụ (ms)", 20], ["queue", "Tham số hàng đợi", "Mặc định"], ["targets", "Mục tiêu hiệu năng", "P95 ≤ 300 ms, hoàn tất ≥ 95%"]].map(([k, t, f]) => (
                  <p key={k}><strong>{t}:</strong> {d.meta?.[d.task]?.[k] ?? f}</p>
                ))}
              </div>
              <>
                <Table
                  heads="Tiêu chí|Mô tả|Trọng số"
                  rows={rubricFor(d, d.task).items.map((c) => [c.name, c.desc, c.weight + "%"])}
                />
                <p>Chỉ xếp hạng bản nộp đúng hạn, cùng kịch bản và đạt cả hai mục tiêu hiệu suất.</p>
              </>
            </Tabs>
          </>
        );
    }
  };
  return (
    <div className="page">
      {content()}
      {dialog && (
        <Modal title={dialog} close={() => M("")}>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              const key = {
                "Tạo bài tập": "assignments",
                "Thêm thành viên": "members",
                "Tạo nhóm": "groups",
                "Gửi lời mời": "invites",
              }[dialog];
              if (dialog === "Tạo lớp học") {
                setClasses([...classes, ["SE" + (1845 + classes.length), text.trim()]]);
                update({ class: classes.length });
                go("class");
              } else if (key)
                update({
                  [key]: [...d[key], text.trim()],
                  ...(key === "assignments" ? { task: text.trim() } : {}),
                });
              else update({ joined: dialog.split(" ").at(-1) });
              M("");
              notify("Đã xác nhận · " + dialog);
            }}
          >
            {dialog.startsWith("Tham gia") ? (
              <p>Gửi yêu cầu đến trưởng nhóm?</p>
            ) : (
              <Field
                label={dialog === "Gửi lời mời" ? "Email" : "Tên hiển thị"}
                required
                value={text}
                onChange={(e) => T(e.target.value)}
              />
            )}
            <button className="primary">
              {dialog === "Tạo bài tập" ? "Tạo và công bố" : "Xác nhận"}
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}
