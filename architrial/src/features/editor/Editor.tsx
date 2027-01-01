import { useState, useEffect, useRef, useLayoutEffect } from "react";
import {
  Monitor,
  Smartphone,
  Server,
  Waypoints,
  Network,
  Database,
  Zap,
  HardDrive,
  Layers,
  Cloud,
  ChevronDown,
  ChevronRight,
  Undo2,
  Redo2,
  LayoutGrid,
  Minus,
  Plus,
  Maximize,
  Trash2,
  Play,
  Save,
  Send,
  Copy,
  FolderClosed,
  FolderOpen,
  FileText,
  GitBranch,
  Activity,
  Link2,
  SlidersHorizontal,
  ClipboardCheck,
  FlaskConical,
  FileSpreadsheet,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Sparkles,
  AlertCircle,
} from "lucide-react";
import { Field, IconBtn, Modal, Badge } from "@/components/ui";
import {
  type EdGraph,
  type EdSheet,
  type SimResult,
  type ReportBlock,
  RESOURCE_BUDGET,
  resourcePoints,
  estimateFlow,
  diagnoseArchitecture,
  runDetailedSim,
  sheetTemplates,
  parseReportBlocks,
} from "./editorData";
import { InspectorCheck, InspectorResults, InspectorReport, NewSheetModal } from "./EditorPanels";
import "./editor.css";

const builtins = [
  ["Web Client", Monitor, "Trình duyệt web", "#2876de"],
  ["Mobile Client", Smartphone, "Ứng dụng di động", "#2876de"],
  ["Application Server", Server, "Xử lý nghiệp vụ", "#5453ed"],
  ["API Gateway", Waypoints, "Điều phối API", "#7952df"],
  ["Load Balancer", Network, "Cân bằng tải", "#8b45d9"],
  ["Database", Database, "Cơ sở dữ liệu", "#009879"],
  ["Cache", Zap, "Bộ nhớ đệm", "#da8700"],
  ["Storage", HardDrive, "Lưu trữ tệp", "#0b999d"],
  ["Message Queue", Layers, "Hàng đợi tin nhắn", "#e36b32"],
  ["External Service", Cloud, "Dịch vụ bên ngoài", "#607086"],
] as const;

const types = builtins.map((c) => c[0]);

function Tile({ k, catalog }: { k: number; catalog: any[] }) {
  const entry = catalog[k] || catalog[0] || builtins[0];
  const [, I, , color] = entry;
  return (
    <span
      className="tile"
      style={{ color, background: `color-mix(in srgb, ${color} 12%, var(--surface))` }}
    >
      <I />
    </span>
  );
}

const node = (k: number, id: number, x: number, y: number) => ({
  id,
  k,
  x,
  y,
  name: types[k] as string,
  cap: [1000, 500, 200, 500, 500, 100, 300, 100, 200, 100][k],
  time: [0, 0, 25, 5, 2, 15, 3, 10, 4, 7][k],
  rep: k === 2 ? 2 : 1,
  queue: 500,
  delay: 2,
  cpu: 2,
  ram: 4,
  dist: "Cố định",
});

const link = (a: number, b: number, w = 100) => ({ a, b, w, policy: "Theo trọng số" });

export const initial: EdGraph = {
  nodes: [
    node(0, 0, -250, 0),
    node(2, 1, 0, 0),
    node(5, 2, 250, 0),
  ],
  edges: [link(0, 1), link(1, 2)],
};

