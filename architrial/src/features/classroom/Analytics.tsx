import { Grid, csv } from "@/components/DataGrid";
import "@/features/admin/admin.css";
import { TriangleAlert, GitCompareArrows, Clock3, Activity } from "lucide-react";
import { useState } from "react";
import { Badge, Field, Metrics, Table } from "@/components/ui";
export const runs = ["RUN-2026-00124", "RUN-2026-00118", "RUN-2026-00097"];
const designs = ["Three-Tier Architecture v2", "Three-Tier Architecture v1", "Monolithic v1"];
const values = [
  [142, 246, 118, 98.3, 22, 72],
  [197, 325, 109, 90.8, 51, 89],
  [252, 430, 136, 85, 73, 94],
];
const labels = [
    "Phản hồi trung bình",
    "Phản hồi P95",
    "Thông lượng",
    "Tỷ lệ hoàn tất",
    "Chờ trung bình",
    "Sử dụng tài nguyên",
  ],
  units = ["ms", "ms", "req/s", "%", "ms", "%"];
const metric = (i, j) =>
  values[i][j].toLocaleString("vi-VN") + (units[j] === "%" ? "" : " ") + units[j];
function Chart({ i, j, b = -1 }) {
  const [focus, f] = useState(-1);
  const title = ["Thời gian phản hồi", "Thông lượng", "Sử dụng tài nguyên", "Độ dài hàng đợi"][j],
    unit = ["ms", "req/s", "%", "yêu cầu"][j];
  const max = [400, 200, 100, 50][j];
  function points(k) {
    const avg = j === 3 ? [12, 27, 34][k] : values[k][[0, 2, 5][j]];
    return Array.from({ length: 31 }, (_, t) =>
      Math.min(
        max,
        Math.round(
          avg *
            (0.91 +
              0.1 * Math.sin(t * 0.5 + k) +
              0.07 * Math.cos(t * 3.3 + j) +
              0.05 * Math.sin(t * 9.1 + k) +
              (t === 16 && j === 0 ? 0.37 : 0)),
        ),
      ),
    );
  }
  const tick = focus < 0 ? 30 : focus;
  const readout = `${String(Math.floor(tick / 3)).padStart(2, "0")}:${String((tick % 3) * 20).padStart(2, "0")}`;
  return (
    <section className="box chart">
      <div className="row justify-between">
        <h3>{title}</h3>
        <span className="muted">{unit}</span>
      </div>
      <div className="row chartLegend">
        <Clock3 />
        {readout}
        {[i, b].map(
          (k, a) =>
            k >= 0 && (
              <strong key={a} className={a ? "green" : "brand"}>
                {b >= 0 ? (a ? "B · " : "A · ") : ""}
                {points(k)[tick]} {unit}
              </strong>
            ),
        )}
      </div>
      <svg
        viewBox="0 0 480 185"
        className="w-full text-[12px]"
        tabIndex={0}
        role="slider"
        aria-label={title + " theo thời gian"}
        aria-valuemin={0}
        aria-valuemax={600}
        aria-valuenow={tick * 20}
        aria-valuetext={`${readout} · ${points(i)[tick]} ${unit}${b >= 0 ? " và " + points(b)[tick] + " " + unit : ""}`}
        onKeyDown={(ev) => {
          if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(ev.key)) {
            ev.preventDefault();
            f(
              ev.key === "Home"
                ? 0
                : ev.key === "End"
                  ? 30
                  : Math.min(30, Math.max(0, tick + (ev.key === "ArrowLeft" ? -1 : 1))),
            );
          }
        }}
        onBlur={() => f(-1)}
        onPointerLeave={() => f(-1)}
        onPointerMove={(ev) => {
          const r = ev.currentTarget.getBoundingClientRect();
          f(
            Math.max(
              0,
              Math.min(30, Math.round((((ev.clientX - r.left) * 480) / r.width - 32) / 14)),
            ),
          );
        }}
      >
        {focus >= 0 && (
          <path d={`M${32 + tick * 14} 10v140`} stroke="var(--muted)" strokeDasharray="3 3" />
        )}
        {[0, 1, 2, 3, 4].map((t) => (
          <g key={t} fill="var(--muted)">
            <text x="0" y={154 - t * 35}>
              {(max * t) / 4}
            </text>
            <path d={`M32 ${150 - t * 35}h420`} stroke="var(--line)" strokeDasharray="4 3" />
          </g>
        ))}
        {[0, 2, 4, 6, 8, 10].map((t) => (
          <text key={t} x={32 + t * 42} y="176" textAnchor="middle" fill="var(--muted)">
            {t} phút
          </text>
        ))}
        {[i, b].map((k, a) => {
          if (k < 0) return null;
          const p = points(k),
            color = a ? "var(--green)" : "var(--accent)",
            d = p.map((v, t) => `${32 + t * 14},${150 - (v / max) * 140}`).join(" ");
          return (
            <g key={a} fill={color}>
              <polygon points={`32,150 ${d} 452,150`} opacity=".06" />
              <polyline
                points={d}
                stroke={color}
                strokeWidth="2.4"
                strokeDasharray={a ? "6 3" : undefined}
                strokeLinejoin="round"
                fill="none"
              />
              <circle
                cx={32 + tick * 14}
                cy={150 - (p[tick] / max) * 140}
                stroke="var(--surface)"
                strokeWidth={2}
                r="5"
              />
            </g>
          );
        })}
      </svg>
    </section>
  );
}
export default function Analytics({ compare, go, initial, role }) {
  const [i, I] = useState(initial),
    [b, B] = useState(initial === 0 ? 1 : 0),
    ok = (i === 2) === (b === 2),
    pick = (k, set, label) => (
      <Field
        label={label}
        options={designs.map((d, x) => d + " · " + runs[x])}
        value={designs[k] + " · " + runs[k]}
        onChange={(e) => set(e.target.selectedIndex)}
      />
    );
  if (compare)
    return (
      <>
        <h1>So sánh thiết kế</h1>
        <div className="pair">
          <div className="box brand">
            {pick(i, I, "Thiết kế A · Nét liền")}Kịch bản v{i === 2 ? 2 : 1} · Mô hình v1
          </div>
          <div className="box green">
            {pick(b, B, "Thiết kế B · Nét đứt")}Kịch bản v{b === 2 ? 2 : 1} · Mô hình v1
          </div>
        </div>
        {!ok ? (
          <div className="notice amber">
            Khác phiên bản kịch bản (120 và 160 yêu cầu/s). Không thể so sánh công bằng. Hãy chọn
            cùng điều kiện mô phỏng.
          </div>
        ) : i === b ? (
          <p>Hãy chọn hai thiết kế khác nhau.</p>
        ) : (
          <>
            <Badge>Cùng kịch bản và mô hình · Ước tính minh họa</Badge>
            <div className="pair">
              <Chart i={i} j={0} b={b} />
              <Chart i={i} j={1} b={b} />
            </div>
            <Table
              heads="Chỉ số|Thiết kế A|Thiết kế B"
              rows={[
                ...labels.map((l, j) => [l, metric(i, j), metric(b, j)]),
                ["Đủ điều kiện xếp hạng", ...[i, b].map((k) => (k ? "Không" : "Có"))],
                ["Nút thắt", ...[i, b].map((k) => (k ? "Application Server" : "Database"))],
              ]}
            />
            <p>
              Đề xuất: Tăng số bản sao Application Server ở v1 và thêm Cache để giảm tải đọc dữ
              liệu.
            </p>
          </>
        )}
      </>
    );
  return (
    <>
      <div className="row">
        <Activity className="brand" />
        <h1 className="runId">{runs[i]}</h1>
        <Badge>Hoàn tất</Badge>
        <Badge tone="amber">Ước tính minh họa</Badge>
        <div className="grow" />
        {!role && (
          <button className="primary" onClick={() => go("compare", i)}>
            <GitCompareArrows />
            So sánh thiết kế
          </button>
        )}
      </div>
      <div className="pair items-end runContext">
        {pick(i, I, "Thiết kế và lượt mô phỏng")}
        <p>
          Kịch bản v{i === 2 ? 2 : 1} · Mô hình v1 · {i === 2 ? 160 : 120} yêu cầu/s
          <br />
          Bắt đầu 14:20 · Kết thúc 14:30 · {18 - i}/06/2026
        </p>
      </div>
      <p className="sampleNote">Dữ liệu minh họa, không phải số đo thực tế.</p>
      <Metrics
        items={labels.map((l, j) => [
          l,
          values[i][j].toLocaleString("vi-VN"),
          units[j],
          j === 1 ? "Mục tiêu ≤ 300 ms" : j === 3 ? "Mục tiêu ≥ 95%" : null,
        ])}
      />
      <div className="notice amber" role="status">
        <TriangleAlert />
        {i
          ? "Application Server quá tải · P95 vượt mục tiêu 300 ms · Tỷ lệ hoàn tất dưới 95%. Kiểm tra giới hạn 24 vCPU."
          : "Database đạt 86% công suất. Theo dõi hàng đợi trước khi tăng tải."}
      </div>
      <div className="pair">
        {[0, 1, 2, 3].map((j) => (
          <Chart key={j} i={i} j={j} />
        ))}
      </div>
      <h2>Hiệu suất thành phần</h2>
      <Table
        heads="Thành phần|Mức sử dụng|Chờ trung bình|Hàng đợi|Trạng thái"
        rows={["Load Balancer", "Application Server", "Database", "Cache"]
          .slice(i === 2 ? 1 : 0, i ? 3 : 4)
          .map((c, j) => {
            const u = [
              [43, 71, 86, 48],
              [57, 96, 84],
              [98, 85],
            ][i][j];
            return [
              c,
              <div className="row">
                <progress
                  aria-label={"Mức sử dụng của " + c}
                  className={u > 90 ? "red" : u > 80 ? "amber" : "brand"}
                  max={100}
                  value={u}
                />
                {u}%
              </div>,
              Math.round(u / 3) + " ms",
              Math.round(u / 6) + " yêu cầu",
              <Badge tone={u > 90 ? "red" : u > 80 ? "amber" : "green"}>
                {u > 90 ? "Quá tải" : u > 80 ? "Tải cao" : "Ổn định"}
              </Badge>,
            ];
          })}
      />
      <h2>Truy vết yêu cầu mẫu</h2>
      <Table
        heads="Mã yêu cầu|Đường đi & thời gian xử lý"
        rows={[1, 2, 3].map((t) => [
          "REQ-004" + t,
          `Web Client → ${i === 2 ? "" : "Load Balancer (2 ms) → "}Application Server (${21 + t} ms) → ${!i && t === 2 ? "Cache (3 ms)" : "Database (15 ms)"}`,
        ])}
      />
    </>
  );
}

