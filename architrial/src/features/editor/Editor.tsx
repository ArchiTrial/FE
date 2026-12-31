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
  GripVertical,
  Search,
  ChevronDown,
  ChevronUp,
  MousePointer2,
  Hand,
  Undo2,
  Redo2,
  Workflow,
  Minus,
  Plus,
  Maximize,
  Trash2,
  CircleCheck,
  TriangleAlert,
  CircleX,
  X,
  Play,
  Save,
  ShieldCheck,
  Send,
  Ellipsis,
  Copy,
  FolderClosed,
  Link2,
  Boxes,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRight,
} from "lucide-react";
import { Field, IconBtn, Modal, Badge } from "@/components/ui";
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
function Tile({ k,catalog }) {
  const [, I, , color] = catalog[k];
  return (
    <span
      className="tile"
      style={{ color, background: `color-mix(in srgb, ${color} 11%, var(--surface))` }}
    >
      <I />
    </span>
  );
}
const node = (k, id, x, y) => ({
  id,
  k,
  x,
  y,
  name: types[k] as string,
  cap: [1000, 500, 200, 500, 500, 100, 300, 100, 200, 100][k],
  time: [0, 0, 25, 5, 2, 15, 3, 10, 4, 7][k],
  rep: k === 2 ? 3 : 1,
  queue: 500,
  delay: 2,
  cpu: 2,
  ram: 4,
  dist: "Cố định",
});
const link = (a, b, w = 100) => ({ a, b, w, policy: "Theo trọng số" });
export const initial = {
  nodes: [
    node(0, 0, 0, 0),
    node(4, 1, 0, 138),
    node(2, 2, 0, 276),
    node(5, 3, -144, 428),
    node(6, 4, 144, 428),
  ],
  edges: [link(0, 1), link(1, 2), link(2, 3, 70), link(2, 4, 30)],
};
export default function Editor({
  go,
  notify,
  save,
  draftKey,
  title,
  rename,
  version,
  initialGraph,
  onRun,
  issues,
  scenario,cls,components,config,can,
}) {
  // Catalog indices are stable even after archival, so existing graphs keep rendering.
  const catalog=components.map(c=>[c.name,builtins[types.indexOf(c.icon)]?.[1]||Server,c.description,c.color]),typesInUse=components.map(c=>c.name),available=k=>components[k]?.enabled&&!components[k].archived;
  const isClient=k=>components[k].category==='Máy khách';
  const [graph, set] = useState<typeof initial>(initialGraph || initial),
    [past, P] = useState<(typeof initial)[]>([]),
    [future, F] = useState<(typeof initial)[]>([]),
    [sel, S] = useState<number | string>(2),
    [tool, T] = useState(0),
    [zoom, Z] = useState(1),
    [pan, A] = useState({ x: 0, y: 0 }),
    [size, B] = useState([800, 680]),
    [q, Q] = useState(""),
    [check, C] = useState(false),
    [modal, M] = useState(""),
    [palette, L] = useState(false),
    [inspect, R] = useState(false),
    [folded, fold] = useState(false),
    [frame, reframe] = useState(graph.nodes),
    [closed, H] = useState(false);
  const area = useRef<HTMLDivElement>(null),
    drag = useRef<any>(null);
  useLayoutEffect(() => {
    const el = area.current!;
    const obs = new ResizeObserver(() => {
      if (el.clientWidth) B([el.clientWidth, el.clientHeight]);
    });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  const { nodes, edges } = graph,
    n = nodes.find((v) => v.id === sel),
    e = typeof sel === "string" ? edges[Number(sel.slice(1))] : undefined,
    get = (id) => nodes.find((v) => v.id === id)!,
    out = (id) => edges.filter((l) => l.a === id);
  function bounds(items: typeof nodes) {
    const xs = items.map((v) => v.x),
      ys = items.map((v) => v.y);
    if (!items.length) return { minX: 0, maxX: 0, minY: 0, maxY: 0 };
    return {
      minX: Math.min(...xs),
      maxX: Math.max(...xs),
      minY: Math.min(...ys),
      maxY: Math.max(...ys),
    };
  }
  const { minX, maxX, minY, maxY } = bounds(nodes),
    view = bounds(frame);
  // Keep the world origin fixed during drag. Only fit or layout changes the frame.
  const scale = Math.min(
      1.08,
      (size[0] - 40) / (view.maxX - view.minX + 244),
      Math.max(0.1, (size[1] - 152) / (view.maxY - view.minY + 78)),
    ),
    z = zoom * scale,
    ox = size[0] / 2 + pan.x - ((view.minX + view.maxX) * z) / 2,
    oy = size[1] / 2 + pan.y - ((view.minY + view.maxY) * z) / 2 - 4;
  function change(g) {
    P([...past.slice(-59), graph]);
    F([]);
    set(g);
    save(false);
  }
  function edit(data) {
    change(
      n
        ? { nodes: nodes.map((v) => (v === n ? { ...v, ...data } : v)), edges }
        : { nodes, edges: edges.map((l) => (l === e ? { ...l, ...data } : l)) },
    );
  }
  function select(id) {
    S(id);
    R(true);
    H(false);
    L(false);
  }
  function add(k, x?: number, y?: number) {
    const id = 1 + Math.max(-1, ...nodes.map((v) => v.id));
    if(!available(k))return;
    const {name,cap,time,queue,delay,cpu,ram}=components[k];
    const next = [...nodes, {...node(k, id, x ?? maxX + 274, y ?? minY),name,cap,time,queue,delay,cpu,ram}];
    change({ nodes: next, edges });
    if (x === undefined) {
      fit();
      reframe(next);
    }
    T(0);
    select(id);
  }
  function fit() {
    reframe(nodes);
    Z(1);
    A({ x: 0, y: 0 });
  }
  function layout() {
    const levels = new Map();
    function visit(id, d) {
      if (levels.has(id)) return;
      levels.set(id, d);
      out(id).forEach((l) => visit(l.b, d + 1));
    }
    nodes.filter((v) => isClient(v.k)).forEach((v) => visit(v.id, 0));
    nodes.forEach((v) => visit(v.id, 0));
    const arranged = nodes.map((v) => {
      const d = levels.get(v.id),
        row = nodes.filter((u) => levels.get(u.id) === d);
      return { ...v, x: (row.indexOf(v) - (row.length - 1) / 2) * 288, y: d * 142 };
    });
    change({ edges, nodes: arranged });
    fit();
    reframe(arranged);
  }
  function historyStep(redo = false) {
    const next = redo ? future[0] : past.at(-1);
    if (!next) return;
    set(next);
    P(redo ? [...past, graph] : past.slice(0, -1));
    F(redo ? future.slice(1) : [graph, ...future]);
    save(false);
  }
  useEffect(() => {
    function keys(ev: KeyboardEvent) {
      if (!area.current?.offsetWidth || document.querySelector("dialog[open]")) return;
      const key = ev.key.toLowerCase(),
        mod = ev.ctrlKey || ev.metaKey;
      if (mod && key === "s") {
        ev.preventDefault();
        persist();
        return;
      }
      if ((ev.target as HTMLElement)?.closest("input,textarea,select")) return;
      if (mod && key === "z") {
        ev.preventDefault();
        historyStep(ev.shiftKey);
      }
      if (mod || ev.altKey) return;
      if (key === "escape") {
        T(0);
        C(false);
        R(false);
        L(false);
      }
      if (key === "0") fit();
      if (key === "+" || key === "=") Z(Math.min(3, zoom + 0.1));
      if (key === "-") Z(Math.max(0.4, zoom - 0.1));
    }
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  });
  const invalid = new Set<number>();
  const errors: string[] = [],
    warnings: string[] = [];
  function cycle(id, path: number[]): boolean {
    return path.includes(id) || out(id).some((l) => cycle(l.b, [...path, id]));
  }
  if (!nodes.some((v) => isClient(v.k)) || !nodes.some((v) => components[v.k].icon==='Database'))
    errors.push("Cần máy khách và Database.");
  if (nodes.some((v) => cycle(v.id, []))) errors.push("Không hỗ trợ kết nối vòng.");
  nodes.forEach((v) => {
    const before = errors.length;
    if (!isClient(v.k) && !edges.some((l) => l.b === v.id)) errors.push(v.name + ": thiếu kết nối vào");
    if (['Máy khách','Ứng dụng'].includes(components[v.k].category) && !out(v.id).length) errors.push(v.name + ": đường dẫn cụt");
    if (
      !v.name.trim() ||
      v.cap < 1 ||
      v.rep < 1 ||
      v.cpu < 1 ||
      v.ram < 1 ||
      Math.min(v.queue, v.delay, v.time) < 0
    )
      errors.push(v.name + ": kiểm tra thông số");
    if (out(v.id).some((l) => l.w < 0 || l.w > 100))
      errors.push(v.name + ": trọng số phải từ 0 đến 100%");
    if (errors.length !== before) invalid.add(v.id);
    if (out(v.id).length && out(v.id).reduce((s, l) => s + l.w, 0) !== 100)
      warnings.push(v.name + ": tổng trọng số khác 100%");
  });
  const cpu = nodes.reduce((s, v) => s + v.rep * v.cpu, 0);
  if (cpu > 24) warnings.push("Vượt giới hạn 24 vCPU");
  const num = (label, key, unit = "") => (
    <Field
      label={label}
      type="number"
      min={["cap", "rep", "cpu", "ram"].includes(key) ? 1 : 0}
      max={key === "w" ? 100 : undefined}
      value={(n || e)?.[key] ?? 0}
      unit={unit}
      onChange={(ev) => edit({ [key]: +ev.target.value })}
    />
  );
  const draft = "architrial.draft." + draftKey, first = useRef(graph);
  useEffect(() => { try { const d = localStorage.getItem(draft); if (d) { const x = JSON.parse(d); set(x.graph || x); P(x.past || [first.current]); F(x.future || []); save(false); } } catch {} }, []);
  useEffect(() => { if (graph !== first.current || past.length || future.length) try { localStorage.setItem(draft, JSON.stringify({ graph, past: past.slice(-30), future })); } catch {} }, [graph]);
  const close = () => M(""),
    persist = () => {
      save(true, graph);
      localStorage.removeItem(draft);
      notify("Đã lưu thiết kế trong phiên này");
    };
  return (
    <div className={`editor ${closed ? "closed" : ""} ${folded ? "folded" : ""}`}>
      <div className="bar row">
        <button className="flat" onClick={() => go("class")}>
          <FolderClosed />
          {cls}
        </button>
        <span className="muted">/</span>
        <button className="flat" onClick={() => go("group")}>
          Nhóm A01
        </button>
        <div className="grow" />
        <button title="Lưu (Ctrl/⌘ S)" onClick={persist}>
          <Save />
          Lưu
        </button>
        <button onClick={() => C(true)}>
          <ShieldCheck />
          Kiểm tra
        </button>
        <button className="primary" onClick={() => (errors.length ? C(true) : M("Chạy mô phỏng"))}>
          <Play fill="currentColor" />
          Chạy mô phỏng
        </button>
        <span className="sep" />
        <button onClick={() => go("submit")}>
          <Send />
          Nộp bài
        </button>
        <IconBtn icon={Ellipsis} label="Tùy chọn thiết kế" onClick={() => M("Tùy chọn thiết kế")} />
      </div>
      <aside className={"palette " + (palette ? "show" : "")}>
        <div className="row justify-between">
          <h3>Thành phần</h3>
          <IconBtn
            icon={PanelLeftClose}
            label="Thu gọn thư viện"
            onClick={() => (innerWidth <= 800 ? L(false) : fold(true))}
          />
        </div>
        <div className="search">
          <Search />
          <input
            type="search"
            aria-label="Tìm thành phần"
            placeholder="Tìm thành phần…"
            value={q}
            onChange={(ev) => Q(ev.target.value)}
          />
        </div>
        {['Máy khách','Ứng dụng','Dữ liệu','Hạ tầng'].map(label=>{
          const list=catalog.filter((_,k)=>available(k)&&components[k].category===label)
            .filter((c) => (c[0] + c[2]).toLowerCase().includes(q.toLowerCase()));
          return list.length ? (
            <details open key={label}>
              <summary>
                {label}
                <ChevronDown />
              </summary>
              {list.map((c) => {
                const k = catalog.indexOf(c);
                return (
                  <button
                    key={k}
                    className="part"
                    title={`Kéo hoặc nhấn để thêm ${c[0]}`}
                    draggable
                    onDragStart={(ev) => ev.dataTransfer.setData("text/plain", String(k))}
                    onClick={() => add(k)}
                  >
                    <Tile catalog={catalog} k={k} />
                    <span>
                      {c[0]}
                      <small>{c[2]}</small>
                    </span>
                    <GripVertical />
                  </button>
                );
              })}
            </details>
          ) : null;
        })}
        {!catalog.some((c,k) => available(k)&&(c[0] + c[2]).toLowerCase().includes(q.toLowerCase())) && (
          <p>Không tìm thấy thành phần</p>
        )}
      </aside>
      <div
        ref={area}
        className="canvas"
        style={{ cursor: tool === 1 ? "grab" : "default", backgroundPosition: `${ox}px ${oy}px` }}
        onDragOver={(ev) => ev.preventDefault()}
        onDrop={(ev) => {
          const r = area.current!.getBoundingClientRect(),
            k = +ev.dataTransfer.getData("text/plain");
          if (catalog[k]) add(k, (ev.clientX - r.left - ox) / z, (ev.clientY - r.top - oy) / z);
        }}
        onPointerDown={(ev) => {
          if ((ev.target as Element).closest("button,path,.float")) return;
          if (tool === 2) T(0);
          drag.current = { pan, x: ev.clientX, y: ev.clientY };
          ev.currentTarget.setPointerCapture(ev.pointerId);
          R(false);
          L(false);
        }}
        onPointerMove={(ev) => {
          const d = drag.current;
          if (!d) return;
          const dx = ev.clientX - d.x,
            dy = ev.clientY - d.y;
          if (d.pan) A({ x: d.pan.x + dx, y: d.pan.y + dy });
          else if (Math.abs(dx) + Math.abs(dy) > 3) {
            if (!d.moved) {
              P([...past, graph]);
              F([]);
              save(false);
              d.moved = true;
            }
            set({
              edges,
              nodes: nodes.map((v) =>
                v.id === d.v.id ? { ...v, x: d.v.x + dx / z, y: d.v.y + dy / z } : v,
              ),
            });
          }
        }}
        onLostPointerCapture={() => (drag.current = null)}
      >
        
        {tool === 2 && (
          <div className="connectionTip" role="status">
            {n ? `Từ ${n.name} · Chọn đích` : "Chọn nguồn"} · Esc để hủy
          </div>
        )}
        <div className="world" style={{ transform: `translate(${ox}px,${oy}px) scale(${z})` }}>
          <svg width="1" height="1" style={{ overflow: "visible", position: "absolute" }}>
            <defs>
              <marker id="arrow" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
                <path fill="#8492aa" d="M0 0L7 4L0 8Z" />
              </marker>
            </defs>
            {edges.map((l, i) => {
              const a = get(l.a),
                b = get(l.b),
                y = (a.y + b.y) / 2,
                r = Math.min(13, Math.abs(b.x - a.x) / 2, Math.max(0, (b.y - a.y) / 2 - 44)),
                dir = Math.sign(b.x - a.x),
                d = `M${a.x} ${a.y + 39} V${y - r} Q${a.x} ${y} ${a.x + dir * r} ${y} H${b.x - dir * r} Q${b.x} ${y} ${b.x} ${y + r} V${b.y - 43}`;
              return (
                <g
                  key={i}
                  onClick={() => select("e" + i)}
                  style={{ cursor: "pointer" }}
                  fill="none"
                >
                  <path d={d} stroke="transparent" strokeWidth="18" />
                  <path
                    d={d}
                    stroke={l === e ? "var(--accent)" : "var(--edge)"}
                    strokeWidth={l === e ? 2.5 : 1.6}
                    markerEnd="url(#arrow)"
                  />
                </g>
              );
            })}
          </svg>
          {edges.map((l, i) => {
            const a = get(l.a),
              b = get(l.b);
            return (
              <button
                aria-label={`${a.name} đến ${b.name}, ${l.policy === "Theo trọng số" ? l.w + "%" : l.policy}`}
                className={"weight " + (l === e ? "on" : "")}
                style={{ left: a.x === b.x ? a.x + 34 : (a.x + b.x) / 2, top: (a.y + b.y) / 2 }}
                key={i}
                onClick={() => select("e" + i)}
              >
                {l.policy === "Theo trọng số" ? l.w + "%" : l.policy}
              </button>
            );
          })}
          {nodes.map((v) => (
            <button
              key={v.id}
              aria-pressed={v === n}
              aria-label={`${v.name}, ${typesInUse[v.k]}, ${v.cap} yêu cầu mỗi giây, ${v.time} ms, ${invalid.has(v.id) ? "cần kiểm tra" : "đã cấu hình"}`}
              className={`node ${v === n ? "chosen" : ""} ${tool === 2 ? "connecting" : ""}`}
              style={{ left: v.x, top: v.y, pointerEvents: tool === 1 ? "none" : "auto" }}
              onPointerDown={(ev) => {
                if (tool !== 2) {
                  drag.current = { v, x: ev.clientX, y: ev.clientY };
                  ev.currentTarget.setPointerCapture(ev.pointerId);
                }
              }}
              onClick={() => {
                if (tool === 2 && n) {
                  if (n !== v && !out(n.id).some((l) => l.b === v.id))
                    change({ nodes, edges: [...edges, link(n.id, v.id)] });
                  else notify(n === v ? "Chọn hai thành phần khác nhau" : "Kết nối đã tồn tại");
                  T(0);
                } else select(v.id);
              }}
            >
              <Tile catalog={catalog} k={v.k} />
              <span className="truncate">
                {v.name}
                {v.name !== typesInUse[v.k] && <small>{typesInUse[v.k]}</small>}
                <small>
                  {v.cap} req/s{" "}
                  {!isClient(v.k) && (
                    <>
                      {" "}
                      <b>·</b> {v.time} ms
                    </>
                  )}
                </small>
              </span>
              {invalid.has(v.id) ? (
                <CircleX className="nodeError red" />
              ) : (
                <i title="Đã cấu hình" />
              )}
              {edges.some((l) => l.b === v.id) && <em />}
              {out(v.id).length > 0 && <em className="bottom" />}
            </button>
          ))}
        </div>
        <div className="dock">
<div className="float tools row" role="group" aria-label="Công cụ thiết kế">
          {folded && (
            <span className="restore">
              <IconBtn icon={PanelLeftOpen} label="Mở thư viện" onClick={() => fold(false)} />
            </span>
          )}
          <span className="mobile">
            <IconBtn icon={Boxes} label="Thành phần" onClick={() => L(!palette)} />
          </span>
          {[MousePointer2, Hand, Link2].map((I, i) => (
            <IconBtn
              key={i}
              icon={I}
              label={["Chọn", "Di chuyển", "Nối từ nút đã chọn đến nút khác"][i]}
              active={tool === i}
              onClick={() => {
                T(i);
                if (i === 2) notify(n ? "Chọn nút đích" : "Chọn nút nguồn rồi chọn nút đích");
              }}
            />
          ))}
          <span className="sep" />
          <IconBtn
            icon={Undo2}
            label="Hoàn tác (Ctrl/⌘ Z)"
            disabled={!past.length}
            onClick={() => historyStep(false)}
          />
          <IconBtn
            icon={Redo2}
            label="Làm lại (Ctrl/⌘ Shift Z)"
            disabled={!future.length}
            onClick={() => historyStep(true)}
          />
          <span className="sep" />
          <IconBtn icon={Workflow} label="Tự động bố trí" onClick={layout} />
          {closed && <IconBtn icon={PanelRight} label="Thuộc tính" onClick={() => H(false)} />}
        </div>
<div className="float zoom row">
          <IconBtn icon={Minus} label="Thu nhỏ" onClick={() => Z(Math.max(0.4, zoom - 0.1))} />
          {Math.round(z * 100)}%
          <IconBtn icon={Plus} label="Phóng to" onClick={() => Z(Math.min(3, zoom + 0.1))} />
          <span className="sep" />
          <IconBtn icon={Maximize} label="Vừa màn hình (0)" onClick={fit} />
        </div>
</div>
        <button className="float map" onClick={fit} title="Bản đồ thu nhỏ · Vừa màn hình">
          <svg viewBox={`${minX - 180} ${minY - 90} ${maxX - minX + 360} ${maxY - minY + 180}`}>
            {edges.map((l, i) => (
              <path
                key={i}
                d={`M${get(l.a).x} ${get(l.a).y} V${(get(l.a).y + get(l.b).y) / 2} H${get(l.b).x} V${get(l.b).y}`}
                stroke="#a4afc1"
                strokeWidth="7"
                fill="none"
              />
            ))}
            {nodes.map((v) => (
              <rect
                key={v.id}
                x={v.x - 102}
                y={v.y - 38}
                width="204"
                height="76"
                rx="14"
                fill={catalog[v.k][3]}
                opacity={v === n ? 1 : 0.42}
              />
            ))}
          </svg>
        </button>
      </div>
      <aside className={"inspector " + (inspect ? "show" : "")}>
        <div className="row justify-between">
          <h3>Thuộc tính</h3>
          <IconBtn
            icon={X}
            label="Đóng thuộc tính"
            onClick={() => {
              R(false);
              if (innerWidth > 1040) H(true);
            }}
          />
        </div>
        {n ? (
          <>
            <div className="row identity">
              <Tile catalog={catalog} k={n.k} />
              <div>
                <strong>{typesInUse[n.k]}</strong>
                <small>{catalog[n.k][2]}</small>
              </div>
            </div>
            <Field
              label="Tên thành phần"
              value={n.name}
              onChange={(ev) => edit({ name: ev.target.value })}
            />
            <Field
              label="Loại thành phần"
              options={typesInUse.filter((_,k)=>available(k)||k===n.k)}
              value={typesInUse[n.k]}
              onChange={(ev) =>
                edit({
                  k: typesInUse.indexOf(ev.target.value),
                  ...(n.name === typesInUse[n.k] ? { name: ev.target.value } : {}),
                })
              }
            />
            <details open>
              <summary>
                Cấu hình xử lý
                <ChevronDown />
              </summary>
              <div className="grid grid-cols-2 gap-3">
                {num("Công suất", "cap", "req/s")}
                {num("Số bản sao", "rep")}
              </div>
              {num("Thời gian xử lý", "time", "ms")}
              <Field
                label="Phân phối thời gian"
                options={["Cố định", "Phân phối mũ", "Đồng đều"]}
                value={n.dist}
                onChange={(ev) => edit({ dist: ev.target.value })}
              />
              {num("Dung lượng hàng đợi", "queue", "req")}
              {num("Độ trễ mạng", "delay", "ms")}
            </details>
            <details open>
              <summary>
                Tài nguyên <small className={cpu > 24 ? "red" : ""}>{cpu}/24 vCPU</small>
                <ChevronDown />
              </summary>
              <div className="grid grid-cols-2 gap-3">
                {num("CPU", "cpu", "vCPU")}
                {num("Bộ nhớ", "ram", "GB")}
              </div>
            </details>
          </>
        ) : e ? (
          <>
            <h3>Kết nối</h3>
            <Field label="Nguồn" value={get(e.a).name} readOnly />
            <Field label="Đích" value={get(e.b).name} readOnly />
            <Field
              label="Chính sách định tuyến"
              options={["Theo trọng số", "Luân phiên", "Ngẫu nhiên"]}
              value={e.policy}
              onChange={(ev) => edit({ policy: ev.target.value })}
            />
            {num("Trọng số", "w", "%")}
          </>
        ) : (
          <p>Chọn thành phần hoặc kết nối để chỉnh sửa.</p>
        )}
        {(n || e) && (
          <button
            className="danger w-full mt-5"
            onClick={() => {
              change({
                nodes: nodes.filter((v) => v !== n),
                edges: edges.filter((l) => l !== e && l.a !== n?.id && l.b !== n?.id),
              });
              S(-1);
            }}
          >
            <Trash2 />
            Xóa {n ? "thành phần" : "kết nối"}
          </button>
        )}
      </aside>
      <div className="status">
        <button className="flat w-full" aria-expanded={check} onClick={() => C(!check)}>
          <span className={"row " + (errors.length ? "red" : "green")}>
            {errors.length ? <CircleX /> : <CircleCheck />}
            {errors.length ? "Không hợp lệ" : "Thiết kế hợp lệ"}
          </span>
          <span className="sep" />
          <CircleX />
          {errors.length} lỗi <TriangleAlert />
          {warnings.length} cảnh báo
          <div className="grow" />
          {nodes.length} thành phần <span>·</span> {edges.length} kết nối{" "}
          {check ? <ChevronDown /> : <ChevronUp />}
        </button>
        {check && (
          <div className="px-5 py-3 grid gap-2 overflow-auto max-h-48">
            {[...errors, ...warnings].map((s, i) => (
              <p key={i} className={i < errors.length ? "red" : "amber"}>
                {i < errors.length ? "Lỗi" : "Cảnh báo"} · {s}
              </p>
            ))}
            {!errors.length &&
              !warnings.length &&
              "Đủ kết nối · Không có vòng lặp hoặc đường cụt · Trong giới hạn tài nguyên"}
          </div>
        )}
      </div>
      {modal && (
        <Modal title={modal} close={close}>
          {modal === "Chạy mô phỏng" ? (
            <>
              <p>
                {title} · v{version} · Kịch bản v1
              </p>
              <p>{scenario} yêu cầu/s · {config.duration} giây · Khởi động {config.warm} giây</p>
              <Badge tone="amber">Mô phỏng ước tính trong bản demo</Badge>
              {issues?.(graph).map((t) => <p key={t} className="amber">{t}</p>)}
              
              {!config.engine&&<p className="red">Máy mô phỏng đang tạm dừng.</p>}
              <button disabled={!config.engine||!can('simulation')}
                className="primary"
                onClick={() => {
                  persist();
                  close();
                  onRun?.(graph);
                  go("run");
                }}
              >
                Chạy mô phỏng
              </button>
            </>
          ) : (
            <>
              <Field
                label="Tên thiết kế"
                value={title}
                onChange={(ev) => rename(ev.target.value)}
              />
              <button
                onClick={() => {
                  rename(title + " (bản sao)");
                  close();
                  save(false);
                }}
              >
                <Copy />
                Tạo bản sao
              </button>
              {!config.engine&&<p className="red">Máy mô phỏng đang tạm dừng.</p>}
              <button disabled={!config.engine||!can('simulation')}
                className="primary"
                onClick={() => {
                  persist();
                  close();
                }}
              >
                Lưu thiết kế
              </button>
            </>
          )}
        </Modal>
      )}
    </div>
  );
}