export default function Editor({
  go,
  notify,
  save,
  saved = true,
  draftKey,
  title,
  rename,
  version,
  initialGraph,
  onRun,
  issues,
  scenario,
  cls,
  components,
  config,
  can,
  groupLabel = "Nhóm A01",
  projects = [],
  activeProject,
  versions = [],
  simRuns = [],
  allSnapshots = [],
  onOpenProject,
  onSaveReport,
  onSaveSheets,
  onReportIssue,
  resourceBudget = RESOURCE_BUDGET,
  targetP95 = 320,
  targetComp = 99,
  rateFixed = false,
  renderSubmit,
  renderCompare,
}: {
  go: any;
  notify: (msg: string) => void;
  save: (ok: boolean, graph?: any, nextSheets?: EdSheet[]) => void;
  saved?: boolean;
  draftKey: string;
  title: string;
  rename: (t: string) => void;
  version: number;
  initialGraph?: any;
  onRun?: (graph: any, result?: SimResult) => void;
  issues?: (graph: any) => string[];
  scenario: any;
  cls: string;
  components: any[];
  config: any;
  can: any;
  groupLabel?: string;
  projects?: any[];
  activeProject?: string;
  versions?: string[];
  simRuns?: any[];
  allSnapshots?: any[];
  onOpenProject?: (p: any, current?: { graph: EdGraph; sheets: EdSheet[]; dirty: boolean }) => void;
  onSaveReport?: (projectId: any, text: string) => void;
  onSaveSheets?: (projectId: any, sheets: EdSheet[]) => void;
  onReportIssue?: (reason: string, sim: SimResult | null) => void;
  resourceBudget?: number;
  targetP95?: number;
  targetComp?: number;
  rateFixed?: boolean;
  renderSubmit?: (close: () => void) => any;
  renderCompare?: (close: () => void) => any;
}) {
  const catalog = components.map((c) => [
    c.name,
    builtins[types.indexOf(c.icon)]?.[1] || Server,
    c.description,
    c.color,
  ]);
  const available = (k: number) => components[k]?.enabled && !components[k].archived;
  const isClient = (k: number) => components[k]?.category === "Máy khách";

  const activeProjObj = projects.find((p) => p.id === activeProject);
  const initialSheetList: EdSheet[] =
    activeProjObj?.sheets?.length
      ? activeProjObj.sheets
      : [{ id: "s-1", name: activeProjObj?.sheetName || ("A · " + (title || "Thiết kế chính")), graph: initialGraph || initial }];

  const [sheets, setSheets] = useState<EdSheet[]>(initialSheetList);
  const [activeSheetId, setActiveSheetId] = useState<string>(
    activeProjObj?.activeSheetId && initialSheetList.some((s) => s.id === activeProjObj.activeSheetId)
      ? activeProjObj.activeSheetId
      : initialSheetList[0].id,
  );
  const activeSheet = sheets.find((s) => s.id === activeSheetId) || sheets[0];
  const graph = activeSheet.graph;

  const [past, P] = useState<EdGraph[]>([]);
  const [future, F] = useState<EdGraph[]>([]);
  const [sel, S] = useState<number | string | null>(null);
  const [tool, T] = useState<0 | 2>(0); // 0 select, 2 connect
  const [zoom, Z] = useState(1);
  const [pan, A] = useState({ x: 0, y: 0 });
  const [size, B] = useState([800, 620]);
  const [testRate, setTestRate] = useState<number>(Number(scenario) || 130);
  const [showMinimap, setShowMinimap] = useState(false);
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [focusMode, setFocusMode] = useState(false);
  const [collapsedProjects, setCollapsedProjects] = useState<Record<string, boolean>>({});
  const [rightTab, setRightTab] = useState<"props" | "check" | "result" | "report">("props");
  const [simHistory, setSimHistory] = useState<SimResult[]>(() =>
    (simRuns || []).filter(
      (r) =>
        Array.isArray(r?.nodeStats) &&
        r.nodeStats.length > 0 &&
        (r.projectId ? r.projectId === activeProject : !activeProjObj?.task || !r.task || r.task === activeProjObj.task),
    ) as SimResult[],
  );
  const [reportBlocks, setReportBlocks] = useState<ReportBlock[]>(() =>
    parseReportBlocks(activeProjObj?.report),
  );
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    diagrams: true,
    report: true,
    runs: false,
    subs: false,
  });
  const [sheetModal, setSheetModal] = useState(false);
  const [overlayModal, setOverlayModal] = useState<"" | "submit" | "compare">("");
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number; wx: number; wy: number; sub: boolean } | null>(null);
  const [frame, reframe] = useState(graph.nodes);

  const area = useRef<HTMLDivElement>(null);
  const drag = useRef<any>(null);

  useLayoutEffect(() => {
    const el = area.current;
    if (!el) return;
    const obs = new ResizeObserver(() => {
      if (el.clientWidth) B([el.clientWidth, el.clientHeight]);
    });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const { nodes, edges } = graph;
  const n = typeof sel === "number" ? nodes.find((v) => v.id === sel) : undefined;
  const e = typeof sel === "string" ? edges[Number(sel.slice(1))] : undefined;
  const get = (id: number) => nodes.find((v) => v.id === id);
  const out = (id: number) => edges.filter((l) => l.a === id);

  function bounds(items: typeof nodes) {
    if (!items.length) return { minX: -200, maxX: 200, minY: -80, maxY: 80 };
    const xs = items.map((v) => v.x),
      ys = items.map((v) => v.y);
    return {
      minX: Math.min(...xs),
      maxX: Math.max(...xs),
      minY: Math.min(...ys),
      maxY: Math.max(...ys),
    };
  }
  const { minX, maxX, minY, maxY } = bounds(nodes);
  const view = bounds(frame.length ? frame : nodes);
  const scale = Math.min(
    1.05,
    Math.max(0.45, (size[0] - 120) / Math.max(300, view.maxX - view.minX + 260)),
    Math.max(0.45, (size[1] - 160) / Math.max(220, view.maxY - view.minY + 140)),
  );
  const z = zoom * scale;
  const ox = size[0] / 2 + pan.x - ((view.minX + view.maxX) * z) / 2;
  const oy = size[1] / 2 + pan.y - ((view.minY + view.maxY) * z) / 2 - 12;

  function setGraph(g: EdGraph, recordHistory = true) {
    if (recordHistory) {
      P((prev) => [...prev.slice(-59), graph]);
      F([]);
    }
    setSheets((prev) => prev.map((s) => (s.id === activeSheet.id ? { ...s, graph: g } : s)));
    save(false);
  }

  function editNodeOrEdge(patch: any) {
    if (n) {
      setGraph({
        nodes: nodes.map((v) => (v.id === n.id ? { ...v, ...patch } : v)),
        edges,
      });
    } else if (e) {
      setGraph({
        nodes,
        edges: edges.map((l) => (l === e ? { ...l, ...patch } : l)),
      });
    }
  }

  function adjustRep(nodeId: number, delta: number) {
    const target = nodes.find((v) => v.id === nodeId);
    if (!target) return;
    const nextRep = Math.max(1, Math.min(16, (target.rep || 1) + delta));
    if (nextRep === (target.rep || 1)) return;
    setGraph({
      nodes: nodes.map((v) => (v.id === nodeId ? { ...v, rep: nextRep } : v)),
      edges,
    });
  }

  function duplicateNode(nodeId: number) {
    const target = nodes.find((v) => v.id === nodeId);
    if (!target) return;
    const newId = 1 + Math.max(-1, ...nodes.map((v) => v.id));
    const copy = { ...target, id: newId, x: target.x + 48, y: target.y + 115, name: target.name + " (bản sao)" };
    setGraph({ nodes: [...nodes, copy], edges });
    S(newId);
    notify("Đã nhân bản " + target.name);
  }

  function deleteSelected(idOverride?: number | string) {
    const targetSel = idOverride !== undefined ? idOverride : sel;
    if (typeof targetSel === "number") {
      setGraph({
        nodes: nodes.filter((v) => v.id !== targetSel),
        edges: edges.filter((l) => l.a !== targetSel && l.b !== targetSel),
      });
      S(null);
    } else if (typeof targetSel === "string") {
      const idx = Number(targetSel.slice(1));
      setGraph({
        nodes,
        edges: edges.filter((_, i) => i !== idx),
      });
      S(null);
    }
  }

  function addComponent(k: number, x?: number, y?: number) {
    if (!available(k)) return;
    const id = 1 + Math.max(-1, ...nodes.map((v) => v.id));
    const c = components[k];
    const nx = x ?? (nodes.length ? maxX + 240 : 0);
    const ny = y ?? (nodes.length ? (minY + maxY) / 2 : 0);
    const newNode = {
      ...node(k, id, nx, ny),
      name: c.name,
      cap: c.cap,
      time: c.time,
      queue: c.queue,
      delay: c.delay,
      cpu: c.cpu,
      ram: c.ram,
      rep: 1,
    };
    const nextNodes = [...nodes, newNode];
    setGraph({ nodes: nextNodes, edges });
    if (x === undefined) reframe(nextNodes);
    T(0);
    S(id);
    setRightOpen(true);
    setRightTab("props");
    setCtxMenu(null);
  }

  function fit() {
    reframe(nodes);
    Z(1);
    A({ x: 0, y: 0 });
  }

  function layout() {
    const levels = new Map<number, number>();
    function visit(id: number, d: number) {
      if (levels.has(id) && (levels.get(id) || 0) >= d) return;
      levels.set(id, d);
      out(id).forEach((l) => visit(l.b, d + 1));
    }
    nodes.filter((v) => isClient(v.k)).forEach((v) => visit(v.id, 0));
    nodes.forEach((v) => {
      if (!levels.has(v.id)) visit(v.id, 0);
    });
    const maxCol = Math.max(0, ...Array.from(levels.values()));
    const arranged = nodes.map((v) => {
      const d = levels.get(v.id) || 0;
      const col = nodes.filter((u) => (levels.get(u.id) || 0) === d);
      return {
        ...v,
        x: (d - maxCol / 2) * 280,
        y: (col.indexOf(v) - (col.length - 1) / 2) * 144,
      };
    });
    setGraph({ edges, nodes: arranged });
    reframe(arranged);
    Z(1);
    A({ x: 0, y: 0 });
    setCtxMenu(null);
  }

  function historyStep(redo = false) {
    const next = redo ? future[0] : past.at(-1);
    if (!next) return;
    setSheets((prev) => prev.map((s) => (s.id === activeSheet.id ? { ...s, graph: next } : s)));
    P(redo ? [...past, graph] : past.slice(0, -1));
    F(redo ? future.slice(1) : [graph, ...future]);
    save(false);
  }

  const draft = "architrial.draft." + draftKey;
  const persist = () => {
    save(true, graph, sheets);
    try { localStorage.removeItem(draft); } catch {}
    notify("Đã lưu thiết kế");
  };

  useEffect(() => {
    function keys(ev: KeyboardEvent) {
      if (!area.current?.offsetWidth || document.querySelector("dialog[open]")) return;
      const key = ev.key.toLowerCase();
      const mod = ev.ctrlKey || ev.metaKey;
      if (mod && key === "s") {
        ev.preventDefault();
        persist();
        return;
      }
      if ((ev.target as HTMLElement)?.closest("input,textarea,select")) return;
      if (mod && key === "z") {
        ev.preventDefault();
        historyStep(ev.shiftKey);
        return;
      }
      if (mod || ev.altKey) return;
      if (key === "escape") {
        T(0);
        setCtxMenu(null);
        setFocusMode(false);
      }
      if (key === "f") setFocusMode((v) => !v);
      if (key === "c") T((prev) => (prev === 2 ? 0 : 2));
      if (key === "l") layout();
      if (key === "0") fit();
      if (key === "delete" || key === "backspace") {
        if (sel !== null) deleteSelected();
      }
      if (key === "+" || key === "=") Z((v) => Math.min(2.5, +(v + 0.1).toFixed(2)));
      if (key === "-") Z((v) => Math.max(0.4, +(v - 0.1).toFixed(2)));
    }
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  });

  // Flow estimation & validation
  const flowMap = estimateFlow(graph, testRate, components);
  const resPts = resourcePoints(graph);
  const invalid = new Set<number>();
  const errors: string[] = [];
  const warnings: string[] = [];
  function cycle(id: number, path: number[]): boolean {
    return path.includes(id) || out(id).some((l) => cycle(l.b, [...path, id]));
  }
  if (!nodes.some((v) => isClient(v.k)) || !nodes.some((v) => components[v.k]?.icon === "Database")) {
    errors.push("Cần ít nhất một khối máy khách và một Database.");
  }
  if (nodes.some((v) => cycle(v.id, []))) errors.push("Không hỗ trợ kết nối vòng.");
  nodes.forEach((v) => {
    const before = errors.length;
    if (!isClient(v.k) && !edges.some((l) => l.b === v.id)) errors.push(v.name + ": thiếu kết nối vào");
    if (["Máy khách", "Ứng dụng"].includes(components[v.k]?.category) && !out(v.id).length)
      errors.push(v.name + ": chưa nối ra khối tiếp theo");
    if (errors.length !== before) invalid.add(v.id);
    const outList = out(v.id);
    if (outList.length && outList.reduce((s, l) => s + (l.w ?? 100), 0) !== 100) {
      warnings.push(v.name + ": tổng trọng số khác 100%");
    }
  });
  const taskIssues = issues?.(graph) || [];
  const prescriptions = diagnoseArchitecture(graph, testRate, components);
  const checkBadge = errors.length + taskIssues.length + prescriptions.length;

  const latestSim = simHistory[0] || null;

  function executeSimulation() {
    if (!config.engine || !can("simulation")) {
      notify("Máy mô phỏng đang tạm dừng.");
      return;
    }
    if (errors.length) {
      setRightOpen(true);
      setRightTab("check");
      notify("Hãy sửa lỗi sơ đồ trước khi chạy mô phỏng.");
      return;
    }
    const runRate = rateFixed ? Number(scenario) || testRate : testRate;
    const result = runDetailedSim(graph, runRate, components, {
      duration: config.duration || 60,
      targetP95,
      targetComp,
      version: Math.max(1, version),
      sheetName: activeSheet.name,
    });
    setSimHistory((prev) => [result, ...prev]);
    onRun?.(graph, result);
    setRightOpen(true);
    setRightTab("result");
    notify(result.passed ? "Mô phỏng hoàn tất · Đạt chỉ tiêu!" : "Mô phỏng hoàn tất · Chưa đạt chỉ tiêu.");
  }

  function createSheetFromTemplate(tplId: string, customName?: string) {
    const tpl = sheetTemplates.find((t) => t.id === tplId) || sheetTemplates[0];
    const nextIdx = sheets.length + 1;
    const letter = String.fromCharCode(64 + Math.min(26, nextIdx));
    const newSheet: EdSheet = {
      id: "s-" + Date.now().toString(36),
      name: customName?.trim() || `${letter} · ${tpl.title.replace(/\s*\(.*\)/, "")}`,
      graph: tpl.build(components),
    };
    const nextList = [...sheets, newSheet];
    setSheets(nextList);
    if (activeProject) onSaveSheets?.(activeProject, nextList);
    setActiveSheetId(newSheet.id);
    S(null);
    P([]);
    F([]);
    reframe(newSheet.graph.nodes);
    Z(1);
    A({ x: 0, y: 0 });
    setSheetModal(false);
    notify("Đã tạo sheet: " + newSheet.name);
  }

  function duplicateActiveSheet() {
    const letter = String.fromCharCode(64 + Math.min(26, sheets.length + 1));
    const copy: EdSheet = {
      id: "s-" + Date.now().toString(36),
      name: `${letter} · ${activeSheet.name.replace(/^[A-Z]\s*·\s*/, "")} (bản sao)`,
      graph: structuredClone(activeSheet.graph),
    };
    const nextList = [...sheets, copy];
    setSheets(nextList);
    if (activeProject) onSaveSheets?.(activeProject, nextList);
    setActiveSheetId(copy.id);
    notify("Đã nhân bản sheet");
  }

  function deleteActiveSheet() {
    if (sheets.length <= 1) return;
    const left = sheets.filter((s) => s.id !== activeSheet.id);
    setSheets(left);
    if (activeProject) onSaveSheets?.(activeProject, left);
    setActiveSheetId(left[0].id);
    S(null);
    notify("Đã xóa sheet");
  }

  const updateReport = (next: ReportBlock[]) => {
    setReportBlocks(next);
    if (activeProject) onSaveReport?.(activeProject, JSON.stringify(next));
  };

  const nodeEst = n ? flowMap.get(n.id) : undefined;
  const selPos = n ? { left: ox + n.x * z, top: oy + n.y * z - (isClient(n.k) ? 46 : 62) * z } : null;

  return (
    <div className={`edShell ${!leftOpen ? "leftClosed" : ""} ${!rightOpen ? "rightClosed" : ""} ${focusMode ? "focusMode" : ""}`}>
      {/* Top Action Bar */}
      <div className="edTopBar">
        <div className="row" style={{ gap: 8, minWidth: 0 }}>
          <IconBtn
            icon={leftOpen ? PanelLeftClose : PanelLeftOpen}
            label={leftOpen ? "Thu gọn thư mục bài tập" : "Mở thư mục bài tập"}
            onClick={() => setLeftOpen(!leftOpen)}
          />
          <button type="button" className="flat" onClick={() => go("class")} title="Lớp học">
            <FolderClosed size={16} />
          </button>
          <div style={{ minWidth: 0 }}>
            <strong className="edTitle truncate">{title}</strong>
            <div className="row" style={{ gap: 8 }}>
              <small className="muted truncate">{groupLabel} · {cls}</small>
              <Badge tone="brand">v{version}</Badge>
            </div>
          </div>
        </div>
        <div className="grow" />
        <div className="row" style={{ gap: 8 }}>
          <IconBtn icon={Save} label="Lưu (Ctrl/⌘ S)" onClick={persist} />
          <button type="button" className="edRunBtn" onClick={executeSimulation}>
            <Play size={14} fill="currentColor" /> Chạy mô phỏng
          </button>
          <button
            type="button"
            onClick={() => {
              if (!saved) {
                save(true, graph, sheets);
                try { localStorage.removeItem(draft); } catch {}
                notify("Đã tự động lưu phiên bản trước khi nộp bài");
              }
              if (renderSubmit) setOverlayModal("submit");
              else go("submit");
            }}
          >
            <Send size={14} /> Nộp bài
          </button>
          <IconBtn
            icon={rightOpen ? PanelRightClose : PanelRightOpen}
            label={rightOpen ? "Ẩn bảng phải" : "Mở bảng phải"}
            onClick={() => setRightOpen(!rightOpen)}
          />
        </div>
      </div>

      {/* Left Folder Tree Sidebar */}
      {leftOpen && !focusMode && (
      <aside className="edLeftTree" aria-label="Thư mục bài tập">
        <div className="edTree">
          {projects.map((p) => {
            const isAct = p.id === activeProject;
            const isExpanded = isAct && !collapsedProjects[p.id];
            const pRuns = simRuns.filter((r) => !p.task || r.task === p.task).length + (isAct ? simHistory.length : 0);
            const pSubs = allSnapshots.filter((s) => !p.task || s.task === p.task);
            const pDiagrams = isAct
              ? sheets.map((s) => s.name)
              : p.design?.versions || [p.name + " v1"];
            const toggle = (key: string) =>
              setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
            return (
              <div className="edFolder" key={p.id}>
                <button
                  type="button"
                  className={"edFolderHead " + (isAct ? "active" : "")}
                  onClick={() => {
                    if (isAct) {
                      setCollapsedProjects((prev) => ({ ...prev, [p.id]: !prev[p.id] }));
                    } else {
                      setCollapsedProjects((prev) => ({ ...prev, [p.id]: false }));
                      if (!saved) notify("Đã lưu tự động dự án hiện tại trước khi chuyển");
                      onOpenProject?.(p, { graph, sheets, dirty: !saved });
                    }
                  }}
                  title={p.name}
                >
                  {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                  {isExpanded ? <FolderOpen size={15} className="edAccent" /> : <FolderClosed size={15} />}
                  <span className="truncate">{p.name}</span>
                </button>
                {isExpanded && (
                  <div className="edChildren">
                    <button type="button" className="edSubHead" onClick={() => toggle("diagrams")}>
                      {openSections.diagrams ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                      <FolderClosed size={14} />
                      <span>Sơ đồ</span>
                      <small>{pDiagrams.length}</small>
                    </button>
                    {openSections.diagrams && (
                      <div className="edLeafList">
                        {sheets.map((s) => (
                          <button
                            type="button"
                            key={s.id}
                            className={"edLeaf " + (s.id === activeSheet.id ? "selected" : "")}
                            onClick={() => setActiveSheetId(s.id)}
                          >
                            <GitBranch size={13} />
                            <span className="truncate">{s.name}</span>
                          </button>
                        ))}
                      </div>
                    )}

                    <button type="button" className="edSubHead" onClick={() => toggle("report")}>
                      {openSections.report ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                      <FolderClosed size={14} />
                      <span>Báo cáo</span>
                    </button>
                    {openSections.report && (
                      <div className="edLeafList">
                        <button
                          type="button"
                          className="edLeaf"
                          onClick={() => {
                            setRightOpen(true);
                            setRightTab("report");
                          }}
                        >
                          <FileText size={13} />
                          <span className="truncate">Báo cáo của nhóm</span>
                        </button>
                      </div>
                    )}

                    <button type="button" className="edSubHead" onClick={() => toggle("runs")}>
                      {openSections.runs ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                      <FolderClosed size={14} />
                      <span>Lần chạy</span>
                      <small>{pRuns}</small>
                    </button>
                    {openSections.runs && (
                      <div className="edLeafList">
                        {simHistory.length ? (
                          simHistory.slice(0, 5).map((r) => (
                            <button
                              type="button"
                              key={r.id}
                              className="edLeaf"
                              onClick={() => {
                                setRightOpen(true);
                                setRightTab("result");
                              }}
                            >
                              <Activity size={13} />
                              <span className="truncate">{r.id}</span>
                            </button>
                          ))
                        ) : (
                          <button
                            type="button"
                            className="edLeaf"
                            onClick={() => {
                              setRightOpen(true);
                              setRightTab("result");
                            }}
                          >
                            <Activity size={13} />
                            <span className="truncate">{pRuns ? "Xem lịch sử chạy" : "Chưa có lần chạy"}</span>
                          </button>
                        )}
                      </div>
                    )}

                    <button type="button" className="edSubHead" onClick={() => toggle("subs")}>
                      {openSections.subs ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                      <FolderClosed size={14} />
                      <span>Bài đã nộp</span>
                      <small>{pSubs.length}</small>
                    </button>
                    {openSections.subs && (
                      <div className="edLeafList">
                        {pSubs.length ? (
                          pSubs.map((s, idx) => (
                            <button type="button" key={(s.run || "") + idx} className="edLeaf" onClick={() => (renderSubmit ? setOverlayModal("submit") : go("submit"))}>
                              <Send size={13} />
                              <span className="truncate">{s.design || `Lần nộp ${idx + 1}`}</span>
                            </button>
                          ))
                        ) : (
                          <span className="edEmpty">Chưa có bài nộp</span>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </aside>
      )}

      {/* Center Canvas Column */}
      <div className="edCenterCol">
        <div
          ref={area}
          className="edCanvas"
          style={{ backgroundPosition: `${ox}px ${oy}px` }}
          onDragOver={(ev) => ev.preventDefault()}
          onDrop={(ev) => {
            ev.preventDefault();
            const r = area.current!.getBoundingClientRect();
            const k = Number(ev.dataTransfer.getData("text/plain"));
            if (!Number.isNaN(k) && catalog[k]) {
              addComponent(k, (ev.clientX - r.left - ox) / z, (ev.clientY - r.top - oy) / z);
            }
          }}
          onDoubleClick={(ev) => {
            if ((ev.target as Element).closest("button,.edCanvasDock,.edTopFloat,.edBottomFloat,.edNodeBar,.edCtxMenu")) return;
            const r = area.current!.getBoundingClientRect();
            const wx = (ev.clientX - r.left - ox) / z;
            const wy = (ev.clientY - r.top - oy) / z;
            setCtxMenu({ x: ev.clientX - r.left, y: ev.clientY - r.top, wx, wy, sub: true });
          }}
          onContextMenu={(ev) => {
            if ((ev.target as Element).closest(".edCtxMenu")) return;
            ev.preventDefault();
            const r = area.current!.getBoundingClientRect();
            setCtxMenu({
              x: Math.min(r.width - 210, Math.max(8, ev.clientX - r.left)),
              y: Math.min(r.height - 120, Math.max(8, ev.clientY - r.top)),
              wx: (ev.clientX - r.left - ox) / z,
              wy: (ev.clientY - r.top - oy) / z,
              sub: false,
            });
          }}
          onPointerDown={(ev) => {
            if ((ev.target as Element).closest("button,.edCanvasDock,.edTopFloat,.edBottomFloat,.edNodeBar,.edCtxMenu,path")) return;
            setCtxMenu(null);
            if (tool === 2) T(0);
            S(null);
            drag.current = { pan, x: ev.clientX, y: ev.clientY };
            ev.currentTarget.setPointerCapture(ev.pointerId);
          }}
          onPointerMove={(ev) => {
            const d = drag.current;
            if (!d) return;
            const dx = ev.clientX - d.x;
            const dy = ev.clientY - d.y;
            if (d.pan) A({ x: d.pan.x + dx, y: d.pan.y + dy });
            else if (Math.abs(dx) + Math.abs(dy) > 3) {
              if (!d.moved) {
                P((prev) => [...prev.slice(-59), graph]);
                F([]);
                save(false);
                d.moved = true;
              }
              setGraph(
                {
                  edges,
                  nodes: nodes.map((v) =>
                    v.id === d.v.id ? { ...v, x: d.v.x + dx / z, y: d.v.y + dy / z } : v,
                  ),
                },
                false,
              );
            }
          }}
          onLostPointerCapture={() => (drag.current = null)}
        >
          {/* Floating Left Vertical Component Dock */}
          <div className="edCanvasDock" aria-label="Thành phần kiến trúc">
            {catalog.map((c, k) => {
              if (!available(k)) return null;
              return (
                <button
                  key={k}
                  type="button"
                  className="edDockItem"
                  title={`${c[0]} — ${c[2]} (kéo hoặc bấm để thêm)`}
                  draggable
                  onDragStart={(ev) => ev.dataTransfer.setData("text/plain", String(k))}
                  onClick={() => addComponent(k)}
                >
                  <Tile k={k} catalog={catalog} />
                </button>
              );
            })}
          </div>

          {/* Floating Top Center Toolbar */}
          <div className="edTopFloat" role="group" aria-label="Công cụ sơ đồ">
            <IconBtn icon={Undo2} label="Hoàn tác (Ctrl+Z)" disabled={!past.length} onClick={() => historyStep(false)} />
            <IconBtn icon={Redo2} label="Làm lại (Ctrl+Shift+Z)" disabled={!future.length} onClick={() => historyStep(true)} />
            <span className="sep" />
            <IconBtn
              icon={Link2}
              label="Chế độ nối khối (C)"
              active={tool === 2}
              onClick={() => {
                T(tool === 2 ? 0 : 2);
                if (tool !== 2) notify(n ? "Chọn khối đích để nối" : "Chọn khối nguồn rồi chọn khối đích");
              }}
            />
            <IconBtn icon={LayoutGrid} label="Tự sắp xếp (L)" onClick={layout} />
            <span className="sep" />
            <IconBtn icon={Minus} label="Thu nhỏ" onClick={() => Z((v) => Math.max(0.4, +(v - 0.1).toFixed(2)))} />
            <IconBtn icon={Plus} label="Phóng to" onClick={() => Z((v) => Math.min(2.5, +(v + 0.1).toFixed(2)))} />
            <IconBtn icon={Maximize} label="Vừa màn hình (0)" onClick={fit} />
            <IconBtn icon={MapIcon} label="Bản đồ thu nhỏ" active={showMinimap} onClick={() => setShowMinimap(!showMinimap)} />
            <IconBtn
              icon={focusMode ? Minimize2 : Maximize2}
              label={focusMode ? "Thoát tập trung (F)" : "Chế độ tập trung (F)"}
              className={focusMode ? "icon edFocusActive" : "icon"}
              onClick={() => setFocusMode(!focusMode)}
            />
          </div>

          {focusMode && (
            <div className="edFocusQuickTabs" role="group" aria-label="Mở nhanh bảng bên phải">
              {[
                ["props", "Thuộc tính", SlidersHorizontal, 0],
                ["check", "Kiểm tra", ClipboardCheck, checkBadge],
                ["result", "Kết quả", FlaskConical, 0],
                ["report", "Báo cáo", FileSpreadsheet, 0],
              ].map(([id, label, Icon, count]: any) => (
                <button
                  key={id}
                  type="button"
                  title={label}
                  aria-label={label}
                  onClick={() => {
                    setFocusMode(false);
                    setRightOpen(true);
                    setRightTab(id);
                  }}
                >
                  <span className="edTabIconWrap">
                    <Icon size={16} />
                    {count > 0 && <i className="edTabBadge">{count}</i>}
                  </span>
                </button>
              ))}
            </div>
          )}

          {tool === 2 && (
            <div className="edConnectTip" role="status">
              {n ? `Từ “${n.name}” → Chọn khối đích` : "Chọn khối nguồn để nối"} · Esc để hủy
            </div>
          )}

          {/* World Graph */}
          <div className="world" style={{ transform: `translate(${ox}px, ${oy}px) scale(${z})` }}>
            <svg width="1" height="1" style={{ overflow: "visible", position: "absolute" }}>
              <defs>
                <marker id="edArrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                  <path fill="#7c8aa3" d="M0 0L8 4L0 8Z" />
                </marker>
              </defs>
              {edges.map((l, i) => {
                const a = get(l.a);
                const b = get(l.b);
                if (!a || !b) return null;
                const hwA = isClient(a.k) ? 96 : 106;
                const hwB = isClient(b.k) ? 96 : 106;
                const x1 = a.x + hwA,
                  y1 = a.y,
                  x2 = b.x - hwB,
                  y2 = b.y;
                const mx = (x1 + x2) / 2;
                const d =
                  x2 >= x1
                    ? `M${x1} ${y1} C${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`
                    : `M${a.x} ${a.y + 46} Q${(a.x + b.x) / 2} ${Math.max(a.y, b.y) + 100} ${b.x} ${b.y + 46}`;
                return (
                  <g
                    key={i}
                    style={{ cursor: "pointer" }}
                    fill="none"
                    onClick={(ev) => {
                      ev.stopPropagation();
                      S("e" + i);
                      setRightOpen(true);
                      setRightTab("props");
                    }}
                  >
                    <path d={d} stroke="transparent" strokeWidth="16" />
                    <path
                      d={d}
                      stroke={l === e ? "var(--accent)" : "var(--edge)"}
                      strokeWidth={l === e ? 2.5 : 1.7}
                      markerEnd="url(#edArrow)"
                    />
                  </g>
                );
              })}
            </svg>

            {edges.map((l, i) => {
              const a = get(l.a);
              const b = get(l.b);
              if (!a || !b) return null;
              const multi = out(l.a).length > 1;
              if (!multi && l.policy === "Theo trọng số") return null;
              const x1 = a.x + 104,
                y1 = a.y,
                x2 = b.x - 104,
                y2 = b.y;
              const px = x1 + (x2 - x1) * 0.42;
              const py = y1 + (y2 - y1) * 0.36;
              return (
                <button
                  key={"w-" + i}
                  type="button"
                  className={"edEdgePill " + (l === e ? "on" : "")}
                  style={{ left: px, top: py }}
                  onClick={(ev) => {
                    ev.stopPropagation();
                    S("e" + i);
                    setRightOpen(true);
                    setRightTab("props");
                  }}
                >
                  {l.policy === "Theo trọng số" ? `${l.w}%` : l.policy}
                </button>
              );
            })}

            {nodes.map((v) => {
              const info = flowMap.get(v.id);
              const isCli = isClient(v.k);
              const chosen = v.id === n?.id;
              const isOver = !!info?.overloaded;
              const hasErr = invalid.has(v.id);
              const barPct = Math.min(100, info?.utilPct || 0);
              const barColor = isOver ? "#bf3845" : barPct >= 75 ? "#db8808" : "#067550";
              return (
                <button
                  key={v.id}
                  type="button"
                  className={`edNode ${isCli ? "client" : ""} ${chosen ? "chosen" : ""} ${tool === 2 ? "connecting" : ""}`}
                  style={{ left: v.x, top: v.y }}
                  onPointerDown={(ev) => {
                    if (tool === 2) return;
                    ev.stopPropagation();
                    drag.current = { v, x: ev.clientX, y: ev.clientY };
                    ev.currentTarget.setPointerCapture(ev.pointerId);
                  }}
                  onClick={(ev) => {
                    ev.stopPropagation();
                    setCtxMenu(null);
                    if (tool === 2 && n) {
                      if (n.id !== v.id && !out(n.id).some((l) => l.b === v.id)) {
                        setGraph({ nodes, edges: [...edges, link(n.id, v.id)] });
                        notify(`Đã nối “${n.name}” → “${v.name}”`);
                      } else {
                        notify(n.id === v.id ? "Chọn hai khối khác nhau" : "Kết nối đã tồn tại");
                      }
                      T(0);
                    } else {
                      S(v.id);
                      setRightOpen(true);
                      setRightTab("props");
                    }
                  }}
                >
                  {hasErr && (
                    <span className="edNodeErr" title="Cần kiểm tra kết nối">
                      <AlertCircle size={14} />
                    </span>
                  )}
                  <div className="edNodeHead">
                    <Tile k={v.k} catalog={catalog} />
                    <div className="edNodeText">
                      <strong className="truncate">{v.name}</strong>
                      <small className="truncate">
                        {isCli ? "Điểm bắt đầu" : `${v.cap} chỗ · ${v.time}ms${(v.rep || 1) > 1 ? ` · ×${v.rep}` : ""}`}
                      </small>
                    </div>
                  </div>
                  {!isCli && (
                    <div className="edNodeLoad">
                      <div className="edBarTrack">
                        <i style={{ width: `${barPct}%`, background: barColor }} />
                      </div>
                      <div className="edNodeStats">
                        <span className={isOver ? "red" : ""}>
                          {isOver ? "Dự tính quá tải" : `Dự tính ${info?.utilPct || 0}%`}
                        </span>
                        <span>{info?.rate || 0} req/s</span>
                      </div>
                    </div>
                  )}
                  {!isCli && <em className="edPortLeft" />}
                  {(!isCli && out(v.id).length > 0) || isCli || tool === 2 ? <em className="edPortRight" /> : null}
                </button>
              );
            })}
          </div>

          {/* Floating Action Bar directly above Selected Node */}
          {n && selPos && (
            <div
              className="edNodeBar"
              style={{
                left: Math.max(120, Math.min(size[0] - 120, selPos.left)),
                top: Math.max(62, selPos.top - 42),
              }}
              onPointerDown={(ev) => ev.stopPropagation()}
            >
              <button type="button" title="Giảm replica" disabled={(n.rep || 1) <= 1} onClick={() => adjustRep(n.id, -1)}>
                <Minus size={14} />
              </button>
              <span className="edRepCount">×{n.rep || 1}</span>
              <button type="button" title="Tăng replica" onClick={() => adjustRep(n.id, 1)}>
                <Plus size={14} />
              </button>
              <span className="edBarSep" />
              <button
                type="button"
                title="Nối đến khối khác"
                onClick={() => {
                  T(2);
                  notify(`Từ “${n.name}” → Chọn khối đích`);
                }}
              >
                <Link2 size={14} />
              </button>
              <button type="button" title="Nhân bản" onClick={() => duplicateNode(n.id)}>
                <Copy size={14} />
              </button>
              <button type="button" className="danger" title="Xóa" onClick={() => deleteSelected(n.id)}>
                <Trash2 size={14} />
              </button>
            </div>
          )}

          {/* Right-click Context Menu */}
          {ctxMenu && (
            <div
              className="edCtxMenu"
              style={{ left: ctxMenu.x, top: ctxMenu.y }}
              onPointerDown={(ev) => ev.stopPropagation()}
            >
              <button
                type="button"
                className="edCtxItem active"
                onClick={() => setCtxMenu({ ...ctxMenu, sub: !ctxMenu.sub })}
              >
                <Plus size={14} /> Thêm thành phần…
              </button>
              {ctxMenu.sub && (
                <div className="edCtxSub">
                  {catalog.map((c, k) =>
                    available(k) ? (
                      <button
                        key={k}
                        type="button"
                        onClick={() => addComponent(k, ctxMenu.wx, ctxMenu.wy)}
                      >
                        <Tile k={k} catalog={catalog} />
                        <span>{c[0]}</span>
                      </button>
                    ) : null,
                  )}
                </div>
              )}
              <button type="button" className="edCtxItem" onClick={layout}>
                <LayoutGrid size={14} /> Tự sắp xếp <kbd>L</kbd>
              </button>
            </div>
          )}

          {/* Optional Minimap */}
          {showMinimap && (
            <button type="button" className="edMinimap" onClick={fit} title="Vừa màn hình">
              <svg viewBox={`${minX - 180} ${minY - 120} ${Math.max(400, maxX - minX + 360)} ${Math.max(240, maxY - minY + 240)}`}>
                {edges.map((l, i) => {
                  const a = get(l.a),
                    b = get(l.b);
                  if (!a || !b) return null;
                  return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#9aa8c0" strokeWidth="8" />;
                })}
                {nodes.map((v) => (
                  <rect
                    key={v.id}
                    x={v.x - 95}
                    y={v.y - 34}
                    width="190"
                    height="68"
                    rx="12"
                    fill={catalog[v.k]?.[3] || "#5147e9"}
                    opacity={v.id === n?.id ? 1 : 0.48}
                  />
                ))}
              </svg>
            </button>
          )}

          {/* Floating Bottom Traffic Slider Bar */}
          <div className="edBottomFloat" onPointerDown={(ev) => ev.stopPropagation()}>
            <strong>{rateFixed ? "Lưu lượng đề bài" : "Thử lưu lượng"}</strong>
            <input
              type="range"
              min={10}
              max={600}
              step={10}
              disabled={rateFixed}
              value={rateFixed ? Number(scenario) || testRate : testRate}
              onChange={(ev) => setTestRate(Number(ev.target.value))}
              aria-label="Thử lưu lượng"
            />
            <strong style={{ minWidth: 66, textAlign: "right" }}>{rateFixed ? Number(scenario) || testRate : testRate} req/s</strong>
            {rateFixed && <Badge tone="amber">Cố định</Badge>}
            <span className="edResPill">{resPts}/{resourceBudget} TN</span>
          </div>
        </div>

        {/* Bottom Sheets Bar */}
        <div className="edSheetsBar">
          <div className="row" style={{ gap: 6, overflowX: "auto" }}>
            {sheets.map((s, idx) => {
              const active = s.id === activeSheet.id;
              return (
                <div key={s.id} className={"edSheetChip " + (active ? "active" : "")}>
                  <button
                    type="button"
                    className="edSheetBtn"
                    onClick={() => {
                      setActiveSheetId(s.id);
                      S(null);
                      reframe(s.graph.nodes);
                    }}
                  >
                    <small>{idx + 1}</small>
                    <span>{s.name}</span>
                  </button>
                  {active && (
                    <div className="edSheetActions">
                      <button type="button" title="Nhân bản sheet" onClick={duplicateActiveSheet}>
                        <Copy size={12} />
                      </button>
                      <button
                        type="button"
                        title="Xóa sheet"
                        disabled={sheets.length <= 1}
                        onClick={deleteActiveSheet}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <button type="button" className="edNewSheetBtn" onClick={() => setSheetModal(true)}>
            <Plus size={14} /> Sheet mới
          </button>
        </div>
      </div>

      {/* Right Inspector Panel (4 tabs) */}
      {rightOpen && !focusMode && (
        <aside className="edRightPanel">
          <div className="edRightTabs" role="tablist">
            {[
              ["props", "Thuộc tính", SlidersHorizontal, 0],
              ["check", "Kiểm tra", ClipboardCheck, checkBadge],
              ["result", "Kết quả", FlaskConical, 0],
              ["report", "Báo cáo", FileSpreadsheet, 0],
            ].map(([id, label, Icon, count]: any) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={rightTab === id}
                className={rightTab === id ? "active" : ""}
                onClick={() => setRightTab(id)}
              >
                <span className="edTabIconWrap">
                  <Icon size={16} />
                  {count > 0 && <i className="edTabBadge">{count}</i>}
                </span>
                <span>{label}</span>
              </button>
            ))}
          </div>

          <div className="edRightBody">
            {rightTab === "props" && (
              <div className="edPanelStack">
                <div className="edResHeader">
                  <div className="row justify-between">
                    <strong>Điểm tài nguyên</strong>
                    <strong>{resPts} / {resourceBudget}</strong>
                  </div>
                  <div className="edBarTrack">
                    <i
                      style={{
                        width: `${Math.min(100, (resPts / resourceBudget) * 100)}%`,
                        background: resPts > resourceBudget ? "#bf3845" : "#067550",
                      }}
                    />
                  </div>
                </div>

                {n ? (
                  <div className="edPanelStack">
                    <div className="row" style={{ gap: 10 }}>
                      <Tile k={n.k} catalog={catalog} />
                      <div>
                        <strong style={{ fontSize: 15 }}>{n.name}</strong>
                        <small className="muted" style={{ display: "block" }}>{components[n.k]?.category}</small>
                      </div>
                    </div>
                    <p className="muted">{catalog[n.k]?.[2]}</p>

                    <Field
                      label="Tên hiển thị"
                      value={n.name}
                      onChange={(ev) => editNodeOrEdge({ name: ev.target.value })}
                    />

                    <div className="edStepperRow">
                      <strong>Số replica (máy)</strong>
                      <div className="edStepper">
                        <button type="button" disabled={(n.rep || 1) <= 1} onClick={() => adjustRep(n.id, -1)}>
                          <Minus size={14} />
                        </button>
                        <strong>{n.rep || 1}</strong>
                        <button type="button" onClick={() => adjustRep(n.id, 1)}>
                          <Plus size={14} />
                        </button>
                      </div>
                    </div>

                    <label className="edRangeLabel">
                      <span className="row justify-between">
                        <span>Worker mỗi máy (req/s)</span>
                        <strong>{n.cap}</strong>
                      </span>
                      <input
                        type="range"
                        min={20}
                        max={1000}
                        step={10}
                        value={n.cap}
                        onChange={(ev) => editNodeOrEdge({ cap: Number(ev.target.value) })}
                      />
                    </label>

                    <label className="edRangeLabel">
                      <span className="row justify-between">
                        <span>Thời gian xử lý TB</span>
                        <strong>{n.time} ms</strong>
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={200}
                        step={1}
                        value={n.time}
                        onChange={(ev) => editNodeOrEdge({ time: Number(ev.target.value) })}
                      />
                    </label>

                    <label className="edRangeLabel">
                      <span className="row justify-between">
                        <span>Sức chứa hàng đợi</span>
                        <strong>{n.queue}</strong>
                      </span>
                      <input
                        type="range"
                        min={50}
                        max={1000}
                        step={25}
                        value={n.queue}
                        onChange={(ev) => editNodeOrEdge({ queue: Number(ev.target.value) })}
                      />
                      <small className="muted">Đầy hàng đợi thì request bị từ chối.</small>
                    </label>

                    <div className="edErlangCard">
                      <small className="muted">Ước tính lý thuyết (Erlang C)</small>
                      <div className="edErlangGrid">
                        <div>
                          <small>Đến</small>
                          <strong>{nodeEst?.rate || 0}/s</strong>
                        </div>
                        <div>
                          <small>Tải ρ</small>
                          <strong className={nodeEst?.overloaded ? "red" : ""}>{nodeEst?.utilPct || 0}%</strong>
                        </div>
                        <div>
                          <small>Phải chờ</small>
                          <strong>{nodeEst?.waitMs || 0} ms</strong>
                        </div>
                      </div>
                    </div>

                    <button type="button" className="danger w-full" onClick={() => deleteSelected(n.id)}>
                      <Trash2 size={14} /> Xóa khối
                    </button>
                  </div>
                ) : e ? (
                  <div className="edPanelStack">
                    <h3>Kết nối</h3>
                    <Field label="Nguồn" value={get(e.a)?.name || ""} readOnly />
                    <Field label="Đích" value={get(e.b)?.name || ""} readOnly />
                    <Field
                      label="Chính sách định tuyến"
                      options={["Theo trọng số", "Luân phiên", "Ngẫu nhiên"]}
                      value={e.policy}
                      onChange={(ev) => editNodeOrEdge({ policy: ev.target.value })}
                    />
                    <Field
                      label="Trọng số (%)"
                      type="number"
                      min={0}
                      max={100}
                      value={e.w}
                      onChange={(ev) => editNodeOrEdge({ w: Number(ev.target.value) })}
                    />
                    <button type="button" className="danger w-full" onClick={() => deleteSelected()}>
                      <Trash2 size={14} /> Xóa kết nối
                    </button>
                  </div>
                ) : (
                  <div className="edPanelStack">
                    <div className="edEmptySelect">
                      <Sparkles size={20} className="edAccent" />
                      <strong>Chọn một khối hoặc dây nối để chỉnh</strong>
                    </div>
                    <div className="edShortcutList">
                      <div><kbd>2×</kbd> Nhấp đúp khoảng trống để thêm khối</div>
                      <div><kbd>Kéo</kbd> Kéo thành phần từ thanh dọc vào sơ đồ</div>
                      <div><kbd>Chuột phải</kbd> Thêm thành phần hoặc tự sắp xếp</div>
                      <div><kbd>C</kbd> Chế độ nối: bấm lần lượt hai khối</div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {rightTab === "check" && (
              <InspectorCheck
                errors={errors}
                warnings={warnings}
                taskIssues={taskIssues}
                prescriptions={prescriptions}
                onApply={(rx) => {
                  const next = rx.apply(graph);
                  setGraph(next);
                  notify("Đã áp dụng: " + rx.title);
                }}
                onFocusNode={(nodeId) => {
                  S(nodeId);
                  setRightTab("props");
                }}
              />
            )}

            {rightTab === "result" && (
              <InspectorResults
                sim={latestSim}
                history={simHistory}
                graph={graph}
                components={components}
                onRunNow={executeSimulation}
                onCompare={() => (renderCompare ? setOverlayModal("compare") : go("compare"))}
                onRestoreGraph={(g) => {
                  setGraph(structuredClone(g));
                  notify("Đã khôi phục sơ đồ từ lịch sử");
                }}
                onReportIssue={(reason) => {
                  if (onReportIssue) onReportIssue(reason, latestSim);
                  else notify(`Đã ghi nhận báo cáo sự cố: ${reason}`);
                }}
                renderTile={(k) => <Tile k={k} catalog={catalog} />}
              />
            )}

            {rightTab === "report" && (
              <InspectorReport
                title={title}
                sheetName={activeSheet.name}
                sim={latestSim}
                rate={testRate}
                blocks={reportBlocks}
                onChange={updateReport}
                onNotify={notify}
                graph={graph}
                components={components}
              />
            )}
          </div>
        </aside>
      )}

      {/* Submit / Compare Modal inside Editor */}
      {overlayModal === "submit" && renderSubmit && (
        <Modal title="Nộp bài" close={() => setOverlayModal("")}>
          <div className="edWideModal">{renderSubmit(() => setOverlayModal(""))}</div>
        </Modal>
      )}
      {overlayModal === "compare" && renderCompare && (
        <Modal title="So sánh lượt chạy" close={() => setOverlayModal("")}>
          <div className="edWideModal">{renderCompare(() => setOverlayModal(""))}</div>
        </Modal>
      )}

      {/* New Sheet Template Modal */}
      {sheetModal && (
        <NewSheetModal
          prefix={String.fromCharCode(64 + Math.min(26, sheets.length + 1))}
          subtitle={`Bài tập: ${title} · Lớp ${cls} — Chọn mẫu và đặt tên sheet.`}
          close={() => setSheetModal(false)}
          onCreate={(tplId, customName) => createSheetFromTemplate(tplId, customName)}
        />
      )}
    </div>
  );
}
