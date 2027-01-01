export type EdNode = {
  id: number;
  k: number;
  x: number;
  y: number;
  name: string;
  cap: number;
  time: number;
  rep: number;
  queue: number;
  delay: number;
  cpu: number;
  ram: number;
  dist: string;
  lbPolicy?: string;
};

export type EdEdge = {
  a: number;
  b: number;
  w: number;
  policy: string;
};

export type EdGraph = {
  nodes: EdNode[];
  edges: EdEdge[];
};

export type EdSheet = {
  id: string;
  name: string;
  graph: EdGraph;
};

export type ReportBlock = {
  id: string;
  type: "heading" | "paragraph" | "diagram" | "metrics" | "bottleneck" | "compare";
  text?: string;
};

export type SimNodeStat = {
  id: number;
  k: number;
  name: string;
  util: number; // 0..100+
  avgWait: number;
  avgQueue: number;
  maxQueue: number;
  rejected: number;
  bottleneck: boolean;
  rate: number;
};

export type SimResult = {
  id: string;
  version: number;
  sheetName: string;
  duration?: number;
  at: string;
  rate: number;
  seed: number;
  p95: number;
  avg: number;
  ci: number;
  completion: number;
  tput: number;
  doneReq: number;
  totalReq: number;
  rejected: number;
  timedOut: number;
  inFlight: number;
  targetP95: number;
  targetComp: number;
  passed: boolean;
  nodeStats: SimNodeStat[];
  histogram: { label: string; count: number }[];
  p95Series: { t: number; v: number }[];
  flowSeries: { t: number; ok: number; fail: number }[];
  graph: EdGraph;
  resourcePts: number;
};

export const RESOURCE_BUDGET = 40;

export function resourcePoints(graph: EdGraph) {
  return graph.nodes.reduce((s, n) => s + Math.max(1, n.rep || 1) * Math.max(1, n.cpu || 1), 0);
}

export function isClientIndex(components: any[], k: number) {
  return components[k]?.category === "Máy khách";
}

// TODO(BE): Replace Erlang-C mock estimator with real discrete-event simulation service (FastAPI + SimPy).
// Compute theoretical inbound request flow & Erlang-C style queueing estimate per node.
export function estimateFlow(graph: EdGraph, rate: number, components: any[]) {
  const safeRate = Number.isFinite(rate) ? Math.max(0, rate) : 0;
  const { nodes = [], edges = [] } = graph || { nodes: [], edges: [] };
  const flow = new Map<number, number>();
  nodes.forEach((n) => {
    const hasIn = edges.some((e) => e.b === n.id);
    flow.set(n.id, !hasIn && isClientIndex(components, n.k) ? safeRate : 0);
  });
  for (let pass = 0; pass < Math.max(1, nodes.length); pass++) {
    for (const n of nodes) {
      const inbound = edges.filter((e) => e.b === n.id);
      if (!inbound.length) continue;
      let sum = 0;
      for (const e of inbound) {
        const src = flow.get(e.a) || 0;
        const outEdges = edges.filter((x) => x.a === e.a);
        const totalW = outEdges.reduce((s, x) => s + Math.max(0, x.w ?? 100), 0);
        const frac = e.policy === "Theo trọng số" && totalW > 0 ? Math.max(0, e.w ?? 100) / totalW : 1 / Math.max(1, outEdges.length);
        sum += src * frac;
      }
      flow.set(n.id, sum);
    }
  }
  const map = new Map<number, { rate: number; rho: number; utilPct: number; waitMs: number; capTotal: number; overloaded: boolean }>();
  for (const n of nodes) {
    const r = flow.get(n.id) || 0;
    const rep = Math.max(1, n.rep || 1);
    const capTotal = Math.max(1, (n.cap || 1) * rep);
    const rho = isClientIndex(components, n.k) ? 0 : r / capTotal;
    const utilPct = Math.round(rho * 100);
    const service = Math.max(1, n.time || 2);
    const waitMs = rho <= 0.05 ? 0 : rho >= 0.99 ? Math.round(service * 10 + 180) : Math.round((service * Math.pow(rho, 1.4)) / (1 - rho));
    map.set(n.id, { rate: Math.round(r), rho, utilPct, waitMs, capTotal, overloaded: rho >= 0.98 });
  }
  return map;
}

