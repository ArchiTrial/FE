import { useState } from "react";
import { Grid, EditorForm, Confirm, csv, date } from "@/features/admin/shared";
import "@/features/admin/admin.css";
import { taskView, submissionsOf, total } from "./records";
import { statusOf } from "./SubmissionFlow";
import { sample } from "./Review";
import { seed } from "./Groups";

const ALL = "Toàn lớp", LIVE = "Đã công bố";

export function Announcements({ data, update, code, canEdit = false, groups = [] }) {
  const [form, setForm] = useState<any>(null), [del, setDel] = useState<any>(null);
  const notices = data.notices || [];
  const mine = data.groups.find((id) => ({ ...seed[id], ...data.groupMeta?.[id] }).members?.includes("@me"));
  const rows = notices.filter((n) => n.code === code && (canEdit || (n.status === LIVE && new Date(n.at) <= new Date() && [ALL, mine].includes(n.target))));
  const save = (v) => {
    const n = { ...v, id: v.id || "TB" + Date.now(), code };
    update({ notices: v.id ? notices.map((x) => (x.id === v.id ? n : x)) : [n, ...notices] });
    setForm(null);
  };
  const now = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  return (
    <div className="stack">
      {canEdit && <button className="primary" onClick={() => setForm({ title: "", body: "", target: ALL, status: "Nháp", at: now })}>Tạo thông báo</button>}
      {!rows.length && <p>Chưa có thông báo.</p>}
      {rows.map((n) => (
        <div className="box" key={n.id}>
          <strong>{n.title}</strong>
          <p>{n.body}</p>
          <small>{n.target}, {date(n.at)}{canEdit && ", " + (n.status === LIVE && new Date(n.at) > new Date() ? "Đã lên lịch" : n.status)}</small>
          {canEdit && <div className="row"><button onClick={() => setForm(n)}>Sửa</button><button className="danger" onClick={() => setDel(n)}>Xóa</button></div>}
        </div>
      ))}
      {form && <EditorForm title="Thông báo" initial={form} close={() => setForm(null)} save={save} schema={[["title", "Tiêu đề"], ["body", "Nội dung", "area"], ["target", "Gửi đến", [ALL, ...groups]], ["status", "Trạng thái", ["Nháp", LIVE]], ["at", "Thời điểm đăng", "datetime-local"]]} />}
      {del && <Confirm title="Xóa thông báo" close={() => setDel(null)} ok={() => { update({ notices: notices.filter((x) => x.id !== del.id) }); setDel(null); }}>Xóa “{del.title}”?</Confirm>}
    </div>
  );
}

