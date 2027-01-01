import {
  ArrowRight,
  Bell,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  GraduationCap,
  UsersRound,
} from "lucide-react";
import { Badge } from "@/components/ui";
import { Announcements } from "./Extras";
import { roster } from "@/features/instructor/Students";
import { GONE, seed as groupSeed } from "./Groups";

const ALL = "Tất cả lớp";
const dayMs = 86400000;

function dateLabel(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Chưa đặt hạn"
    : date.toLocaleDateString("vi-VN", { day: "numeric", month: "short" });
}

function dueLabel(task: any) {
  if (task.dueMode === "days" && !task.start)
    return `Chưa bắt đầu · ${task.durationDays || 7} ngày`;
  if (!task.due) return "Chưa đặt hạn";
  const remaining = Math.ceil((new Date(task.due).getTime() - Date.now()) / dayMs);
  if (Number.isNaN(remaining)) return "Chưa đặt hạn";
  if (remaining < 0) return `Quá hạn ${-remaining} ngày`;
  if (remaining === 0) return `Hạn hôm nay · ${dateLabel(task.due)}`;
  return `Còn ${remaining} ngày · ${dateLabel(task.due)}`;
}

function startBlocked(task: any) {
  if (["Đã đóng", "Lưu trữ"].includes(task.status)) return "Bài tập đã đóng";
  if (task.dueMode === "days" && !task.start) return "Bài tập chưa bắt đầu";
  if (
    task.due &&
    new Date(task.due).getTime() + (Number(task.grace) || 0) * 3600000 < Date.now() &&
    task.late === "Không cho phép"
  )
    return "Đã quá hạn nộp";
  return "";
}

function statusTone(status: string) {
  if (["Đã nộp", "Đã công bố", "Đang mở"].includes(status)) return "green";
  if (["Quá hạn", "Đã đóng", "Lưu trữ"].includes(status)) return "red";
  if (["Nháp", "Chưa nộp", "Chưa bắt đầu"].includes(status)) return "amber";
  return "blue";
}

function classStatusTone(status: string) {
  if (status === "Lưu trữ") return "red";
  if (status === "Đã kết thúc") return "amber";
  return "green";
}