export type Prescription = {
  id: string;
  nodeId: number;
  title: string;
  detail: string;
  impact: string;
  costPts: number;
  apply: (graph: EdGraph) => EdGraph;
};

export function diagnoseArchitecture(graph: EdGraph, rate: number, components: any[]): Prescription[] {
  const est = estimateFlow(graph, rate, components);
  const rx: Prescription[] = [];

  for (const n of graph.nodes) {
    if (isClientIndex(components, n.k)) continue;
    const info = est.get(n.id);
    if (!info) continue;
    if (info.utilPct >= 85) {
      const targetRep = Math.min(12, Math.max((n.rep || 1) + 1, Math.ceil((info.rate / Math.max(1, n.cap * 0.65)))));
      const addRep = targetRep - (n.rep || 1);
      if (addRep > 0) {
        const afterPct = Math.round((info.rate / Math.max(1, n.cap * targetRep)) * 100);
        const cost = addRep * Math.max(1, n.cpu || 2);
        rx.push({
          id: "rep-" + n.id,
          nodeId: n.id,
          title: `Tăng “${n.name}” lên ${targetRep} replica`,
          detail: `“${n.name}” dự tính tải ${info.utilPct}% — request đến nhanh hơn xử lý, hàng đợi tăng mãi.`,
          impact: `Tải còn khoảng ${afterPct}%, tốn thêm ${cost} điểm tài nguyên.`,
          costPts: cost,
          apply: (g) => ({
            ...g,
            nodes: g.nodes.map((x) => (x.id === n.id ? { ...x, rep: targetRep } : x)),
          }),
        });
      }
    }
  }

  // Suggest Cache if Database is overloaded and no Cache exists
  const db = graph.nodes.find((n) => components[n.k]?.icon === "Database");
  const hasCache = graph.nodes.some((n) => components[n.k]?.icon === "Cache");
  if (db && !hasCache) {
    const info = est.get(db.id);
    if (info && info.utilPct >= 60) {
      const cacheIdx = components.findIndex((c) => c.icon === "Cache");
      if (cacheIdx >= 0) {
        const c = components[cacheIdx];
        rx.push({
          id: "add-cache-" + db.id,
          nodeId: db.id,
          title: `Thêm bộ nhớ đệm (Cache) trước “${db.name}”`,
          detail: `Database đang chịu ${info.utilPct}% tải trực tiếp (${info.rate} req/s). Cache giúp giảm đọc lặp lại.`,
          impact: `Tải Database giảm khoảng 30–40%, tốn thêm ${c.cpu || 2} điểm tài nguyên.`,
          costPts: c.cpu || 2,
          apply: (g) => {
            const newId = 1 + Math.max(-1, ...g.nodes.map((x) => x.id));
            const cacheNode: EdNode = {
              id: newId,
              k: cacheIdx,
              x: db.x + 220,
              y: db.y,
              name: c.name || "Cache",
              cap: c.cap || 300,
              time: c.time || 3,
              rep: 1,
              queue: c.queue || 500,
              delay: c.delay || 1,
              cpu: c.cpu || 2,
              ram: c.ram || 4,
              dist: "Cố định",
            };
            const srcEdge = g.edges.find((e) => e.b === db.id);
            const nextEdges = srcEdge
              ? [
                  ...g.edges.map((e) => (e === srcEdge ? { ...e, w: 65 } : e)),
                  { a: srcEdge.a, b: newId, w: 35, policy: "Theo trọng số" },
                ]
              : g.edges;
            return { nodes: [...g.nodes, cacheNode], edges: nextEdges };
          },
        });
      }
    }
  }

  return rx;
}

