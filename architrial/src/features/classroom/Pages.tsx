import { Diagram, total } from "./records";
import Projects from "@/features/student/Projects";
import { RunHistory } from "./Analytics";
import SimRuns from "./SimRuns";
import Versions from "./Versions";
import { Ranking } from "./Extras";
import ClassOverview from "./ClassOverview";
import Students, { roster } from "@/features/instructor/Students";
import Reports from "@/features/instructor/Reports";
import { demos } from "@/lib/access";
import Classes from "@/features/instructor/Classes";
import TeacherHome from "@/features/instructor/TeacherHome";
import { useEffect, useState } from "react";
import { LogIn, Users, ArrowLeft, QrCode, X, ExternalLink, BookOpen } from "lucide-react";
import { Badge, Field, Metrics, Modal, Table, Tabs } from "@/components/ui";
import {
  ScanJoinQrModal,
  formatOtp,
  normalizeOtp,
  parseJoinPayload,
} from "./ClassJoinModal";

import Assignments from "./Assignments";
import Groups, { GONE, seed as groupSeed } from "./Groups";
import PeerReview from "@/features/student/PeerReview";
import { initial as defaultGraph } from "@/features/editor/Editor";
import Rubrics from "@/features/instructor/Rubrics";
import Analytics, { runs } from "./Analytics";
import Review from "@/features/instructor/Cohort";
export const classes = [
    ["SE1845", "Kiến trúc phần mềm"],
    ["SE1832", "Hệ thống phân tán"],
    ["SE1810", "Thiết kế phần mềm"],
  ],
  assignment = "Mô phỏng kiến trúc thương mại điện tử";