export function Ranking({ data, update, role, classes = [], account }: any) {
  const cfg = { published: false, type: "Hiệu năng", min: 95, maxP95: 0, code: "", tie: "done", w: 100, noLate: false, task: data.assignments[0], ...data.ranking };
  const set = (p) => update({ ranking: { ...cfg, ...p } });
  const academic = cfg.type === "Học thuật";
  const myClassCodes = new Set(classes.map((c) => c[0]));
  const TIE = {
    done: ["Hoàn tất cao hơn", (x, y) => y.done - x.done],
    score: ["Điểm cao hơn", (x, y) => (y.score ?? -1) - (x.score ?? -1)],
    early: ["Nộp sớm hơn", (x, y) => +new Date(x.at) - +new Date(y.at) || 0],
  };
  const codeOf = (gid) => ({ ...seed[gid], ...data.groupMeta?.[gid] }).classCode || "SE1845";
  const teams = data.units.filter((u) => u.gid);
  const all = teams
    .filter((u) => (!cfg.code || codeOf(u.gid) === cfg.code) && (role === 1 || !myClassCodes.size || myClassCodes.has(codeOf(u.gid))))
    .map((u) => {
      const id = u.gid, s = taskView(u.record, cfg.task);
      const pickedId = s.snapshots.find((x) => x.selectedForPerformance)?.id;
      const x = (!academic && pickedId ? s.snapshots.find((y) => y.id === pickedId) : null) || s.snapshots.at(-1);
      if (!x) return { id, why: u.gone ? "Đã giải thể" : "Chưa nộp bài" };
      const good = x.run === sample.run, score = total(s);
      const p95 = x.metrics?.p95 ?? (good ? 246 : 325), done = x.metrics?.completion ?? (good ? 98.3 : 90.8);
      const why = [
        u.gone && "Đã giải thể",
        !academic && !x.verified && !x.demo && "Chưa xác minh bài thi",
        done < cfg.min && "Tỷ lệ hoàn tất thấp",
        cfg.maxP95 > 0 && p95 > cfg.maxP95 && "P95 vượt ngưỡng",
        cfg.noLate && x.late && "Nộp muộn",
        academic && score === null && "Chưa công bố điểm",
      ].filter(Boolean).join(", ");
      const prev = s.snapshots.at(-2)?.metrics?.p95;
      return { id, code: codeOf(id), design: x.design, p95, done, score, tp: x.metrics?.tput ?? "—", gain: prev ? prev - p95 : null, at: x.at || "", verified: !!x.verified || !!x.demo, why };
    });
  const eligible = all.filter((r: any) => !r.why);
  const best = Math.min(...eligible.map((r: any) => r.p95), Infinity);
  const scored = eligible.map((r: any) => ({ ...r, perf: Math.round(cfg.w * (best / Math.max(1, r.p95)) + ((100 - cfg.w) * r.done) / 100) }));
  const isBetter = (a, b) => (academic ? b.score > a.score : b.perf > a.perf);
  const rows = scored
    .map((r) => ({ ...r, rank: 1 + scored.filter((other) => isBetter(r, other)).length }))
    .sort((a, b) => a.rank - b.rank || String(a.id).localeCompare(String(b.id), "vi"));
  const out = all.filter((r) => r.why);
  const isStudent = role === 0;
  // Student always reads the immutable published snapshot (never live unsaved rule edits).
  const snap = cfg.publishedSnapshot;
  const studentRows = snap
    ? (snap.rows || []).filter((r) => !myClassCodes.size || myClassCodes.has(r.code || codeOf(r.id)))
    : rows;
  const displayRows = isStudent ? studentRows : rows;
  const displayType = isStudent && snap ? snap.type : cfg.type;
  const displayTask = isStudent && snap ? snap.task : cfg.task;
  const cells = (r) =>
    isStudent
      ? [r.rank, r.id]
      : [r.rank, r.id, r.design, r.p95 + " ms", r.done + "%", r.score ?? "—", r.tp, r.gain === null ? "—" : (r.gain > 0 ? "+" : "") + r.gain + " ms", r.perf];
  const heads = isStudent
    ? "Hạng|Nhóm"
    : "Hạng|Nhóm|Thiết kế|P95|Hoàn tất|Điểm|Thông lượng|Cải thiện P95|Điểm hiệu năng";
  const publishSnapshot = () => {
    set({
      published: true,
      publishedSnapshot: {
        type: cfg.type,
        task: cfg.task,
        code: cfg.code,
        min: cfg.min,
        maxP95: cfg.maxP95,
        w: cfg.w,
        noLate: cfg.noLate,
        rows: rows.map((r) => ({ rank: r.rank, id: r.id, code: r.code })),
        publishedAt: new Date().toISOString(),
        publishedBy: account?.name || "Giảng viên",
      },
    });
  };
  return (
    <div className="ad ad-grid">
      <h1>Bảng xếp hạng</h1>
      {role === 1 && (
        <>
          <div className="row flex-wrap">
            <label>Lớp<select value={cfg.code} onChange={(e) => set({ code: e.target.value })}><option value="">Tất cả</option>{[...new Set<string>(teams.map((u) => codeOf(u.gid)))].map((c) => <option key={c}>{c}</option>)}</select></label>
            <label>Bài tập<select value={cfg.task} onChange={(e) => set({ task: e.target.value })}>{data.assignments.map((t) => <option key={t}>{t}</option>)}</select></label>
            <label>Loại<select value={cfg.type} onChange={(e) => set({ type: e.target.value })}><option>Hiệu năng</option><option>Học thuật</option></select></label>
            <label>Tỷ lệ hoàn tất tối thiểu (%)<input type="number" min={0} max={100} value={cfg.min} onChange={(e) => set({ min: +e.target.value })} /></label>
            <label>P95 tối đa (ms, 0 = không giới hạn)<input type="number" min={0} value={cfg.maxP95} onChange={(e) => set({ maxP95: +e.target.value })} /></label>
            <label>Trọng số P95 (%), còn lại là hoàn tất<input type="number" min={0} max={100} value={cfg.w} onChange={(e) => set({ w: Math.min(100, Math.max(0, +e.target.value)) })} /></label>
            <label>Thứ tự hiển thị khi đồng hạng<select value={cfg.tie} onChange={(e) => set({ tie: e.target.value })}>{Object.entries(TIE).map(([k, [label]]: any) => <option key={k} value={k}>{label}</option>)}</select></label>
            <label><input type="checkbox" checked={cfg.noLate} onChange={(e) => set({ noLate: e.target.checked })} /> Loại bài nộp muộn</label>
            <button className="primary" onClick={publishSnapshot}>
              {cfg.published ? "Cập nhật bản công bố" : "Công bố bản xếp hạng"}
            </button>
            {cfg.published && (
              <button onClick={() => set({ published: false })}>Ẩn bảng xếp hạng</button>
            )}
            <button onClick={() => csv("xep-hang", [heads.split("|"), ...rows.map(cells)])}>Xuất CSV</button>
          </div>
          <p className="muted">
            {cfg.published && snap
              ? `Đang xem trước (preview). Bản sinh viên đang thấy được công bố lúc ${date(snap.publishedAt)} bởi ${snap.publishedBy}. Nhấn “Cập nhật bản công bố” để áp dụng thay đổi mới.`
              : "Chế độ xem trước (preview). Thay đổi quy tắc sẽ không hiển thị với sinh viên cho tới khi nhấn “Công bố bản xếp hạng”."}
          </p>
        </>
      )}
      {role === 1 || cfg.published ? (
        <>
          <p>
            {displayType}: {displayTask}.{" "}
            {isStudent
              ? "Chỉ hiển thị mã nhóm và thứ hạng để bảo vệ quyền riêng tư của lớp (áp dụng đồng hạng khi bằng điểm/chỉ số)."
              : "Số đo lấy từ dữ liệu mô phỏng (chỉ bài đã xác minh mới vào bảng hiệu năng)."}
          </p>
          <Grid rows={displayRows} heads={heads} search={(r) => r.id} cells={cells} />
          {role === 1 && out.length > 0 && (
            <>
              <h2>Chưa đủ điều kiện</h2>
              <Grid rows={out} heads="Nhóm|Lý do" cells={(r) => [r.id, r.why]} />
            </>
          )}
        </>
      ) : (
        <p>Giảng viên chưa công bố bảng xếp hạng.</p>
      )}
    </div>
  );
}