export function RunHistory({ go }) {
  const rows = runs.map((id, k) => ({
    id,
    k,
    design: designs[k],
    p95: values[k][1],
    flow: values[k][2],
    done: values[k][3],
    result: values[k][1] <= 300 && values[k][3] >= 95 ? "Đạt mục tiêu" : "Chưa đạt",
  }));
  const heads = [
    "Run ID",
    "Phiên bản",
    "Kịch bản",
    "P95 (ms)",
    "Thông lượng (req/s)",
    "Hoàn tất (%)",
    "Kết quả",
  ];
  const cells = (r) => [r.id, r.design, "Poisson, 600 giây", r.p95, r.flow, r.done, r.result];
  return (
    <div className="ad ad-grid">
      <h2>Lịch sử mô phỏng (dữ liệu mẫu)</h2>
      <button onClick={() => csv("lich-su-mo-phong", [heads, ...rows.map(cells)])}>Xuất CSV</button>
      <Grid
        rows={rows}
        heads={heads.join("|")}
        search={(r) => r.id + " " + r.design}
        filters={{ result: ["Kết quả", ["Đạt mục tiêu", "Chưa đạt"]] }}
        sort={{ id: "Run ID", p95: "P95" }}
        cells={cells}
        open={(r) => go("run", r.k)}
      />
    </div>
  );
}
