import { pdf } from "@/lib/report";
import { useEffect, useState } from "react";
import { Modal, Table } from "@/components/ui";
import { Grid, Detail, csv, date } from "@/components/DataGrid";
import "@/features/admin/admin.css";

const M = [
  ["avg", "Phản hồi trung bình (ms)"],
  ["p95", "P95 (ms)"],
  ["p99", "P99 (ms)"],
  ["tput", "Thông lượng (req/s)"],
  ["completion", "Hoàn tất (%)"],
  ["queue", "Hàng đợi"],
  ["cpu", "CPU (%)"],
  ["ram", "RAM (%)"],
];

export const stateOf = (r, now = Date.now()) =>
  r.cancelled
    ? "Đã hủy"
    : r.error
      ? "Thất bại"
      : now - Date.parse(r.at) < 1500
        ? "Đang chờ"
        : now - Date.parse(r.at) < 4000
          ? "Đang chạy"
          : "Hoàn tất";
const logs = (r) => [
  date(r.at) + " · Đưa vào hàng đợi",
  "Bắt đầu chạy " + r.design + " với " + r.rate + " req/s",
  r.error || "Nút thắt: " + r.bottleneck + " (CPU " + r.cpu + "%)",
  "Trạng thái: " + stateOf(r),
];
// Time series is interpolated from the steady-state estimate (30 s ramp-up).
function Line({ title, value }) {
  const points = Array.from(
    { length: 21 },
    (_, i) => value * Math.min(1, 0.4 + i * 0.2) * (1 + 0.04 * Math.sin(i * 2)),
  );
  const top = Math.max(1, ...points);
  return (
    <figure className="box">
      <figcaption>
        {title}: {value}
      </figcaption>
      <svg
        viewBox="0 0 200 60"
        className="w-full"
        role="img"
        aria-label={title + " theo thời gian"}
      >
        <polyline
          fill="none"
          stroke="var(--accent)"
          strokeWidth="1.5"
          points={points.map((v, i) => i * 10 + "," + (58 - (v / top) * 54)).join(" ")}
        />
      </svg>
    </figure>
  );
}

