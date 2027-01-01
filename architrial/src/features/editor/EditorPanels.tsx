import { useState } from "react";
import {
  CircleCheck,
  CircleX,
  Stethoscope,
  Wand2,
  Play,
  GitCompareArrows,
  Gauge,
  History,
  Download,
  Flag,
  Sparkles,
  FileDown,
  Printer,
  Heading,
  Type,
  Image as ImageIcon,
  BarChart2,
  Search,
  Trash2,
  RotateCcw,
} from "lucide-react";
import { Modal } from "@/components/ui";
import {
  type EdGraph,
  type Prescription,
  type SimResult,
  type ReportBlock,
  fmtLat,
  findBreakingPoint,
  quickSentences,
  generateAutoReport,
  blocksToMarkdown,
  sheetTemplates,
} from "./editorData";

function downloadBlob(name: string, content: string, mime: string) {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

export function NewSheetModal({
  title = "Tạo sheet mới",
  subtitle = "Chọn điểm xuất phát — sau đó sửa tùy ý.",
  initialName = "",
  prefix = "",
  close,
  onCreate,
}: {
  title?: string;
  subtitle?: string;
  initialName?: string;
  prefix?: string;
  close: () => void;
  onCreate: (tplId: string, name: string) => void;
}) {
  const [tplId, setTplId] = useState("monolith");
  const [name, setName] = useState(initialName);
  const [touched, setTouched] = useState(!!initialName);

  const defaultFor = (id: string) => {
    const t = sheetTemplates.find((x) => x.id === id) || sheetTemplates[0];
    const base = t.title.replace(/\s*\(.*\)/, "");
    return prefix ? `${prefix} · ${base}` : base;
  };

  const pickTemplate = (id: string) => {
    setTplId(id);
    if (!touched) setName(defaultFor(id));
  };

  const submit = (e: any) => {
    e.preventDefault();
    const finalName = name.trim() || defaultFor(tplId);
    onCreate(tplId, finalName);
  };

  return (
    <Modal title={title} close={close}>
      <form className="edPanelStack" onSubmit={submit}>
        <p className="muted" style={{ marginTop: -6 }}>{subtitle}</p>
        <label style={{ display: "grid", gap: 6, fontWeight: 600, fontSize: 12.5 }}>
          Tên sheet
          <input
            autoFocus
            placeholder={defaultFor(tplId)}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setTouched(true);
            }}
          />
        </label>
        <div className="edTplGrid">
          {sheetTemplates.map((tpl) => {
            const selected = tplId === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                aria-pressed={selected}
                className={"edTplCard " + (tpl.id === "blank" ? "blank " : "") + (selected ? "selected" : "")}
                onClick={() => pickTemplate(tpl.id)}
              >
                {tpl.preview.length > 0 && (
                  <div className="edTplPreview">
                    {tpl.preview.map((label, i) => (
                      <span className="edTplBox" key={label + i}>
                        <strong>{label}</strong>
                        {i < tpl.preview.length - 1 && <i>→</i>}
                      </span>
                    ))}
                  </div>
                )}
                <strong>{tpl.title}</strong>
                <small className="muted">{tpl.desc}</small>
              </button>
            );
          })}
        </div>
        <div className="row justify-end" style={{ gap: 8, marginTop: 4 }}>
          <button type="button" onClick={close}>Hủy</button>
          <button type="submit" className="edPrimaryBtn">Tạo sheet</button>
        </div>
      </form>
    </Modal>
  );
}