export default function ClassOverview({
  data,
  role,
  classItem,
  classes,
  update,
  go,
  can,
  onStartTask,
  onOpenTask,
  quickActions = [],
  joinInfo,
}: any) {
  const code = classItem.code;
  const classGroups = (data.groups || []).filter((id) => {
    const group = { ...groupSeed[id], ...data.groupMeta?.[id] };
    return (group.classCode || "SE1845") === code && group.status !== GONE;
  });
  const groupIds = new Set(classGroups);
  const students = roster(data, classes).filter(
    (entry) => entry.code === code && entry.status === "Đang học",
  );
  const studentNames = new Set(students.map((entry) => entry.name));
  const classUnits = (data.units || []).filter((unit) =>
    unit.gid ? groupIds.has(unit.gid) : studentNames.has(unit.name),
  );
  const submittedSnapshots =
    role === 1
      ? classUnits.flatMap((unit) => unit.record?.snapshots || [])
      : data.allSnapshots || data.snapshots || [];
  const tasks = (data.assignments || [])
    .map((title) => ({ title, ...(data.meta?.[title] || {}) }))
    .filter((task) => [undefined, "", ALL, code].includes(task.classCode))
    .filter((task) => task.status !== "Lưu trữ")
    .filter(
      (task) =>
        role === 1 ||
        ((task.status || "Đã công bố") === "Đã công bố" &&
          (!task.publishAt || new Date(task.publishAt) <= new Date())) ||
        task.status === "Đã đóng",
    );
  const classTaskNames = new Set(tasks.map((task) => task.title));
  const classSnapshots = submittedSnapshots.filter((snapshot) => classTaskNames.has(snapshot.task));
  const taskCountFor = (title: string) =>
    classSnapshots.filter((snapshot) => snapshot.task === title).length;
  const studentSubmitted = tasks.filter((task) => taskCountFor(task.title) > 0).length;
  const currentGroup = data.myGroup
    ? { ...groupSeed[data.myGroup], ...data.groupMeta?.[data.myGroup] }
    : null;
  const currentGroupId = currentGroup && groupIds.has(data.myGroup) ? data.myGroup : "";
  const studentNextTask = tasks
    .filter((task) => !taskCountFor(task.title) && task.due)
    .sort((a, b) => new Date(a.due).getTime() - new Date(b.due).getTime())[0];
  const taskRows = [...tasks]
    .sort((a, b) => {
      if (role === 0) {
        const aDone = taskCountFor(a.title) > 0;
        const bDone = taskCountFor(b.title) > 0;
        if (aDone !== bDone) return aDone ? 1 : -1;
      }
      return (a.due || "9999").localeCompare(b.due || "9999");
    })
    .slice(0, 5);
  const teacherName = classItem.ownerName || classItem.instructorName || "—";
  const term = classItem.semester
    ? `${classItem.semester} ${classItem.year || ""}`.trim()
    : "Chưa cập nhật học kỳ";
  const studentStats = [
    { label: "Bài tập", value: tasks.length, detail: "Trong lớp", Icon: ClipboardList },
    { label: "Đã nộp", value: `${studentSubmitted}/${tasks.length}`, detail: "Bài đã hoàn tất", Icon: CheckCircle2 },
    {
      label: "Nhóm của tôi",
      value: currentGroupId || "Chưa có nhóm",
      detail: currentGroupId ? currentGroup?.name || currentGroupId : "Mở tab Nhóm để tham gia",
      Icon: UsersRound,
    },
    {
      label: "Hạn gần nhất",
      value: studentNextTask ? dueLabel(studentNextTask) : "—",
      detail: studentNextTask?.title || "Không có hạn nộp sắp tới",
      Icon: CalendarDays,
    },
  ];
  const instructorStats = [
    { label: "Sinh viên", value: students.length, detail: `Sĩ số tối đa ${classItem.max || 30}`, Icon: GraduationCap },
    { label: "Nhóm", value: classGroups.length, detail: "Nhóm đang hoạt động", Icon: UsersRound },
    { label: "Bài tập", value: tasks.length, detail: "Bài trong lớp", Icon: BookOpen },
    {
      label: "Lượt nộp",
      value: classSnapshots.length,
      detail: "Từ các nhóm trong lớp",
      Icon: CheckCircle2,
    },
  ];
  const stats = role === 1 ? instructorStats : studentStats;

  return (
    <div className={`class-overview ${role === 1 ? "is-instructor" : "is-student"}`}>
      <section className="class-overview-hero">
        <div className="class-overview-hero-copy">
          <div className="class-overview-eyebrow">
            <span className="class-overview-code">{code}</span>
            <Badge tone={classStatusTone(classItem.status)}>
              {classItem.status || "Đang mở"}
            </Badge>
          </div>
          <h2>Tổng quan lớp học</h2>
          {classItem.desc && <p>{classItem.desc}</p>}
          <div className="class-overview-meta">
            <span><CalendarDays aria-hidden="true" /> {term}</span>
            {classItem.start && classItem.end && (
              <span>
                <CalendarDays aria-hidden="true" /> {dateLabel(classItem.start)} – {dateLabel(classItem.end)}
              </span>
            )}
            <span><GraduationCap aria-hidden="true" /> {classItem.department || "Software Engineering"}</span>
            <span><UsersRound aria-hidden="true" /> {teacherName}</span>
          </div>
        </div>
        <div className="class-overview-hero-actions">
          {role === 1 && can?.("task", 1) ? (
            <button className="primary" onClick={() => go("create")}>
              <ClipboardList aria-hidden="true" /> Tạo bài tập
            </button>
          ) : role === 0 ? (
            <button className="primary" onClick={() => go("task")}>
              <BookOpen aria-hidden="true" /> Xem bài tập
            </button>
          ) : null}
        </div>
      </section>

      <section className="class-overview-stats" aria-label="Tóm tắt lớp học">
        {stats.map(({ label, value, detail, Icon }) => (
          <article className="class-overview-stat" key={label}>
            <span className="class-overview-stat-icon"><Icon aria-hidden="true" /></span>
            <div className="class-overview-stat-copy">
              <span>{label}</span>
              <strong title={String(value)}>{value}</strong>
              <small title={detail}>{detail}</small>
            </div>
          </article>
        ))}
      </section>

      <div className="class-overview-grid">
        <section className="box class-overview-panel">
          <div className="class-overview-section-heading">
            <div>
              <span className="class-overview-kicker">HỌC TẬP</span>
              <h2>Bài tập trong lớp</h2>
            </div>
            <button className="class-overview-text-button" onClick={() => go("task")}>
              Tất cả <ArrowRight aria-hidden="true" />
            </button>
          </div>
          {taskRows.length ? (
            <div className="class-overview-task-list">
              {taskRows.map((task) => {
                const submitted = taskCountFor(task.title);
                const blocked = role === 0 ? startBlocked(task) : "";
                const status =
                  role === 1
                    ? task.status || "Nháp"
                    : submitted
                      ? "Đã nộp"
                      : task.status === "Đã đóng"
                        ? "Đã đóng"
                        : task.due && new Date(task.due).getTime() < Date.now()
                          ? "Quá hạn"
                          : "Chưa nộp";
                return (
                  <button
                    className="class-overview-task"
                    key={task.title}
                    disabled={!!blocked}
                    title={blocked || undefined}
                    onClick={() => {
                      update({ task: task.title });
                      if (role === 1) {
                        if (onOpenTask) onOpenTask(task.title);
                        else go("submit");
                      } else if (onStartTask) onStartTask(task.title, task.classCode || code);
                      else go("task");
                    }}
                  >
                    <span className="class-overview-task-icon"><ClipboardList aria-hidden="true" /></span>
                    <span className="class-overview-task-copy">
                      <strong>{task.title}</strong>
                      <small>
                        {role === 1
                          ? `${taskCountFor(task.title)} lượt nộp · ${dueLabel(task)}`
                          : dueLabel(task)}
                      </small>
                    </span>
                    <Badge tone={statusTone(status)}>{status}</Badge>
                    <ArrowRight aria-hidden="true" className="class-overview-task-arrow" />
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="class-overview-empty">
              <BookOpen aria-hidden="true" />
              <strong>Chưa có bài tập cho lớp này</strong>
              <small>{role === 1 ? "Tạo bài tập để bắt đầu giao việc cho lớp." : "Bài tập mới sẽ xuất hiện tại đây khi được công bố."}</small>
            </div>
          )}
        </section>

        <div className="class-overview-side">
          <section className="box class-overview-panel class-overview-announcements">
            <div className="class-overview-section-heading">
              <div>
                <span className="class-overview-kicker">CẬP NHẬT</span>
                <h2>Thông báo lớp</h2>
              </div>
              <Bell aria-hidden="true" />
            </div>
            <Announcements
              data={data}
              update={update}
              code={code}
              canEdit={role === 1 && can?.("class", 1)}
              groups={classGroups}
            />
          </section>

          {role === 1 && joinInfo && (
            <section className="box class-overview-panel class-overview-enrollment">
              <div className="class-overview-section-heading">
                <div>
                  <span className="class-overview-kicker">GHI DANH</span>
                  <h2>Thông tin tham gia</h2>
                </div>
              </div>
              <div className="class-overview-info-row"><span>Mã lớp</span><strong>{code}</strong></div>
              <div className="class-overview-info-row"><span>Mã ghi danh</span><strong>{joinInfo.code || "—"}</strong></div>
              <div className="class-overview-info-row"><span>Lượt dùng</span><strong>{joinInfo.usage || "—"}</strong></div>
              <div className="class-overview-info-row"><span>Hạn sử dụng</span><strong>{joinInfo.expires || "Không giới hạn"}</strong></div>
              <div className="class-overview-info-row"><span>OTP / QR</span><strong>{joinInfo.otp || "Chưa tạo"}</strong></div>
            </section>
          )}

          {quickActions.length > 0 && (
            <section className="box class-overview-panel class-overview-quick">
              <div className="class-overview-section-heading">
                <div>
                  <span className="class-overview-kicker">LỐI TẮT</span>
                  <h2>Truy cập nhanh</h2>
                </div>
              </div>
              {quickActions.map(({ label, Icon, onClick }) => (
                <button className="class-overview-quick-link" key={label} onClick={onClick}>
                  <Icon aria-hidden="true" />
                  <span>{label}</span>
                  <ArrowRight aria-hidden="true" />
                </button>
              ))}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