function seededRand(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function runDetailedSim(
  graph: EdGraph,
  rate: number,
  components: any[],
  options: { duration?: number; targetP95?: number; targetComp?: number; version?: number; sheetName?: string; seed?: number } = {},
): SimResult {
  // TODO(BE): Remove 120s demo cap and mock generator once FastAPI + SimPy async worker exists.
  const safeRate = Number.isFinite(rate) ? Math.max(0, rate) : 0;
  const rawDur = Number.isFinite(options.duration) ? Number(options.duration) : 60;
  const duration = Math.max(10, Math.min(120, rawDur || 60));
  const targetP95 = Number.isFinite(options.targetP95) ? Math.max(1, Number(options.targetP95)) : 320;
  const targetComp = Number.isFinite(options.targetComp) ? Math.max(0, Math.min(100, Number(options.targetComp))) : 99;
  const seed = Number.isFinite(options.seed) ? Math.floor(Number(options.seed)) || 2027 : 2027;
  const rand = seededRand(seed + Math.round(safeRate * 13) + graph.nodes.length * 7);
  const est = estimateFlow(graph, safeRate, components);

  const workNodes = graph.nodes.filter((n) => !isClientIndex(components, n.k));
  const totalReq = Math.max(1, Math.round(safeRate * duration * 0.92));

  const nodeStats: SimNodeStat[] = workNodes.map((n) => {
    const info = est.get(n.id)!;
    const util = Math.min(100, info.utilPct);
    const over = Math.max(0, info.rho - 1);
    const qCap = Math.max(0, Number.isFinite(n.queue) && n.queue > 0 ? n.queue : 100);
    const svcTime = Math.max(1, Number.isFinite(n.time) && n.time > 0 ? n.time : 20);
    const avgWait = info.overloaded
      ? Math.round(Math.max(120, svcTime * (6 + over * 18) + (rand() - 0.5) * 40))
      : info.waitMs;
    const maxQueue = Math.max(0, Math.round(Math.min(qCap, info.overloaded ? Math.max(40, qCap * 0.95) : info.rho * 18)));
    const avgQueue = Math.max(0, +(info.overloaded ? maxQueue * (0.78 + rand() * 0.16) : maxQueue * (0.1 + rand() * 0.25)).toFixed(1));
    const rejected = info.overloaded ? Math.round(totalReq * Math.min(0.45, over * 0.65 + 0.04)) : 0;
    return {
      id: n.id,
      k: n.k,
      name: n.name,
      util: info.overloaded ? 100 : util,
      avgWait,
      avgQueue,
      maxQueue,
      rejected,
      bottleneck: info.overloaded || util >= 85,
      rate: info.rate,
    };
  });

  nodeStats.sort((a, b) => b.util - a.util || b.avgWait - a.avgWait);

  const rejected = nodeStats.reduce((s, x) => s + x.rejected, 0);
  const cappedRej = Math.min(totalReq - 1, rejected);
  const doneReq = Math.max(0, totalReq - cappedRej);
  const completion = +((doneReq / totalReq) * 100).toFixed(1);
  const tput = +(doneReq / duration).toFixed(1);

  const baseLat = workNodes.reduce((s, n) => s + Math.max(0, Number.isFinite(n.time) ? n.time : 2), 0);
  const sumWait = nodeStats.reduce((s, x) => s + x.avgWait, 0);
  const avg = Math.max(10, Math.round(baseLat + sumWait * 0.92));
  const p95 = Math.round(avg * (nodeStats[0]?.bottleneck ? 1.28 : 1.55));
  const ci = Math.max(4, Math.round(avg * 0.11));
  const timedOut = nodeStats[0]?.bottleneck ? Math.round(cappedRej * 0.08) : 0;
  const passed = p95 <= targetP95 && completion >= targetComp;

  // Build 16 histogram bins
  const binCount = 16;
  const maxMs = Math.max(targetP95 * 1.3, p95 * 1.25, 250);
  const center = avg / maxMs;
  const spread = 0.16;
  const histogram = Array.from({ length: binCount }, (_, i) => {
    const frac = (i + 0.5) / binCount;
    const bell = Math.exp(-Math.pow((frac - center) / spread, 2));
    const count = Math.round(bell * (doneReq * 0.22) * (0.85 + rand() * 0.3));
    return { label: String(Math.round(((i + 1) / binCount) * maxMs)), count };
  });

  // Build time series (20 points across duration)
  const pts = 24;
  const p95Series = Array.from({ length: pts }, (_, i) => {
    const t = Math.round(((i + 1) / pts) * duration);
    const ramp = i < 2 ? 0.35 + i * 0.3 : 1;
    const v = Math.max(15, Math.round(p95 * ramp * (0.82 + rand() * 0.34)));
    return { t, v };
  });
  const flowSeries = Array.from({ length: pts }, (_, i) => {
    const t = Math.round(((i + 1) / pts) * duration);
    const ok = Math.max(0, Math.round(tput * (0.82 + rand() * 0.32)));
    const fail = cappedRej > 0 ? Math.max(0, Math.round((cappedRej / duration) * (0.3 + rand() * 1.5))) : 0;
    return { t, ok, fail };
  });

  return {
    id: "RUN-" + Date.now().toString(36).toUpperCase(),
    version: options.version || 1,
    sheetName: options.sheetName || "Sheet 1",
    duration,
    at: new Date().toISOString(),
    rate: safeRate,
    seed,
    p95,
    avg,
    ci,
    completion,
    tput,
    doneReq,
    totalReq,
    rejected: cappedRej,
    timedOut,
    inFlight: 0,
    targetP95,
    targetComp,
    passed,
    nodeStats,
    histogram,
    p95Series,
    flowSeries,
    graph: structuredClone(graph),
    resourcePts: resourcePoints(graph),
  };
}

export function findBreakingPoint(graph: EdGraph, components: any[], targetP95 = 320, targetComp = 99) {
  if (!graph?.nodes?.some((n) => !isClientIndex(components, n.k))) return 0;
  let maxSafe = 0;
  for (let r = 20; r <= 1200; r += 20) {
    const res = runDetailedSim(graph, r, components, { targetP95, targetComp });
    if (res.passed) maxSafe = r;
    else break;
  }
  return maxSafe;
}

export function fmtLat(ms: number) {
  return ms >= 1000 ? (ms / 1000).toFixed(2) + " s" : ms + " ms";
}

function makeNode(components: any[], iconOrIdx: string | number, id: number, x: number, y: number, override: Partial<EdNode> = {}): EdNode {
  const k = typeof iconOrIdx === "number" ? iconOrIdx : Math.max(0, components.findIndex((c) => c.icon === iconOrIdx || c.name === iconOrIdx));
  const c = components[k] || components[0] || { name: "Component", cap: 100, time: 20, queue: 500, delay: 2, cpu: 2, ram: 4 };
  return {
    id,
    k,
    x,
    y,
    name: override.name || c.name,
    cap: override.cap ?? c.cap ?? 100,
    time: override.time ?? c.time ?? 20,
    rep: override.rep ?? 1,
    queue: override.queue ?? c.queue ?? 500,
    delay: override.delay ?? c.delay ?? 2,
    cpu: override.cpu ?? c.cpu ?? 2,
    ram: override.ram ?? c.ram ?? 4,
    dist: override.dist || "Cố định",
  };
}

export const sheetTemplates = [
  {
    id: "blank",
    title: "Sheet trống",
    desc: "Tự vẽ từ đầu.",
    preview: [] as string[],
    build: (): EdGraph => ({ nodes: [], edges: [] }),
  },
  {
    id: "monolith",
    title: "Nguyên khối (Monolith)",
    desc: "Một ứng dụng làm hết việc, đơn giản nhất để bắt đầu.",
    preview: ["Người dùng", "App nguyên khối", "Database"],
    build: (components: any[]): EdGraph => ({
      nodes: [
        makeNode(components, "Web Client", 0, -250, 0, { name: "Người dùng", cap: 1000, time: 0, cpu: 1 }),
        makeNode(components, "Application Server", 1, 0, 0, { name: "App nguyên khối", cap: 115, time: 70, rep: 1, cpu: 4 }),
        makeNode(components, "Database", 2, 250, 0, { name: "Database", cap: 250, time: 40, rep: 1, cpu: 4 }),
      ],
      edges: [
        { a: 0, b: 1, w: 100, policy: "Theo trọng số" },
        { a: 1, b: 2, w: 100, policy: "Theo trọng số" },
      ],
    }),
  },
  {
    id: "three-tier",
    title: "Ba tầng (Three-tier)",
    desc: "Web → Application → Database, tách rõ trách nhiệm.",
    preview: ["Người dùng", "Web Server", "App Server", "Database"],
    build: (components: any[]): EdGraph => ({
      nodes: [
        makeNode(components, "Web Client", 0, -340, 0, { name: "Người dùng", cap: 1000, time: 0, cpu: 1 }),
        makeNode(components, "Load Balancer", 1, -110, 0, { name: "Web Server", cap: 400, time: 4, rep: 1, cpu: 2 }),
        makeNode(components, "Application Server", 2, 120, 0, { name: "App Server", cap: 180, time: 30, rep: 2, cpu: 2 }),
        makeNode(components, "Database", 3, 350, 0, { name: "Database", cap: 220, time: 20, rep: 1, cpu: 4 }),
      ],
      edges: [
        { a: 0, b: 1, w: 100, policy: "Theo trọng số" },
        { a: 1, b: 2, w: 100, policy: "Theo trọng số" },
        { a: 2, b: 3, w: 100, policy: "Theo trọng số" },
      ],
    }),
  },
  {
    id: "microservices",
    title: "Microservices đơn giản",
    desc: "Gateway chia việc cho nhiều dịch vụ chuyên trách.",
    preview: ["Người dùng", "API Gateway", "3 dịch vụ", "3 DB"],
    build: (components: any[]): EdGraph => ({
      nodes: [
        makeNode(components, "Web Client", 0, -405, 0, { name: "Người dùng", cap: 1000, time: 0, cpu: 1 }),
        makeNode(components, "API Gateway", 1, -155, 0, { name: "API Gateway", cap: 500, time: 3, rep: 1, cpu: 2 }),
        makeNode(components, "Application Server", 2, 130, -142, { name: "Dịch vụ Sản phẩm", cap: 180, time: 45, rep: 1, cpu: 2 }),
        makeNode(components, "Application Server", 3, 130, 0, { name: "Dịch vụ Đơn hàng", cap: 180, time: 80, rep: 1, cpu: 2 }),
        makeNode(components, "Application Server", 4, 130, 142, { name: "Dịch vụ Tài khoản", cap: 180, time: 35, rep: 1, cpu: 2 }),
        makeNode(components, "Database", 5, 410, -142, { name: "DB Sản phẩm", cap: 250, time: 40, rep: 1, cpu: 2 }),
        makeNode(components, "Database", 6, 410, 0, { name: "DB Đơn hàng", cap: 250, time: 40, rep: 1, cpu: 2 }),
        makeNode(components, "Database", 7, 410, 142, { name: "DB Tài khoản", cap: 250, time: 40, rep: 1, cpu: 2 }),
      ],
      edges: [
        { a: 0, b: 1, w: 100, policy: "Theo trọng số" },
        { a: 1, b: 2, w: 50, policy: "Theo trọng số" },
        { a: 1, b: 3, w: 30, policy: "Theo trọng số" },
        { a: 1, b: 4, w: 20, policy: "Theo trọng số" },
        { a: 2, b: 5, w: 100, policy: "Theo trọng số" },
        { a: 3, b: 6, w: 100, policy: "Theo trọng số" },
        { a: 4, b: 7, w: 100, policy: "Theo trọng số" },
      ],
    }),
  },
  {
    id: "scale-cache",
    title: "Mở rộng ngang + Cache",
    desc: "Cân bằng tải chia cho nhiều App kèm Redis Cache.",
    preview: ["Người dùng", "LB", "App A/B", "Cache", "DB"],
    build: (components: any[]): EdGraph => ({
      nodes: [
        makeNode(components, "Web Client", 0, -400, 0, { name: "Người dùng", cap: 1000, time: 0, cpu: 1 }),
        makeNode(components, "Load Balancer", 1, -200, 0, { name: "Cân bằng tải", cap: 600, time: 2, rep: 1, cpu: 2 }),
        makeNode(components, "Application Server", 2, 0, -85, { name: "App A", cap: 160, time: 25, rep: 2, cpu: 2 }),
        makeNode(components, "Application Server", 3, 0, 85, { name: "App B", cap: 160, time: 25, rep: 2, cpu: 2 }),
        makeNode(components, "Cache", 4, 210, 0, { name: "Redis Cache", cap: 400, time: 3, rep: 1, cpu: 2 }),
        makeNode(components, "Database", 5, 400, 0, { name: "Database", cap: 240, time: 20, rep: 1, cpu: 4 }),
      ],
      edges: [
        { a: 0, b: 1, w: 100, policy: "Theo trọng số" },
        { a: 1, b: 2, w: 50, policy: "Theo trọng số" },
        { a: 1, b: 3, w: 50, policy: "Theo trọng số" },
        { a: 2, b: 4, w: 100, policy: "Theo trọng số" },
        { a: 3, b: 4, w: 100, policy: "Theo trọng số" },
        { a: 4, b: 5, w: 100, policy: "Theo trọng số" },
      ],
    }),
  },
];

export const quickSentences = [
  "Nhóm chọn thêm cache vì dữ liệu được đọc lặp lại nhiều, giúp giảm tải cho Database.",
  "Nhóm dùng cân bằng tải để chia request, tránh một máy bị quá tải.",
  "Tăng replica giúp giảm thời gian chờ nhưng tốn thêm tài nguyên; đây là đánh đổi nhóm chấp nhận.",
  "Nếu lưu lượng tăng gấp đôi, nhóm dự kiến Database sẽ là điểm cần mở rộng tiếp theo.",
  "Kết quả là ước tính từ mô hình; khi triển khai thật cần đo lại.",
];

export function parseReportBlocks(raw?: string): ReportBlock[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
  } catch {}
  return [{ id: "b-0", type: "paragraph", text: raw }];
}