export function InspectorCheck({
  errors,
  warnings,
  taskIssues,
  prescriptions,
  onApply,
  onFocusNode,
}: {
  errors: string[];
  warnings: string[];
  taskIssues: string[];
  prescriptions: Prescription[];
  onApply: (rx: Prescription) => void;
  onFocusNode: (nodeId: number) => void;
}) {
  const allOk = !errors.length && !taskIssues.length;
  return (
    <div className="edPanelStack">
      <h3>Kiểm tra sơ đồ</h3>
      <div className={"edBanner " + (allOk ? "ok" : "err")}>
        {allOk ? <CircleCheck size={17} /> : <CircleX size={17} />}
        <span>
          {allOk
            ? "Sơ đồ hợp lệ, sẵn sàng chạy mô phỏng."
            : `${errors.length + taskIssues.length} vấn đề cần xử lý trước khi chạy.`}
        </span>
      </div>

      {errors.length > 0 && (
        <div className="edIssueList">
          {errors.map((e, i) => (
            <div className="edIssue err" key={"e-" + i}>
              <CircleX size={14} /> {e}
            </div>
          ))}
        </div>
      )}

      {taskIssues.length > 0 && (
        <div className="edIssueList">
          <small className="muted">Yêu cầu bài tập</small>
          {taskIssues.map((e, i) => (
            <div className="edIssue warn" key={"t-" + i}>
              {e}
            </div>
          ))}
        </div>
      )}

      {warnings.length > 0 && (
        <div className="edIssueList">
          <small className="muted">Cảnh báo</small>
          {warnings.map((w, i) => (
            <div className="edIssue warn" key={"w-" + i}>
              {w}
            </div>
          ))}
        </div>
      )}

      <div className="edDoctorHead">
        <div className="row">
          <Stethoscope size={16} className="edAccent" />
          <strong>Bác sĩ kiến trúc</strong>
        </div>
        <p className="muted">Ước tính theo lý thuyết hàng đợi. Hãy chạy mô phỏng để kiểm chứng.</p>
      </div>

      {prescriptions.length ? (
        <div className="edPanelStack">
          {prescriptions.map((rx) => (
            <div className="edRxCard" key={rx.id}>
              <strong>{rx.title}</strong>
              <p>{rx.detail}</p>
              <small className="edRxImpact">{rx.impact}</small>
              <div className="row">
                <button type="button" className="edPrimaryBtn" onClick={() => onApply(rx)}>
                  <Wand2 size={14} /> Áp dụng
                </button>
                <button type="button" className="flat" onClick={() => onFocusNode(rx.nodeId)}>
                  Xem khối
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="edEmptyBox">
          Chưa phát hiện nút nghẽn lớn theo ước tính lý thuyết.
        </div>
      )}
    </div>
  );
}

function HistogramChart({ data }: { data: { label: string; count: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.count));
  const w = 260, h = 115, padL = 32, padB = 20, padT = 8;
  const plotW = w - padL - 6, plotH = h - padB - padT;
  const bw = plotW / data.length;
  return (
    <div className="edChartCard">
      <div className="row justify-between">
        <strong>Phân bố thời gian phản hồi</strong>
        <small className="muted">số request theo ms</small>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="edSvgChart">
        {[0, 0.25, 0.5, 0.75, 1].map((f) => {
          const y = padT + plotH * (1 - f);
          return (
            <g key={f}>
              <line x1={padL} y1={y} x2={w - 6} y2={y} stroke="var(--line)" strokeWidth="0.7" />
              <text x={padL - 4} y={y + 3} textAnchor="end" fontSize="8" fill="var(--muted)">
                {Math.round(max * f)}
              </text>
            </g>
          );
        })}
        {data.map((d, i) => {
          const bh = (d.count / max) * plotH;
          return (
            <rect
              key={i}
              x={padL + i * bw + 1.5}
              y={padT + plotH - bh}
              width={Math.max(2, bw - 3)}
              height={bh}
              rx="2"
              fill="#3555df"
            />
          );
        })}
        {data.map((d, i) =>
          i % 3 === 1 ? (
            <text key={"l" + i} x={padL + i * bw + bw / 2} y={h - 6} textAnchor="middle" fontSize="8" fill="var(--muted)">
              {d.label}
            </text>
          ) : null,
        )}
      </svg>
    </div>
  );
}

function P95LineChart({ data }: { data: { t: number; v: number }[] }) {
  const max = Math.max(100, ...data.map((d) => d.v));
  const w = 260, h = 115, padL = 32, padB = 20, padT = 8;
  const plotW = w - padL - 6, plotH = h - padB - padT;
  const pts = data
    .map((d, i) => `${padL + (i / Math.max(1, data.length - 1)) * plotW},${padT + plotH - (d.v / max) * plotH}`)
    .join(" ");
  return (
    <div className="edChartCard">
      <div className="row justify-between">
        <strong>p95 theo thời gian</strong>
        <small className="muted">ms · giây mô phỏng</small>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="edSvgChart">
        {[0, 0.25, 0.5, 0.75, 1].map((f) => {
          const y = padT + plotH * (1 - f);
          return (
            <g key={f}>
              <line x1={padL} y1={y} x2={w - 6} y2={y} stroke="var(--line)" strokeWidth="0.7" />
              <text x={padL - 4} y={y + 3} textAnchor="end" fontSize="8" fill="var(--muted)">
                {Math.round(max * f)}
              </text>
            </g>
          );
        })}
        <polyline points={pts} fill="none" stroke="#be3651" strokeWidth="1.8" />
        {data.map((d, i) =>
          i % 4 === 0 ? (
            <text
              key={"l" + i}
              x={padL + (i / Math.max(1, data.length - 1)) * plotW}
              y={h - 6}
              textAnchor="middle"
              fontSize="8"
              fill="var(--muted)"
            >
              {d.t}
            </text>
          ) : null,
        )}
      </svg>
    </div>
  );
}

function FlowAreaChart({ data }: { data: { t: number; ok: number; fail: number }[] }) {
  const max = Math.max(10, ...data.map((d) => Math.max(d.ok, d.fail)));
  const w = 260, h = 115, padL = 32, padB = 20, padT = 8;
  const plotW = w - padL - 6, plotH = h - padB - padT;
  const xAt = (i: number) => padL + (i / Math.max(1, data.length - 1)) * plotW;
  const yAt = (v: number) => padT + plotH - (v / max) * plotH;
  const okLine = data.map((d, i) => `${xAt(i)},${yAt(d.ok)}`).join(" ");
  const failLine = data.map((d, i) => `${xAt(i)},${yAt(d.fail)}`).join(" ");
  const okArea = `${padL},${padT + plotH} ${okLine} ${padL + plotW},${padT + plotH}`;
  const failArea = `${padL},${padT + plotH} ${failLine} ${padL + plotW},${padT + plotH}`;
  return (
    <div className="edChartCard">
      <div className="row justify-between">
        <strong>Hoàn tất và thất bại</strong>
        <small className="muted">request/giây</small>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="edSvgChart">
        {[0, 0.25, 0.5, 0.75, 1].map((f) => {
          const y = padT + plotH * (1 - f);
          return (
            <g key={f}>
              <line x1={padL} y1={y} x2={w - 6} y2={y} stroke="var(--line)" strokeWidth="0.7" />
              <text x={padL - 4} y={y + 3} textAnchor="end" fontSize="8" fill="var(--muted)">
                {Math.round(max * f)}
              </text>
            </g>
          );
        })}
        <polygon points={okArea} fill="rgba(12, 134, 92, 0.14)" />
        <polyline points={okLine} fill="none" stroke="#0c865c" strokeWidth="1.5" />
        <polygon points={failArea} fill="rgba(190, 54, 81, 0.16)" />
        <polyline points={failLine} fill="none" stroke="#be3651" strokeWidth="1.5" />
        {data.map((d, i) =>
          i % 4 === 0 ? (
            <text key={"l" + i} x={xAt(i)} y={h - 6} textAnchor="middle" fontSize="8" fill="var(--muted)">
              {d.t}
            </text>
          ) : null,
        )}
      </svg>
    </div>
  );
}

export function InspectorResults({
  sim,
  history,
  graph,
  components,
  onRunNow,
  onCompare,
  onRestoreGraph,
  onReportIssue,
  renderTile,
}: {
  sim: SimResult | null;
  history: SimResult[];
  graph: EdGraph;
  components: any[];
  onRunNow: () => void;
  onCompare: () => void;
  onRestoreGraph: (g: EdGraph) => void;
  onReportIssue: (reason: string) => void;
  renderTile: (k: number) => any;
}) {
  const [sub, setSub] = useState<0 | 1 | 2>(0);
  const [breakPt, setBreakPt] = useState<number | null>(null);
  const [issueMsg, setIssueMsg] = useState("");

  if (!sim) {
    return (
      <div className="edPanelStack">
        <div className="edEmptyBox">
          Chưa có kết quả mô phỏng cho phiên bản này.
        </div>
        <button type="button" className="edPrimaryBtn" onClick={onRunNow}>
          <Play size={14} fill="currentColor" /> Chạy mô phỏng
        </button>
      </div>
    );
  }

  return (
    <div className="edPanelStack">
      <div className="row flex-wrap" style={{ gap: 6 }}>
        <span className="edPillAmber">Kết quả ước tính</span>
        <small className="muted">v{sim.version} · {sim.rate} req/s · seed {sim.seed}</small>
      </div>

      <div className="edSubTabs" role="tablist">
        {["Tổng quan", "Từng khối", "Lịch sử"].map((label, idx) => (
          <button
            key={label}
            type="button"
            role="tab"
            aria-selected={sub === idx}
            className={sub === idx ? "active" : ""}
            onClick={() => setSub(idx as 0 | 1 | 2)}
          >
            {label}
          </button>
        ))}
      </div>

      {sub === 0 && (
        <div className="edPanelStack">
          <div className={"edBanner " + (sim.passed ? "ok" : "err")}>
            {sim.passed ? <CircleCheck size={16} /> : <CircleX size={16} />}
            <span>
              {sim.passed
                ? `Đạt chỉ tiêu: p95 ≤ ${sim.targetP95} ms và hoàn tất ≥ ${sim.targetComp}%`
                : `Chưa đạt chỉ tiêu: p95 ≤ ${sim.targetP95} ms và hoàn tất ≥ ${sim.targetComp}%`}
            </span>
          </div>

          <div className="edKpiGrid">
            <div className="edKpi">
              <div className="row justify-between">
                <small>p95 phản hồi</small>
                {sim.p95 <= sim.targetP95 ? <CircleCheck size={13} className="green" /> : <CircleX size={13} className="red" />}
              </div>
              <strong className={sim.p95 <= sim.targetP95 ? "" : "red"}>{fmtLat(sim.p95)}</strong>
              <small className="muted">95% request nhanh hơn</small>
            </div>
            <div className="edKpi">
              <div className="row justify-between">
                <small>Hoàn tất</small>
                {sim.completion >= sim.targetComp ? <CircleCheck size={13} className="green" /> : <CircleX size={13} className="red" />}
              </div>
              <strong className={sim.completion >= sim.targetComp ? "" : "red"}>{sim.completion}%</strong>
              <small className="muted">{sim.doneReq.toLocaleString("vi-VN")}/{sim.totalReq.toLocaleString("vi-VN")} req</small>
            </div>
            <div className="edKpi">
              <small>Thông lượng</small>
              <strong>{String(sim.tput).replace(".", ",")}/s</strong>
              <small className="muted">request xong mỗi giây</small>
            </div>
            <div className="edKpi">
              <small>Trung bình</small>
              <strong>{fmtLat(sim.avg)}</strong>
              <small className="muted">±{sim.ci} ms (CI 95%)</small>
            </div>
          </div>

          <div className={"edBanner " + (sim.rejected > 0 ? "err" : "ok")}>
            {sim.rejected} bị từ chối (đầy hàng đợi) · {sim.timedOut} quá 3.00 s · {sim.inFlight} còn đang dở
          </div>

          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="edPrimaryBtn" style={{ flex: 1 }} onClick={onRunNow}>
              <Play size={14} fill="currentColor" /> Chạy lại
            </button>
            <button type="button" onClick={onCompare}>
              <GitCompareArrows size={14} /> So sánh
            </button>
          </div>

          <div className="edBreakCard">
            <div className="row">
              <Gauge size={15} className="edAccent" />
              <strong>Điểm gãy của thiết kế</strong>
            </div>
            <p className="muted">Tự tăng lưu lượng cho tới khi trượt chỉ tiêu, để biết hệ thống chịu được tối đa bao nhiêu.</p>
            <button
              type="button"
              onClick={() => setBreakPt(findBreakingPoint(graph, components, sim.targetP95, sim.targetComp))}
            >
              <Gauge size={14} /> Tìm điểm gãy
            </button>
            {breakPt !== null && (
              <p className={breakPt > 0 ? "green" : "red"} style={{ fontWeight: 600 }}>
                {breakPt > 0 ? `Chịu tối đa khoảng ${breakPt} req/s (đạt SLA).` : "Đã quá tải ngay ở 20 req/s."}
              </p>
            )}
          </div>

          <HistogramChart data={sim.histogram} />
          <P95LineChart data={sim.p95Series} />
          <FlowAreaChart data={sim.flowSeries} />
        </div>
      )}

      {sub === 1 && (
        <div className="edPanelStack">
          {sim.nodeStats.map((ns) => (
            <div className="edNodeStatCard" key={ns.id}>
              <div className="row justify-between" style={{ gap: 8 }}>
                <div className="row" style={{ gap: 8, minWidth: 0 }}>
                  {renderTile(ns.k)}
                  <strong className="truncate">{ns.name}</strong>
                </div>
                <div className="row" style={{ gap: 6, flexShrink: 0 }}>
                  {ns.bottleneck && <span className="edPillRed">Nút nghẽn</span>}
                  <strong>{ns.util}%</strong>
                </div>
              </div>
              <div className="edBarTrack">
                <i
                  style={{
                    width: `${Math.min(100, ns.util)}%`,
                    background: ns.bottleneck ? "#bf3845" : ns.util >= 70 ? "#db8808" : "#067550",
                  }}
                />
              </div>
              <small className="muted">
                Chờ TB {ns.avgWait} ms · Hàng đợi TB {ns.avgQueue} (max {ns.maxQueue})
              </small>
              {ns.rejected > 0 && <small className="red">Từ chối {ns.rejected}</small>}
            </div>
          ))}
        </div>
      )}

      {sub === 2 && (
        <div className="edPanelStack">
          {history.map((h) => (
            <div className="edHistCard" key={h.id}>
              <div className="row" style={{ gap: 8 }}>
                <History size={14} className="muted" />
                <div>
                  <strong>Phiên bản {h.version} · p95 {fmtLat(h.p95)}</strong>
                  <small className="muted" style={{ display: "block" }}>
                    {new Date(h.at).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" })} · {h.rate} req/s · hoàn tất {h.completion}%
                  </small>
                </div>
              </div>
              <div className="row" style={{ gap: 6, marginTop: 6 }}>
                <button type="button" onClick={() => onRestoreGraph(h.graph)}>
                  <RotateCcw size={13} /> Khôi phục sơ đồ
                </button>
                <button type="button" onClick={onRunNow}>
                  <Play size={13} /> Chạy lại
                </button>
              </div>
            </div>
          ))}
          <div className="row" style={{ gap: 6 }}>
            <button
              type="button"
              onClick={() =>
                downloadBlob(
                  `sim-${sim.id}.csv`,
                  "Block,Util%,AvgWaitMs,AvgQueue,MaxQueue,Rejected\n" +
                    sim.nodeStats.map((n) => `${n.name},${n.util},${n.avgWait},${n.avgQueue},${n.maxQueue},${n.rejected}`).join("\n"),
                  "text/csv",
                )
              }
            >
              <Download size={13} /> CSV
            </button>
            <button
              type="button"
              onClick={() => downloadBlob(`sim-${sim.id}.json`, JSON.stringify(sim, null, 2), "application/json")}
            >
              <Download size={13} /> JSON tái lập
            </button>
          </div>
          <label className="row" style={{ gap: 6 }}>
            <Flag size={13} className="muted" />
            <select
              value={issueMsg}
              onChange={(e) => {
                if (e.target.value) {
                  onReportIssue(e.target.value);
                  setIssueMsg("");
                }
              }}
            >
              <option value="">Báo sự cố cho lần chạy này…</option>
              <option value="Kết quả bất thường">Kết quả bất thường</option>
              <option value="Thời gian phản hồi quá cao">Thời gian phản hồi quá cao</option>
              <option value="Không khớp ước tính lý thuyết">Không khớp ước tính lý thuyết</option>
            </select>
          </label>
          <small className="muted">
            Mã đầu vào {sim.id.slice(-8).toLowerCase()} · mô hình des-web-1.0 · {history.length} lần lặp
          </small>
        </div>
      )}
    </div>
  );
}

export function InspectorReport({
  title,
  sheetName,
  sim,
  rate,
  blocks,
  onChange,
  onNotify,
  graph,
  components,
}: {
  title: string;
  sheetName: string;
  sim: SimResult | null;
  rate: number;
  blocks: ReportBlock[];
  onChange: (next: ReportBlock[]) => void;
  onNotify: (msg: string) => void;
  graph: EdGraph;
  components: any[];
}) {
  const uid = () => "b-" + Math.random().toString(36).slice(2, 8);
  const add = (type: ReportBlock["type"], text?: string) => {
    const defText: Record<ReportBlock["type"], string> = {
      heading: "Mục mới",
      paragraph: "Nhập phân tích của nhóm...",
      diagram: `Sơ đồ: ${sheetName}`,
      metrics: "",
      bottleneck: sim?.nodeStats[0]
        ? `Nút nghẽn là “${sim.nodeStats[0].name}” với mức bận ${sim.nodeStats[0].util}%, hàng đợi lớn nhất ${sim.nodeStats[0].maxQueue} request, thời gian chờ trung bình ${sim.nodeStats[0].avgWait} ms.`
        : "Chưa có dữ liệu nút nghẽn.",
      compare: "",
    };
    onChange([...blocks, { id: uid(), type, text: text ?? defText[type] }]);
  };
  const updateBlock = (id: string, text: string) => onChange(blocks.map((b) => (b.id === id ? { ...b, text } : b)));
  const removeBlock = (id: string) => onChange(blocks.filter((b) => b.id !== id));

  const worst = sim?.nodeStats[0];

  return (
    <div className="edPanelStack">
      <div className="row flex-wrap" style={{ gap: 6 }}>
        <button
          type="button"
          className="edPrimaryBtn"
          onClick={() => {
            onChange(generateAutoReport(title, sheetName, sim, rate));
            onNotify("Đã tạo báo cáo tự động");
          }}
        >
          <Sparkles size={14} /> Tạo báo cáo tự động
        </button>
        <button
          type="button"
          onClick={() =>
            downloadBlob(
              "bao-cao.md",
              blocksToMarkdown(blocks, sheetName, sim),
              "text/markdown;charset=utf-8",
            )
          }
        >
          <FileDown size={14} /> .md
        </button>
        <button type="button" onClick={() => window.print()}>
          <Printer size={14} /> In / PDF
        </button>
      </div>

      <div className="edBlockInsertGrid">
        <button type="button" onClick={() => add("heading")}><Heading size={14} /> Tiêu đề</button>
        <button type="button" onClick={() => add("paragraph")}><Type size={14} /> Đoạn văn</button>
        <button type="button" onClick={() => add("diagram")}><ImageIcon size={14} /> Sơ đồ</button>
        <button type="button" onClick={() => add("metrics")}><BarChart2 size={14} /> Số liệu</button>
        <button type="button" onClick={() => add("bottleneck")}><Search size={14} /> Nút nghẽn</button>
        <button type="button" onClick={() => add("compare")}><GitCompareArrows size={14} /> So sánh</button>
      </div>

      <div className="edReportCanvas">
        {!blocks.length && <p className="muted">Nhấn “Tạo báo cáo tự động” hoặc chọn khối bên trên để bắt đầu.</p>}
        {blocks.map((b) => (
          <div className="edReportBlock" key={b.id}>
            <button
              type="button"
              className="edReportDel"
              aria-label="Xóa mục"
              onClick={() => removeBlock(b.id)}
            >
              <Trash2 size={12} />
            </button>
            {b.type === "heading" && (
              <input
                className="edReportH"
                value={b.text || ""}
                onChange={(e) => updateBlock(b.id, e.target.value)}
              />
            )}
            {b.type === "paragraph" && (
              <textarea
                rows={3}
                className="edReportP"
                value={b.text || ""}
                onChange={(e) => updateBlock(b.id, e.target.value)}
              />
            )}
            {b.type === "diagram" && (
              <div className="edReportMiniDiag">
                <div className="edMiniNodes">
                  {graph.nodes.slice(0, 4).map((n, i) => (
                    <span className="edMiniNode" key={n.id}>
                      <strong>{n.name}</strong>
                      <small>{components[n.k]?.category === "Máy khách" ? "Điểm bắt đầu" : `${n.rep || 1} replica`}</small>
                      {i < Math.min(3, graph.nodes.length - 1) && <em className="edMiniArrow">→</em>}
                    </span>
                  ))}
                </div>
                <small className="muted">{b.text || `Sơ đồ: ${sheetName}`}</small>
              </div>
            )}
            {b.type === "metrics" && (
              <div className="edReportMetrics">
                <div><small>p95</small><strong>{sim ? fmtLat(sim.p95) : "—"}</strong></div>
                <div><small>Hoàn tất</small><strong>{sim ? sim.completion + "%" : "—"}</strong></div>
                <div><small>Thông lượng</small><strong>{sim ? Math.round(sim.tput) + "/s" : "—"}</strong></div>
              </div>
            )}
            {b.type === "bottleneck" && (
              <p className="edReportP">
                {b.text ||
                  (worst
                    ? `Nút nghẽn là “${worst.name}” (${worst.util}%).`
                    : "Chưa phát hiện nút nghẽn.")}
              </p>
            )}
            {b.type === "compare" && (
              <table className="edReportTbl">
                <thead>
                  <tr><th>Phương án</th><th>p95</th><th>Hoàn tất</th><th>Điểm TN</th></tr>
                </thead>
                <tbody>
                  <tr>
                    <td>{sheetName}</td>
                    <td>{sim ? fmtLat(sim.p95) : "—"}</td>
                    <td>{sim ? sim.completion + "%" : "—"}</td>
                    <td>{sim ? sim.resourcePts : "—"}</td>
                  </tr>
                </tbody>
              </table>
            )}
          </div>
        ))}
      </div>

      <div className="edPanelStack">
        <strong style={{ fontSize: 12.5 }}>Câu gợi ý — bấm để chèn, rồi sửa theo ý nhóm</strong>
        {quickSentences.map((s) => (
          <button
            key={s}
            type="button"
            className="edQuickSentence"
            onClick={() => add("paragraph", s)}
          >
            + {s}
          </button>
        ))}
      </div>
    </div>
  );
}