const instructor = "ThS. Trần Đức Huy";
export default function Pages(props) {
  const {
    page,
    role,
    data: d,
    update,
    go,
    notify,
    cls,
    classes,
    setClasses,
    account,
    openedClass = "",
    setOpenedClass,
    pendingJoin = null,
    clearPendingJoin,
    taskDetail = "",
    setTaskDetail,
  } = props;
  const [dialog, M] = useState(""),
    [text, T] = useState(""),
    [joinCode, setJoinCode] = useState(""),
    [scanOpen, setScanOpen] = useState(false),
    [pendingTask, setPendingTask] = useState<{ title: string; code: string } | null>(null),
    [projectName, setProjectName] = useState(""),
    [projectErr, setProjectErr] = useState("");
  useEffect(() => {
    if (role !== 0 || page !== "class" || !openedClass) return;
    const index = classes.findIndex(([code]) => code === openedClass);
    if (index >= 0 && index !== d.class) update({ class: index });
  }, [page, role, openedClass, classes, d.class, update]);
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
      role === 1 && (t !== "Tạo bài tập" || props.can("task", 1)) ? (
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
    groups = (
      <Groups
        d={d}
        role={role}
        update={update}
        notify={notify}
        can={props.can}
        code={cls[0]}
        hideRequests
      />
    ),
    designSnapshot = () => ({
      versions: d.versions,
      versionMeta: d.versionMeta || {},
      ...Object.fromEntries((d.versions || []).map((_, i) => ["v" + (i + 1), d["v" + (i + 1)]])),
    }),
    startTask = (title: string, classCode?: string) => {
      const code = classCode && classCode !== "Tất cả lớp" ? classCode : cls[0];
      setProjectName("");
      setProjectErr("");
      setPendingTask({ title, code });
    },
    confirmStartTask = (e) => {
      e.preventDefault();
      if (!pendingTask) return;
      const name = projectName.trim();
      if (!name) return setProjectErr("Vui lòng nhập tên dự án.");
      const existingProjects = d.projects || [
        {
          id: "PRJ-1",
          name: d.versions.at(-1).replace(/ v\d+$/, ""),
          task: d.task,
          classCode: cls[0],
          status: "Đang làm",
          created: d.versionMeta?.[0]?.at || "",
          updated: "",
          report: "",
        },
      ];
      if (existingProjects.some((p) => p.name.toLowerCase() === name.toLowerCase())) {
        return setProjectErr("Tên dự án đã tồn tại.");
      }
      if (
        (d.allSnapshots || []).some(
          (s) => s.design?.replace(/ v\d+$/, "").toLowerCase() === name.toLowerCase(),
        )
      ) {
        return setProjectErr("Tên này đã dùng trong bài nộp.");
      }
      const { title, code } = pendingTask;
      const activeId = d.activeProject || existingProjects[0].id;
      const nowIso = new Date().toISOString();
      const newGraph = structuredClone(defaultGraph);
      const newSheet = { id: "s-1", name: "A · " + name, graph: newGraph };
      const newId = "PRJ-" + Date.now().toString(36).toUpperCase();
      const newProj = {
        id: newId,
        name,
        task: title,
        classCode: code,
        status: "Đang làm",
        created: nowIso,
        updated: nowIso,
        report: "",
        sheets: [newSheet],
        activeSheetId: newSheet.id,
      };
      const change: any = {
        task: title,
        versions: [name + " v1"],
        versionMeta: { 0: { author: account?.name, at: nowIso } },
        v1: newGraph,
        activeProject: newId,
        editorKey: Date.now(),
        projects: [
          ...existingProjects.map((x) =>
            x.id === activeId ? { ...x, design: designSnapshot() } : x,
          ),
          newProj,
        ],
      };
      for (let i = 2; i <= (d.versions || []).length; i++) change["v" + i] = undefined;
      update(change);
      setPendingTask(null);
      setProjectName("");
      setProjectErr("");
      notify(`Đã tạo dự án “${name}”`);
      go("editor");
    };
  const instructorOf = (code?: string) => (code && d.classMeta?.[code]?.ownerName) || instructor;
  const openTaskDetail = (title: string) => {
    setTaskDetail?.(title);
    if (title && page !== "task") go("task");
  };
  const tasks = (
    <Assignments
      d={d}
      role={role}
      update={update}
      go={go}
      can={props.can}
      cls={page === "task" && role === 0 ? null : cls}
      classes={classes}
      onStart={role === 0 ? startTask : undefined}
      detailTitle={page === "task" ? taskDetail : ""}
      onOpenDetail={openTaskDetail}
      onRenameTask={props.onRenameTask}
      onViewSubmissions={(t) => {
        go("submit");
        props.setSubmitFilter?.({ q: t });
      }}
      components={props.components}
      resourceBudget={props.resourceBudget || 32}
      maxDuration={props.maxDuration || 3600}
      maxFileMb={props.maxFileMb || 10}
      scenarios={props.scenarios || []}
      aiEnabled={props.aiEnabled}
      aiConfig={props.aiConfig}
      aiTemplates={props.aiTemplates || []}
      trackAI={props.trackAI}
      account={account}
      notify={notify}
    />
  );
  const history = (
      <Table
        heads="Mã lượt mô phỏng|Thiết kế|Trạng thái"
        rows={runs.slice(0, 2).map((r, i) => [r, d.versions[1 - i], <Badge>Hoàn tất</Badge>])}
        open={(i) => {
          go("run", i);
        }}
      />
    ),
    rank = <Ranking data={d} update={update} role={role} classes={classes} account={account} />;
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
            <h1>Quản lý nhóm · {cls[0] || "Chưa có lớp"}</h1>
            {cls[0] ? (
              groups
            ) : (
              <div className="box stack">
                <p>Chưa có lớp học nào. Hãy tạo lớp trước khi quản lý nhóm.</p>
                <div className="row">
                  <button className="primary" onClick={() => go("class")}>
                    Mở Lớp học của tôi
                  </button>
                </div>
              </div>
            )}
          </>
        );
      case "create":
        return (
          <Assignments
            d={d}
            role={role}
            update={update}
            go={go}
            can={props.can}
            classes={classes}
            onRenameTask={props.onRenameTask}
            components={props.components}
            resourceBudget={props.resourceBudget || 32}
            maxDuration={props.maxDuration || 3600}
            maxFileMb={props.maxFileMb || 10}
            scenarios={props.scenarios || []}
            aiEnabled={props.aiEnabled}
            aiConfig={props.aiConfig}
            aiTemplates={props.aiTemplates || []}
            trackAI={props.trackAI}
            account={account}
            notify={notify}
            creating
          />
        );
      case "reports":
        return role === 1 ? <Reports data={d} classes={classes} /> : null;
      case "assistant":
        return <Review {...props} />;
      case "run":
      case "compare":
        return (
          <>
            <h1>{page === "compare" ? "So sánh lượt chạy" : "Lượt mô phỏng"}</h1>
            <SimRuns
              list={d.simRuns}
              compare={page === "compare"}
              save={(simRuns) => update({ simRuns })}
            />
            <h2>Dữ liệu mẫu</h2>
            <Analytics
              key={d.run || 0}
              compare={page === "compare"}
              go={go}
              initial={d.run || 0}
              role={role}
            />
            {page === "run" && <RunHistory go={go} />}
          </>
        );
      case "rubrics":
        return role === 1 ? (
          <>
            <h1>Quản lý Rubric</h1>
            <Rubrics data={d} update={update} notify={notify} can={props.can} />
          </>
        ) : null;
      case "grade":
        return <Review {...props} />;
      case "submit":
        return <Review {...props} />;
      case "rank":
        return rank;
      case "home":
        if (role === 1)
          return (
            <TeacherHome {...props} data={d} Metrics={Metrics} extra={manage("Tạo lớp học")} />
          );
        {
          const sent = new Set((d.allSnapshots || []).map((s) => s.task));
          const codes = classes.length ? ["Tất cả lớp", "", ...classes.map((c) => c[0])] : [];
          const todo = d.assignments
            .map((title) => ({ status: "Đã công bố", classCode: "", ...d.meta?.[title], title }))
            .filter(
              (t) => t.status === "Đã công bố" && codes.includes(t.classCode) && !sent.has(t.title),
            )
            .sort((a, b) => (a.due || "9999").localeCompare(b.due || "9999"));
          const scores = Object.values<any>(d.grading || {})
            .map(total)
            .filter((x) => x !== null) as number[];
          const done = (d.simRuns || []).filter((r) => !r.error && !r.cancelled);
          const mineInClass = (code) =>
            d.groups.find((id) => {
              const g = { ...groupSeed[id], ...d.groupMeta?.[id] };
              return (
                (g.classCode || "SE1845") === code &&
                g.status !== GONE &&
                g.members?.includes("@me")
              );
            });
          const news = (d.notices || []).filter(
            (n) =>
              n.status === "Đã công bố" &&
              new Date(n.at) <= new Date() &&
              codes.includes(n.code) &&
              ["Toàn lớp", mineInClass(n.code)].includes(n.target),
          );
          const left = (t) => {
            if (t.dueMode === "days" && !t.start)
              return `Chưa bắt đầu (${t.durationDays || 7} ngày)`;
            if (!t.due) return "Chưa đặt hạn";
            const days = Math.ceil((+new Date(t.due) - Date.now()) / 86400000);
            return days < 0 ? "Quá hạn " + -days + " ngày" : "Còn " + days + " ngày";
          };
          const hasRanking =
            !!classes.length &&
            Object.values<any>(d.ranking?.snapshots || {}).some(
              (s) =>
                s?.published &&
                (s.code
                  ? classes.some((c) => c[0] === s.code)
                  : s.classCodes?.some((cc) => classes.some((c) => c[0] === cc))),
            );
          return (
            <>
              <div className="row justify-between">
                <h1>Xin chào, {account.name.split(" ").slice(-2).join(" ")}</h1>
                {button("Tiếp tục thiết kế", "editor")}
              </div>
              <Metrics
                items={[
                  ["Lớp đang học", classes.length],
                  ["Bài tập chờ nộp", todo.length],
                  ["Bài đã nộp", sent.size],
                  ["Lượt mô phỏng hoàn tất", done.length],
                  [
                    "Điểm trung bình",
                    scores.length
                      ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
                      : "—",
                  ],
                ]}
              />
              <div className="pair">
                <div className="box stack">
                  <h2>Hạn nộp</h2>
                  {todo.length ? (
                    todo.map((t) => (
                      <button
                        className="whitespace-normal text-left h-auto py-2 justify-start w-full"
                        key={t.title}
                        onClick={() => {
                          update({ task: t.title });
                          openTaskDetail(t.title);
                        }}
                      >
                        {t.title}: {left(t)}
                      </button>
                    ))
                  ) : (
                    <p>Không còn bài chờ nộp.</p>
                  )}
                </div>
                <div className="box stack">
                  <h2>Nhóm của tôi</h2>
                  <p>
                    {d.myGroup
                      ? (d.groupMeta?.[d.myGroup]?.name || d.myGroup) + " · " + d.versions.at(-1)
                      : "Bạn chưa có nhóm."}
                  </p>
                  <button onClick={() => go("group")}>Mở không gian nhóm</button>
                </div>
              </div>
              <h2>Lớp học</h2>
              <Table
                heads="Mã lớp|Tên lớp|Giảng viên"
                rows={classes.map((c) => [...c, instructorOf(c[0])])}
                open={(i) => {
                  update({ class: i });
                  setOpenedClass?.(classes[i][0]);
                }}
              />
              <h2>Mô phỏng gần đây</h2>
              {done.length ? (
                <Table
                  heads="Mã lượt|Thiết kế|P95"
                  rows={done.slice(0, 3).map((r) => [r.id, r.design, r.p95 + " ms"])}
                  open={() => go("run")}
                />
              ) : (
                <p>Chưa có lượt mô phỏng.</p>
              )}
              <h2>Thông báo gần đây</h2>
              {news.slice(0, 3).map((n) => (
                <p key={n.id}>{n.title}</p>
              ))}
              {hasRanking && <p>Bảng xếp hạng đã được công bố.</p>}
              {!news.length && !hasRanking && <p>Chưa có thông báo.</p>}
            </>
          );
        }
      case "class":
        if (role === 1) return <Classes {...props} data={d} />;
        if (!openedClass || !cls[0] || !classes.some((c) => c[0] === openedClass)) {
          // TODO(BE): Replace demo student roster seed with backend class enrollment API.
          const allRoster = roster({ ...d, members: [demos[0].name] }, props.all);
          const attemptJoin = (rawInput: string) => {
            const parsed = parseJoinPayload(rawInput);
            const normOtp = parsed.otp ? normalizeOtp(parsed.otp) : "";
            const normLegacy = parsed.legacy
              ? String(parsed.legacy).trim().toUpperCase()
              : rawInput.trim().toUpperCase();
            if (!normOtp && !normLegacy) return false;

            let hit: any = null;
            let matchedByOtp = false;
            if (normOtp) {
              hit = props.all.find(([c]) => {
                if (parsed.code && c.toUpperCase() !== parsed.code.toUpperCase()) return false;
                const savedOtp = normalizeOtp(d.classMeta?.[c]?.enrollOtp);
                return !!savedOtp && savedOtp === normOtp;
              });
              if (hit) matchedByOtp = true;
            }
            if (!hit) {
              hit = props.all.find(
                ([c]) =>
                  normLegacy === String(d.classMeta?.[c]?.enrollCode || c + "-JOIN").toUpperCase(),
              );
            }
            if (!hit) {
              notify(
                normOtp
                  ? "Mã OTP không đúng hoặc đã bị thu hồi"
                  : "Mã mời / OTP không đúng",
              );
              return false;
            }
            const cm = d.classMeta?.[hit[0]] || {};
            if (matchedByOtp) {
              if (
                cm.enrollOtpExpiresAt &&
                new Date(cm.enrollOtpExpiresAt).getTime() <= Date.now()
              ) {
                notify("Mã OTP đã hết hạn. Vui lòng xin giảng viên tạo mã mới.");
                return false;
              }
              if (cm.enrollOtpMax && (cm.enrollOtpUsed || 0) >= cm.enrollOtpMax) {
                notify("Mã OTP đã hết lượt sử dụng.");
                return false;
              }
            } else {
              if (cm.enrollExpires && new Date(cm.enrollExpires + "T23:59:59") < new Date()) {
                notify("Mã mời đã hết hạn");
                return false;
              }
              if (cm.enrollMax && (cm.enrollUsed || 0) >= cm.enrollMax) {
                notify("Mã mời đã hết lượt sử dụng");
                return false;
              }
            }
            if (classes.some((c) => c[0] === hit[0])) {
              clearPendingJoin?.();
              notify("Bạn đã ở trong lớp " + hit[0]);
              return false;
            }
            update({
              joinedCodes: [...(d.joinedCodes || []), hit[0]],
              class: classes.length,
              classMeta: {
                ...d.classMeta,
                [hit[0]]: {
                  ...cm,
                  ...(matchedByOtp
                    ? { enrollOtpUsed: (cm.enrollOtpUsed || 0) + 1 }
                    : { enrollUsed: (cm.enrollUsed || 0) + 1 }),
                },
              },
              enrollments: [
                ...allRoster,
                {
                  id: "E-" + account.id + hit[0],
                  name: account.name,
                  sid: account.studentId || "",
                  email: account.email,
                  code: hit[0],
                  date: new Date().toISOString().slice(0, 10),
                  status: "Đang học",
                  note: "",
                },
              ],
            });
            setJoinCode("");
            setScanOpen(false);
            clearPendingJoin?.();
            notify("Đã tham gia lớp " + hit[0]);
            return true;
          };
          const submitJoin = (e) => {
            e.preventDefault();
            attemptJoin(joinCode);
          };
          return (
            <>
              <div>
                <h1>Lớp & nhóm</h1>
                <p>Vào lớp bằng mã OTP 6 số, mã mời hoặc quét mã QR của giảng viên.</p>
              </div>
              {(pendingJoin?.otp || pendingJoin?.code) && (
                <div className="classJoinBanner row justify-between flex-wrap" role="status">
                  <span>
                    Đã nhận thông tin từ mã QR / liên kết:{" "}
                    <strong>
                      {pendingJoin.code ? `${pendingJoin.code} · ` : ""}
                      {pendingJoin.otp ? `OTP ${formatOtp(pendingJoin.otp)}` : ""}
                    </strong>
                  </span>
                  <div className="row">
                    <button
                      type="button"
                      className="primary"
                      onClick={() =>
                        attemptJoin(
                          pendingJoin.otp
                            ? `${pendingJoin.code ? `ARCHITRIAL|${pendingJoin.code}|` : ""}${pendingJoin.otp}`
                            : pendingJoin.code,
                        )
                      }
                    >
                      Tham gia ngay
                    </button>
                    <button
                      type="button"
                      aria-label="Đóng thông báo mã mời"
                      onClick={() => clearPendingJoin?.()}
                    >
                      <X size={15} />
                    </button>
                  </div>
                </div>
              )}
              <form className="classJoinBar" onSubmit={submitJoin}>
                <LogIn size={20} />
                <input
                  aria-label="Mã OTP hoặc mã mời vào lớp"
                  placeholder="NHẬP OTP 6 SỐ HOẶC SE1845-JOIN"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value)}
                />
                <button
                  type="button"
                  className="classJoinQrBtn"
                  onClick={() => setScanOpen(true)}
                >
                  <QrCode size={16} />
                  Quét QR
                </button>
                <button className="classJoinBtn" disabled={!joinCode.trim()}>
                  Vào lớp
                </button>
              </form>
              {scanOpen && (
                <ScanJoinQrModal
                  close={() => setScanOpen(false)}
                  onResult={(raw) => {
                    attemptJoin(raw);
                  }}
                />
              )}
              <div className="classCardGrid">
                {!classes.length && (
                  <div className="box stack" style={{ gridColumn: "1 / -1" }}>
                    <p>
                      Bạn chưa tham gia lớp học nào. Nhập mã mời ở thanh phía trên (ví dụ:{" "}
                      <strong>SE1845-JOIN</strong>) để tham gia lớp.
                    </p>
                  </div>
                )}
                {classes.map((c, i) => {
                  const meta = d.classMeta?.[c[0]];
                  const term = meta?.semester
                    ? `${meta.semester} ${meta.year || "2026"}`
                    : "Summer 2026";
                  const studentCount = allRoster.filter(
                    (e) => e.code === c[0] && e.status === "Đang học",
                  ).length;
                  const groupCount = d.groups.filter(
                    (id) =>
                      (d.groupMeta?.[id]?.classCode || "SE1845") === c[0] &&
                      { ...groupSeed[id], ...d.groupMeta?.[id] }.status !== GONE,
                  ).length;
                  return (
                    <article className="classCard" key={c[0]}>
                      <Badge tone="brand">{c[0]}</Badge>
                      <h2>{c[1]}</h2>
                      <span className="classCardMeta">{term}</span>
                      <span className="classCardStats">
                        <Users size={15} />
                        {studentCount} sinh viên · {groupCount} nhóm
                      </span>
                      <hr />
                      <button
                        className="classCardOpen"
                        onClick={() => {
                          update({ class: i });
                          setOpenedClass?.(c[0]);
                        }}
                      >
                        Mở lớp
                      </button>
                    </article>
                  );
                })}
              </div>
            </>
          );
        }
        {
          const meta = d.classMeta?.[cls[0]];
          const term = meta?.semester ? `${meta.semester} ${meta.year || "2026"}` : "Summer 2026";
          return (
            <>
              <div className="row flex-wrap">
                <button onClick={() => setOpenedClass?.("")}>
                  <ArrowLeft size={15} />
                  Quay lại danh sách lớp
                </button>
              </div>
              <div>
                <h1>
                  {cls[1]} · {cls[0]}
                </h1>
                <p>
                  {instructorOf(cls[0])} · {term}
                </p>
              </div>
              <Tabs items={["Tổng quan", "Thành viên", "Nhóm", "Bài tập"]}>
                <ClassOverview
                  data={d}
                  role={role}
                  classItem={{
                    ...d.classMeta?.[cls[0]],
                    code: cls[0],
                    name: cls[1],
                    ownerName: instructorOf(cls[0]),
                  }}
                  classes={classes}
                  update={update}
                  go={go}
                  can={props.can}
                  onStartTask={startTask}
                  quickActions={[
                    { label: "Không gian nhóm", Icon: Users, onClick: () => go("group") },
                    { label: "Danh sách bài tập", Icon: BookOpen, onClick: () => go("task") },
                  ]}
                />
                {members}
                {groups}
                {tasks}
              </Tabs>
            </>
          );
        }
      case "group": {
        if (role === 0 && !cls[0]) {
          return (
            <>
              <h1>Nhóm của tôi</h1>
              <div className="box stack">
                <p>Bạn chưa tham gia lớp học nào nên chưa thể tạo hoặc tham gia nhóm.</p>
                <div className="row">
                  <button className="primary" onClick={() => go("class")}>
                    Tham gia lớp học
                  </button>
                </div>
              </div>
            </>
          );
        }
        const myGroupObj =
          role === 0 && d.myGroup
            ? {
                id: d.myGroup,
                name: d.myGroup,
                members: [],
                leader: "",
                max: 5,
                status: "Đang mở",
                ...groupSeed[d.myGroup],
                ...d.groupMeta?.[d.myGroup],
              }
            : null;
        const activeProjectId = d.activeProject || d.projects?.[0]?.id || "current-design";
        const groupDesigns = (
          d.projects?.length
            ? d.projects
            : d.versions?.length
              ? [
                  {
                    id: "current-design",
                    name: d.versions.at(-1).replace(/ v\d+$/, ""),
                    classCode: cls[0],
                    task: d.task,
                  },
                ]
              : []
        )
          .filter((project) => !project.classCode || project.classCode === cls[0])
          .map((project) => ({
            ...project,
            design:
              project.id === activeProjectId
                ? {
                    versions: d.versions || [],
                    versionMeta: d.versionMeta || {},
                    ...Object.fromEntries(
                      (d.versions || []).map((_, i) => ["v" + (i + 1), d["v" + (i + 1)]]),
                    ),
                  }
                : project.design,
          }));
        const activateGroupDesign = (project) => {
          if (project.id !== activeProjectId) {
            const currentDesign = {
              versions: d.versions || [],
              versionMeta: d.versionMeta || {},
              ...Object.fromEntries(
                (d.versions || []).map((_, i) => ["v" + (i + 1), d["v" + (i + 1)]]),
              ),
            };
            const sheet =
              project.sheets?.find((item) => item.id === project.activeSheetId) ||
              project.sheets?.[0];
            const nextDesign = project.design?.versions?.length
              ? project.design
              : {
                  versions: [project.name + " v1"],
                  versionMeta: {},
                  v1: sheet?.graph || defaultGraph,
                };
            const existingProjects = d.projects || [];
            const change: any = {
              task: project.task || d.task,
              versions: nextDesign.versions,
              versionMeta: nextDesign.versionMeta || {},
              activeProject: project.id,
              editorKey: Date.now(),
              projects: existingProjects.map((item) =>
                item.id === activeProjectId
                  ? { ...item, design: currentDesign }
                  : item.id === project.id
                    ? { ...item, design: undefined }
                    : item,
              ),
            };
            for (let i = 1; i <= Math.max(d.versions?.length || 0, nextDesign.versions.length); i++)
              change["v" + i] = nextDesign["v" + i];
            update(change);
          }
        };
        const openGroupDesign = (project) => {
          activateGroupDesign(project);
          go("editor");
        };
        const historyProjectId = groupDesigns.some((project) => project.id === activeProjectId)
          ? activeProjectId
          : "";
        return (
          <>
            <div className="row justify-between">
              <h1>Nhóm của tôi · {cls[0]}</h1>
              {role === 1 && button("Xem bài nộp", "submit")}
            </div>
            <Tabs items={["Nhóm", "Thiết kế", "Lịch sử phiên bản", "Mô phỏng"]}>
              <div className="stack">
                <Groups
                  d={d}
                  role={role}
                  update={update}
                  notify={notify}
                  can={props.can}
                  code={cls[0]}
                  onlyMine={role === 0}
                  hideRequests={role === 0}
                  go={go}
                />
                {role === 0 && myGroupObj && (
                  <PeerReview
                    group={myGroupObj}
                    me={d.members[0]}
                    reviewerKey={account?.id || d.members[0]}
                    savedReviews={myGroupObj.peerReviews || {}}
                    focusTarget={props.peerFocus}
                    onClearFocus={props.clearPeerFocus}
                    notify={notify}
                    onSave={(targetKey, review) => {
                      const prev = d.groupMeta?.[myGroupObj.id]?.peerReviews || {};
                      const looksNested = Object.values(prev).some(
                        (v: any) => v && typeof v === "object" && !v.scores,
                      );
                      const cleanPrev: Record<string, any> = {};
                      if (looksNested) {
                        Object.values<any>(prev).forEach((bucket) => {
                          if (!bucket || typeof bucket !== "object") return;
                          Object.entries<any>(bucket).forEach(([k, v]) => {
                            if (v && v.scores) cleanPrev[k] = v;
                          });
                        });
                      } else {
                        Object.assign(cleanPrev, prev);
                      }
                      update({
                        groupMeta: {
                          ...d.groupMeta,
                          [myGroupObj.id]: {
                            ...d.groupMeta?.[myGroupObj.id],
                            peerReviews: {
                              ...cleanPrev,
                              [targetKey]: review,
                            },
                          },
                        },
                      });
                    }}
                  />
                )}
              </div>
              <div className="stack">
                {groupDesigns.length ? (
                  groupDesigns.map((project) => {
                    const design = project.design || {};
                    const versions = design.versions || [];
                    return (
                      <section className="box stack" key={project.id}>
                        <div className="row justify-between flex-wrap">
                          <div>
                            <h2 style={{ margin: 0 }}>{project.name}</h2>
                            <p className="muted">
                              {project.classCode || cls[0]} · {project.task || d.task}
                            </p>
                          </div>
                          {!role && (
                            <button className="primary" onClick={() => openGroupDesign(project)}>
                              <ExternalLink size={16} /> Mở thiết kế
                            </button>
                          )}
                        </div>
                        {versions.length ? (
                          <div className="stack">
                            {versions.map((name, index) => {
                              const meta = design.versionMeta?.[index] || {};
                              const graph = design["v" + (index + 1)];
                              return (
                                <details key={`${project.id}-${name}`}>
                                  <summary>
                                    <strong>{meta.label || name}</strong>
                                    {index === versions.length - 1 ? " · Mới nhất" : ""}
                                  </summary>
                                  {meta.note && <p className="muted">{meta.note}</p>}
                                  {graph && <Diagram graph={graph} />}
                                </details>
                              );
                            })}
                          </div>
                        ) : (
                          <p className="muted">Dự án chưa có phiên bản thiết kế đã lưu.</p>
                        )}
                      </section>
                    );
                  })
                ) : (
                  <section className="box">
                    <p className="muted">Nhóm chưa có thiết kế nào trong lớp này.</p>
                  </section>
                )}
              </div>
              <div className="stack">
                <p className="muted">
                  Lịch sử được lưu riêng cho từng thiết kế. Chọn thiết kế để xem, so sánh hoặc khôi
                  phục các phiên bản của thiết kế đó.
                </p>
                {role === 0 && groupDesigns.length > 0 && (
                  <label>
                    Thiết kế đang xem
                    <select
                      value={historyProjectId}
                      onChange={(e) => {
                        const project = groupDesigns.find((item) => item.id === e.target.value);
                        if (project) activateGroupDesign(project);
                      }}
                    >
                      {!historyProjectId && <option value="">Chọn thiết kế</option>}
                      {groupDesigns.map((project) => (
                        <option key={project.id} value={project.id}>
                          {project.name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {groupDesigns.length > 0 && (role !== 0 || historyProjectId) ? (
                  <Versions
                    key={role === 0 ? historyProjectId : activeProjectId}
                    data={d}
                    update={update}
                    role={role}
                    go={go}
                    notify={notify}
                  />
                ) : (
                  <p className="muted">
                    {groupDesigns.length
                      ? "Chọn một thiết kế để xem lịch sử phiên bản."
                      : "Lớp này chưa có thiết kế để xem lịch sử phiên bản."}
                  </p>
                )}
              </div>
              {history}
            </Tabs>
          </>
        );
      }
      case "task":
        return (
          <>
            {!taskDetail && <h1>{role ? "Quản lý bài tập" : "Bài tập của tôi"}</h1>}
            {tasks}
          </>
        );
    }
  };
  return (
    <div className="page">
      {content()}
      {pendingTask && (
        <Modal title="Tạo dự án" close={() => setPendingTask(null)}>
          <form className="stack" onSubmit={confirmStartTask}>
            <Field
              label="Tên dự án *"
              autoFocus
              required
              placeholder="Nhập tên dự án…"
              value={projectName}
              onChange={(e) => {
                setProjectName(e.target.value);
                setProjectErr("");
              }}
            />
            <Field label="Lớp" value={pendingTask.code} readOnly disabled />
            <Field label="Bài tập" value={pendingTask.title} readOnly disabled />
            {projectErr && (
              <p className="red" role="alert">
                {projectErr}
              </p>
            )}
            <div className="row justify-end">
              <button type="button" onClick={() => setPendingTask(null)}>
                Hủy
              </button>
              <button className="primary">Tạo dự án</button>
            </div>
          </form>
        </Modal>
      )}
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
                const used = new Set((props.all || classes).map((c) => c[0]));
                let code = "SE" + (1845 + (props.all || classes).length);
                for (let n = 1; used.has(code); n++)
                  code = "SE" + (1845 + (props.all || classes).length + n);
                setClasses([...classes, [code, text.trim()]]);
                update({
                  class: classes.length,
                  classMeta: {
                    ...d.classMeta,
                    [code]: {
                      ...(d.classMeta?.[code] || {}),
                      ownerId: account.id,
                      ownerName: account.name,
                      created: new Date().toISOString().slice(0, 10),
                    },
                  },
                });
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