export default function SimRuns({ list = [], compare, save }: any) {
  const [now, setNow] = useState(Date.now());
  const busy = list.some((r) => ["Đang chờ", "Đang chạy"].includes(stateOf(r, now)));
  useEffect(() => {
    if (!busy) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [busy]);
  const [open, setOpen] = useState<any>(null),
    [a, setA] = useState(""),
    [b, setB] = useState(""),
    [forceCompare, setForceCompare] = useState(false);
  const done = list.filter((r) => stateOf(r) === "Hoàn tất");
  const A = done.find((r) => r.id === a) || done[1],
    B = done.find((r) => r.id === b) || done[0];
  if (!list.length) return <p>Chưa có lượt chạy nào. Hãy chạy mô phỏng từ trình thiết kế.</p>;
  const pick = (value, set, label) => (
    <label>
      {label}
      <select value={value} onChange={(e) => set(e.target.value)}>
        {done.map((r) => (
          <option key={r.id} value={r.id}>
            {r.id} · {r.design}
          </option>
        ))}
      </select>
    </label>
  );
  const diffConditions =
    compare && A && B
      ? [
          A.rate !== B.rate && `lưu lượng (${A.rate} vs ${B.rate} req/s)`,
          (A.duration || 600) !== (B.duration || 600) &&
            `thời lượng (${A.duration || 600}s vs ${B.duration || 600}s)`,
          (A.warmup || 30) !== (B.warmup || 30) &&
            `khởi động (${A.warmup || 30}s vs ${B.warmup || 30}s)`,
          (A.modelVersion || "des-web-1.0") !== (B.modelVersion || "des-web-1.0") &&
            `phiên bản mô hình (${A.modelVersion || "des-web-1.0"} vs ${B.modelVersion || "des-web-1.0"})`,
        ].filter(Boolean)
      : [];
  return (
    <div className="ad ad-grid">
      <p>Kết quả được ước tính từ thiết kế bằng mô hình hàng đợi đơn giản của bản demo.</p>
      {compare && done.length > 1 ? (
        <>
          <div className="row flex-wrap">
            {pick(A.id, setA, "Lượt A")}
            {pick(B.id, setB, "Lượt B")}
          </div>
          {diffConditions.length > 0 && (
            <div className="notice amber row justify-between flex-wrap" role="status">
              <span>
                Không so sánh trực tiếp: khác {diffConditions.join(", ")}. Hãy chọn hai lượt chạy
                cùng điều kiện mô phỏng.
              </span>
              <button type="button" onClick={() => setForceCompare((v) => !v)}>
                {forceCompare ? "Ẩn bảng chênh lệch" : "Vẫn xem để tham khảo"}
              </button>
            </div>
          )}
          {(diffConditions.length === 0 || forceCompare) && (
            <>
              <Table
                heads="Chỉ số|A|B|Thay đổi"
                rows={M.map(([k, t]) => [
                  t,
                  A[k],
                  B[k],
                  A[k] ? (((B[k] - A[k]) / A[k]) * 100).toFixed(1) + "%" : "—",
                ])}
              />
              {M.map(([k, t]) => (
                <figure key={k}>
                  <figcaption>{t}</figcaption>
                  {[
                    ["A", A],
                    ["B", B],
                  ].map(([n, run]: any) => (
                    <div className="row" key={n}>
                      <span>{n}</span>
                      <div
                        style={{
                          width: `${((Number(run[k]) || 0) / (Math.max(Number(A[k]), Number(B[k])) || 1)) * 70}%`,
                          height: 10,
                          background: "currentColor",
                          opacity: n === "A" ? 0.8 : 0.4,
                        }}
                      />
                      <small>{run[k]}</small>
                    </div>
                  ))}
                </figure>
              ))}
              <p>
                P95 thấp hơn: lượt {A.p95 <= B.p95 ? "A" : "B"}. Nút thắt: A là {A.bottleneck}, B là{" "}
                {B.bottleneck}.
              </p>
            </>
          )}
        </>
      ) : (
        <Grid
          rows={list.map((r) => ({ ...r, state: stateOf(r) }))}
          filters={{
            state: ["Trạng thái", ["Đang chờ", "Đang chạy", "Hoàn tất", "Thất bại", "Đã hủy"]],
          }}
          heads="Mã lượt|Trạng thái|Thiết kế|Chạy lúc|P95|Thông lượng|Hoàn tất"
          search={(r) => r.id + r.design}
          sort={{ at: "Thời gian", p95: "P95" }}
          cells={(r) => [
            r.id,
            r.state,
            r.design,
            date(r.at),
            r.p95 + " ms",
            r.tput,
            r.completion + "%",
          ]}
          open={setOpen}
        />
      )}
      <div className="row">
        <button
          onClick={() =>
            csv("mo-phong", [
              ["Mã", "Thiết kế", "Lưu lượng", ...M.map((m) => m[1])],
              ...list.map((r) => [r.id, r.design, r.rate, ...M.map(([k]) => r[k])]),
            ])
          }
        >
          Xuất CSV
        </button>
      </div>
      {open && (
        <Modal title={open.id + " · " + stateOf(open)} close={() => setOpen(null)}>
          {stateOf(open) === "Hoàn tất" && (
            <>
              <Detail
                rows={[
                  ["Bài tập", open.task],
                  ["Lưu lượng (req/s)", open.rate],
                  ...M.map(([k, t]) => [t, open[k]]),
                  ["Nút thắt", open.bottleneck],
                ]}
              />
              <p>Biểu đồ được nội suy từ giá trị ổn định.</p>
              {["p95", "tput", "cpu", "ram", "queue"].map((k) => (
                <Line key={k} title={M.find((m) => m[0] === k)![1]} value={open[k]} />
              ))}
              <button
                onClick={() =>
                  pdf(open.id, [
                    "Bao cao mo phong (ban demo) " + open.id,
                    open.design,
                    ...M.map(([k, t]) => t + ": " + open[k]),
                  ])
                }
              >
                Xuất báo cáo PDF
              </button>
            </>
          )}
          <details>
            <summary>Log</summary>
            {logs(open).map((t) => (
              <p key={t}>{t}</p>
            ))}
          </details>
          {["Đang chờ", "Đang chạy"].includes(stateOf(open)) && (
            <button
              onClick={() => {
                save(list.map((r) => (r.id === open.id ? { ...r, cancelled: true } : r)));
                setOpen(null);
              }}
            >
              Hủy lượt chạy
            </button>
          )}
        </Modal>
      )}
    </div>
  );
}