export function generateAutoReport(title: string, sheetName: string, sim: SimResult | null, rate: number): ReportBlock[] {
  const worst = sim?.nodeStats[0];
  const uid = () => "b-" + Math.random().toString(36).slice(2, 8);
  return [
    { id: uid(), type: "heading", text: `Báo cáo thiết kế – ${title}` },
    {
      id: uid(),
      type: "paragraph",
      text: `Mục tiêu: chịu được ${rate} request/giây trong giờ cao điểm, p95 không quá ${sim?.targetP95 ?? 320} ms. Nhóm thực hiện phương án “${sheetName}” để làm mốc phân tích.`,
    },
    { id: uid(), type: "diagram", text: `Sơ đồ: ${sheetName}` },
    { id: uid(), type: "metrics" },
    {
      id: uid(),
      type: "bottleneck",
      text: worst
        ? `Nút nghẽn là “${worst.name}” với mức bận ${worst.util}%, hàng đợi lớn nhất ${worst.maxQueue} request, thời gian chờ trung bình ${worst.avgWait} ms.`
        : "Chưa phát hiện nút nghẽn nghiêm trọng.",
    },
    { id: uid(), type: "compare" },
  ];
}

export function blocksToMarkdown(blocks: ReportBlock[], sheetName: string, sim: SimResult | null) {
  return blocks
    .map((b) => {
      if (b.type === "heading") return `## ${b.text || "Mục mới"}`;
      if (b.type === "paragraph") return b.text || "";
      if (b.type === "diagram") return `> ${b.text || `Sơ đồ: ${sheetName}`}`;
      if (b.type === "metrics")
        return sim
          ? `| p95 | Hoàn tất | Thông lượng |\n| --- | --- | --- |\n| ${fmtLat(sim.p95)} | ${sim.completion}% | ${sim.tput}/s |`
          : "_Chưa có số liệu mô phỏng._";
      if (b.type === "bottleneck") return b.text || "";
      if (b.type === "compare")
        return sim
          ? `| Phương án | p95 | Hoàn tất | Điểm TN |\n| --- | --- | --- | --- |\n| ${sheetName} | ${fmtLat(sim.p95)} | ${sim.completion}% | ${sim.resourcePts} |`
          : "";
      return "";
    })
    .filter(Boolean)
    .join("\n\n");
}
