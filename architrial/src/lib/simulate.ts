// TODO(BE): Replace deterministic queueing approximation with FastAPI + SimPy simulation engine.
export function simulate(graph: any, rate: number) {
  const safeRate = Number.isFinite(rate) ? Math.max(0, rate) : 0;
  const { nodes = [], edges = [] } = graph || {};
  const flow = new Map<any, number>(
    nodes.map((n) => [n.id, edges.some((e) => e.b === n.id) ? 0 : 1]),
  );
  for (let pass = 0; pass < nodes.length; pass++)
    for (const n of nodes) {
      const inbound = edges.filter((e) => e.b === n.id);
      if (inbound.length)
        flow.set(
          n.id,
          Math.min(
            1,
            inbound.reduce((s, e) => s + ((flow.get(e.a) || 0) * Math.max(0, e.w ?? 100)) / 100, 0),
          ),
        );
    }
  const load = nodes.map((n) => {
    const cap = Math.max(
      1,
      (Number.isFinite(n.cap) ? n.cap : 1) * Math.max(1, n.rep || n.replicas || n.count || 1),
    );
    return { n, f: flow.get(n.id)!, u: (safeRate * flow.get(n.id)!) / cap };
  });
  const worst = load.reduce((a, b) => (b.u > a.u ? b : a), load[0]);
  const avg = Math.max(
    0,
    Math.round(
      load.reduce((s, x) => s + (x.f * Math.max(0, x.n.time || 2)) / (1 - Math.min(x.u, 0.95)), 0),
    ),
  );
  const completion = +(Math.min(1, 1 / Math.max(worst?.u || 0, 1e-6)) * 100).toFixed(1);
  return {
    avg,
    p95: Math.round(avg * 1.9),
    p99: Math.round(avg * 2.8),
    tput: Math.round((safeRate * completion) / 100),
    completion,
    queue: Math.max(0, Math.round(safeRate * ((worst?.u || 0) - 0.7))),
    cpu: Math.max(0, Math.min(100, Math.round((worst?.u || 0) * 100))),
    ram: Math.max(0, Math.min(100, Math.round(30 + (worst?.u || 0) * 50))),
    bottleneck: worst?.n.name || "—",
  };
}
