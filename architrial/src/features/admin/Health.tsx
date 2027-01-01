import { useState } from "react";
import { Activity } from "lucide-react";
import { Modal, Metrics } from "@/components/ui";
import { now, ago } from "@/lib/model";
import { Choices, Detail, Confirm, Grid, Flag, date, day } from "@/components/DataGrid";

export function workers(s) {
  return Array.from({ length: s.simulation.workers }, (_, i) => {
    const id = "WRK-" + String(i + 1).padStart(2, "0");
    const entry = s.workers[id];
    const running = s.simulation.engine && !entry?.paused;
    return {
      id,
      status: running ? "Hoạt động" : "Tạm dừng",
      cpu: running ? (i * 19 + 31) % 85 : 0,
      ram: running ? (i * 13 + 46) % 89 : 0,
      jobs: running && i < s.simulation.concurrent ? 1 : 0,
      heartbeat: entry?.time || ago(0.0001),
      logs: entry?.logs || [],
    };
  });
}

export function services(s) {
  const running = workers(s).filter((w) => w.status === "Hoạt động").length;
  return [
    ["Ứng dụng", s.settings.maintenance ? "Bảo trì" : "Ổn định"],
    ["Cơ sở dữ liệu", "Ổn định"],
    [
      "Máy mô phỏng",
      !running ? "Tạm dừng" : running < s.simulation.workers ? "Suy giảm" : "Ổn định",
    ],
    [
      "Dịch vụ AI",
      !s.ai.enabled
        ? "Tắt"
        : s.providers.some((p) => p.id === s.primary && p.enabled && p.configured)
          ? "Ổn định"
          : "Suy giảm",
    ],
    ["Lưu trữ", "Ổn định"],
    ["API", "Ổn định"],
    ["Hàng đợi", running ? "Ổn định" : "Tạm dừng"],
  ];
}

export default function Health({ system: s, filter, commit, account, can }) {
  const [tab, setTab] = useState(filter.runs ? 1 : 0);
  const [selected, setSelected] = useState<any>(null);
  const [mode, setMode] = useState("");

  const items = workers(s);
  const activeWorkers = items.filter((w) => w.status === "Hoạt động");
  const slow = services(s).filter((r) => r[1] !== "Ổn định");
  const lastRun = s.runs.at(-1) || { count: 0, failed: 0 };
  const avgCpu = activeWorkers.length
    ? Math.round(activeWorkers.reduce((n, w) => n + w.cpu, 0) / activeWorkers.length)
    : 0;
  const avgRam = activeWorkers.length
    ? Math.round(activeWorkers.reduce((n, w) => n + w.ram, 0) / activeWorkers.length)
    : 0;
  const activeJobs = activeWorkers.reduce((n, w) => n + w.jobs, 0);
  const estResp = activeWorkers.length
    ? 80 + lastRun.failed * 11 + (items.length - activeWorkers.length) * 35
    : 0;
  const uptime = s.settings.maintenance
    ? "Bảo trì"
    : !s.simulation.engine
      ? "Tạm dừng"
      : slow.length
        ? "99,42%"
        : "99,98%";

  function apply() {
    const time = now();
    const entry = {
      paused: mode === "Tạm dừng",
      time,
      logs: [{ time, action: mode, actor: account.name }, ...selected.logs],
    };
    commit({ workers: { ...s.workers, [selected.id]: entry } }, mode, selected.id);
    setMode("");
    setSelected(null);
  }

  return (
    <>
      <Choices
        items={["Dịch vụ & máy xử lý", "Lượt mô phỏng", "Lịch sử tài nguyên"]}
        value={tab}
        set={setTab}
      />
      {tab === 1 ? (
        <Grid
          heads="Ngày|Số lượt|Kết quả"
          initial={filter}
          rows={s.runs.flatMap((r) => [
            { day: day(r.date), count: r.count - r.failed, result: "Thành công" },
            { day: day(r.date), count: r.failed, result: "Thất bại" },
          ])}
          search={(r) => r.day}
          filters={{ result: ["Kết quả", ["Thành công", "Thất bại"]] }}
          cells={(r) => [r.day, r.count, <Flag value={r.result} />]}
        />
      ) : tab === 2 ? (
        <Grid
          heads="Thời gian|CPU|RAM|Ổ đĩa|Phản hồi|Yêu cầu lỗi"
          rows={s.runs}
          cells={(r, i) => [
            day(r.date),
            [27, 38, 34, 51, 48, 59, 42][i] + "%",
            54 + i + "%",
            41 + i + "%",
            80 + r.failed * 11 + " ms",
            r.failed,
          ]}
        />
      ) : (
        <>
          {slow.length > 0 && (
            <div className="box amber">Cảnh báo · {slow.map((r) => r.join(": ")).join(" • ")}</div>
          )}
          <Metrics
            items={[
              ["CPU", avgCpu + "%"],
              ["RAM", avgRam + "%"],
              ["Ổ đĩa", "47%"],
              ["Mạng", activeWorkers.length ? 12 + activeJobs * 6 : 0, "Mbps"],
              ["Tác vụ chạy", activeJobs],
              ["Lỗi gần nhất", lastRun.failed],
              ["Phản hồi", estResp ? estResp + " ms" : "—"],
              ["Uptime", uptime],
            ]}
          />
          <div className="box ad-services">
            {services(s).map(([k, v]) => (
              <div key={k} className="row justify-between">
                {k}
                <Flag value={v} />
              </div>
            ))}
          </div>
          <h2 className="row">
            <Activity />
            Máy xử lý mô phỏng
          </h2>
          <Grid
            heads="Worker ID|Trạng thái|CPU|RAM|Tác vụ|Nhịp gần nhất"
            rows={items}
            cells={(w) => [
              w.id,
              <Flag value={w.status} />,
              w.cpu + "%",
              w.ram + "%",
              w.jobs,
              date(w.heartbeat),
            ]}
            open={can("health", 2) ? setSelected : null}
          />
        </>
      )}

      {selected && (
        <Modal title={selected.id} close={() => setSelected(null)}>
          <Detail
            rows={[
              ["Trạng thái", selected.status],
              ["CPU", selected.cpu + "%"],
              ["RAM", selected.ram + "%"],
              ["Tác vụ", selected.jobs],
              ["Nhịp gần nhất", date(selected.heartbeat)],
            ]}
          />
          <h3>Nhật ký máy xử lý</h3>
          {selected.logs.map((l) => (
            <p key={l.time}>
              {date(l.time)} · {l.actor} · {l.action}
            </p>
          ))}
          <p>
            Khởi tạo worker · {s.simulation.cpu} CPU · {s.simulation.ram} GB
          </p>
          <div className="row">
            {[selected.status === "Hoạt động" ? "Tạm dừng" : "Tiếp tục", "Khởi động lại"].map(
              (m) => (
                <button
                  disabled={!s.simulation.engine || !can("health", 7)}
                  key={m}
                  onClick={() => setMode(m)}
                >
                  {m}
                </button>
              ),
            )}
          </div>
          {mode && (
            <Confirm title={mode} close={() => setMode("")} ok={apply}>
              {mode === "Khởi động lại" && selected.status === "Tạm dừng"
                ? `${selected.id} đang tạm dừng và sẽ được bật lại ở trạng thái Hoạt động.`
                : `Thay đổi trạng thái ${selected.id} có thể làm gián đoạn tác vụ hiện tại.`}
            </Confirm>
          )}
        </Modal>
      )}
    </>
  );
}
