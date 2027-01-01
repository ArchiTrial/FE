import { useState } from "react";
import {
  UsersRound,
  Activity,
  CheckCircle2,
  TriangleAlert,
  ArrowUpRight,
  GraduationCap,
  BookOpen,
  ShieldCheck,
  Lock,
  UserCheck,
  Layers,
  ClipboardList,
  Server,
} from "lucide-react";
import { roles } from "@/lib/access";
import { Modal, Table } from "@/components/ui";
import { stateOf, status, severity, ago } from "@/lib/model";
import { date, day, Choices, Flag } from "@/components/DataGrid";
import { isOpen } from "./Reports";
import { services, workers } from "./Health";

const ROLE_COLORS = ["#594de8", "#24ad99", "#f4aa49"];
const METRIC_COLORS = ["var(--accent)", "#2185d4", "var(--green)", "var(--red)"];
const SEVERITY_COLORS = ["#df5260", "#f18b44", "#f2bb40", "#37b4a0"];

export default function Dashboard({ system: s, accounts, go, assignedClasses, records }) {
  const [summary, setSummary] = useState("");
  const [chart, setChart] = useState(0);

  const users = accounts.filter((a) => stateOf(a) !== status[3]);
  const counts = roles.map((_, i) => users.filter((a) => a.role === i).length);
  const open = s.reports.filter(isOpen);
  const runs = s.runs.reduce((n, r) => n + r.count, 0);
  const failed = s.runs.reduce((n, r) => n + r.failed, 0);
  const allTasks = records?.student?.assignments || [];
  const taskMeta = records?.student?.meta || {};
  const tasks = allTasks.length;
  const health = services(s);
  const stable = health.filter((r) => r[1] === "Ổn định").length;

  const series = s.runs.map((r, i) => ({
    label: day(r.date).slice(5).split("-").reverse().join("/"),
    value: chart ? users.filter((a) => day(a.created) === day(ago(6 - i))).length : r.count,
  }));
  const max = Math.max(...series.map((r) => r.value), 1);
  const totalUsers = Math.max(users.length, 1);
  const first = (100 * counts[0]) / totalUsers;
  const last = 100 - (100 * counts[2]) / totalUsers;

  const main = [
    ["Tổng người dùng", users.length, UsersRound, "users", {}],
    ["Lượt mô phỏng", runs, Activity, "health", { runs: true }],
    [
      "Tỷ lệ thành công",
      runs ? (((runs - failed) * 100) / runs).toFixed(1).replace(".", ",") + "%" : "0%",
      CheckCircle2,
      "health",
      { runs: true, result: "Thành công" },
    ],
    ["Sự cố đang mở", open.length, TriangleAlert, "reports", { open: true }],
  ];
  const mainHints = [
    `${users.filter((a) => a.active).length} tài khoản hoạt động`,
    `${workers(s).reduce((n, w) => n + w.jobs, 0)} tác vụ đang chạy`,
    `${failed} lượt thất bại`,
    `${open.filter((r) => r.severity === severity[0]).length} sự cố nghiêm trọng`,
  ];

  const small = [
    ...roles.map((r, i) => [
      r,
      counts[i],
      [GraduationCap, BookOpen, ShieldCheck][i],
      "users",
      { label: r },
    ]),
    ["Hoạt động", users.filter((a) => a.active).length, UserCheck, "users", { status: status[0] }],
    [
      "Tạm khóa",
      users.filter((a) => stateOf(a) === status[1]).length,
      Lock,
      "users",
      { status: status[1] },
    ],
    ["Lớp học", assignedClasses.length, Layers],
    ["Bài tập", tasks, ClipboardList],
  ];

  return (
    <>
      <div className="row justify-between">
        <div>
          <h1>Tổng quan hệ thống</h1>
          <p>Hoạt động trên {s.settings.platform || "ArchiTrial"} · 7 ngày gần nhất</p>
        </div>
        <button onClick={() => go("health")}>
          <Server />
          <span className={stable === 7 ? "green" : "amber"}>{stable}/7 dịch vụ ổn định</span>
        </button>
      </div>

      <div className="ad-metrics">
        {main.map(([label, value, Icon, target, f]: any, i) => (
          <button className="box ad-metric" key={label} onClick={() => go(target, f)}>
            <span className="row">
              <span className="ad-symbol" style={{ color: METRIC_COLORS[i] }}>
                <Icon />
              </span>
              {label}
              <ArrowUpRight className="ml-auto" />
            </span>
            <strong>{value}</strong>
            <small>{mainHints[i]}</small>
          </button>
        ))}
      </div>

      <div className="ad-summary box">
        {small.map(([label, value, Icon, target, f]: any) => (
          <button key={label} onClick={() => (target ? go(target, f) : setSummary(label))}>
            <Icon />
            <strong>{value}</strong>
            <small>{label}</small>
          </button>
        ))}
      </div>

      <div className="ad-charts">
        <section className="box">
          <Choices items={["Lượt mô phỏng", "Người dùng mới"]} set={setChart} value={chart} />
          <div className="ad-bars">
            {series.map(({ label, value }, i) => (
              <button
                key={label}
                onClick={() =>
                  chart
                    ? go("users", { start: day(ago(6 - i)), end: day(ago(6 - i)) })
                    : go("health", { runs: true, q: day(s.runs[i].date) })
                }
              >
                <strong>{value}</strong>
                <span style={{ height: Math.max(2, (140 * value) / max) }} />
                <small>{label}</small>
              </button>
            ))}
          </div>
        </section>

        <section className="box">
          <h2>Phân bố vai trò</h2>
          <div className="ad-rolechart">
            <div
              className="ad-ring"
              style={{
                background: `conic-gradient(${ROLE_COLORS[0]} ${first}%,${ROLE_COLORS[1]} ${first}% ${last}%,${ROLE_COLORS[2]} ${last}%)`,
              }}
            >
              <strong>{users.length}</strong>
            </div>
            <div>
              {roles.map((r, i) => (
                <button key={r} onClick={() => go("users", { label: r })}>
                  <span className="ad-dot" style={{ background: ROLE_COLORS[i] }} />
                  {r}
                  <strong className="ml-auto">{counts[i]}</strong>
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>

      <div className="ad-charts">
        <section className="box">
          <div className="row justify-between">
            <h2>Hoạt động gần đây</h2>
            <button className="flat" onClick={() => go("logs")}>
              Xem tất cả <ArrowUpRight />
            </button>
          </div>
          <Table
            heads="Hoạt động|Người thực hiện|Thời gian"
            rows={s.logs.slice(0, 5).map((l) => [l.action, l.actor, date(l.time)])}
            open={(i) => go("logs", { q: s.logs[i].id })}
          />
        </section>

        <section className="box">
          <h2>Sự cố đang mở</h2>
          {severity.map((v, i) => {
            const n = open.filter((r) => r.severity === v).length;
            return (
              <button
                key={v}
                className="ad-level"
                onClick={() => go("reports", { open: true, severity: v })}
              >
                {v}
                <strong>{n}</strong>
                <span>
                  <i
                    style={{
                      background: SEVERITY_COLORS[i],
                      width: (100 * n) / Math.max(open.length, 1) + "%",
                    }}
                  />
                </span>
              </button>
            );
          })}
        </section>
      </div>

      <section className="box">
        <h2>Tình trạng hệ thống</h2>
        <div className="ad-services">
          {health.map(([k, v]) => (
            <button key={k} onClick={() => go("health")}>
              {k}
              <Flag value={v} />
            </button>
          ))}
        </div>
      </section>

      {summary && (
        <Modal title={summary + " · Số liệu vận hành"} close={() => setSummary("")}>
          <p>Không bao gồm bài nộp, điểm hoặc thiết kế riêng tư.</p>
          <Table
            heads={
              summary === "Lớp học" ? "Mã lớp|Tên lớp|Giảng viên" : "Mã bài tập|Lớp|Trạng thái"
            }
            rows={
              summary === "Lớp học"
                ? assignedClasses.map(([c, n]) => [
                    c,
                    n,
                    records?.student?.classMeta?.[c]?.ownerName || "Trần Đức Huy",
                  ])
                : allTasks.map((t, i) => [
                    "BT-" + (i + 1),
                    taskMeta[t]?.classCode || "Tất cả lớp",
                    <Flag value={taskMeta[t]?.status || "Đã công bố"} />,
                  ])
            }
          />
        </Modal>
      )}
    </>
  );
}
