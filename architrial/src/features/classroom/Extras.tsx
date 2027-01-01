import { useState } from "react";
import { Grid, EditorForm, Confirm, csv, date } from "@/components/DataGrid";
import "@/features/admin/admin.css";
import { taskView, total } from "./records";
import { sample } from "./Review";
import { seed } from "./Groups";

const ALL = "Toàn lớp",
  LIVE = "Đã công bố";

export function Announcements({ data, update, code, canEdit = false, groups = [] }) {
  const [form, setForm] = useState<any>(null),
    [del, setDel] = useState<any>(null);
  const notices = data.notices || [];
  const mine = data.groups.find((id) => {
    const g = { ...seed[id], ...data.groupMeta?.[id] };
    return (
      (g.classCode || "SE1845") === code && g.status !== "Đã giải thể" && g.members?.includes("@me")
    );
  });
  const rows = notices.filter(
    (n) =>
      n.code === code &&
      (canEdit ||
        (n.status === LIVE && new Date(n.at) <= new Date() && [ALL, mine].includes(n.target))),
  );
  const save = (v) => {
    const n = { ...v, id: v.id || "TB" + Date.now(), code };
    update({ notices: v.id ? notices.map((x) => (x.id === v.id ? n : x)) : [n, ...notices] });
    setForm(null);
  };
  const now = new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
  return (
    <div className="stack">
      {canEdit && (
        <button
          className="primary"
          onClick={() => setForm({ title: "", body: "", target: ALL, status: LIVE, at: now })}
        >
          Gửi thông báo
        </button>
      )}
      {!rows.length && <p>Chưa có thông báo.</p>}
      {rows.map((n) => (
        <div className="box" key={n.id}>
          <strong>{n.title}</strong>
          <p>{n.body}</p>
          <small>
            {n.target}, {date(n.at)}
            {canEdit &&
              ", " + (n.status === LIVE && new Date(n.at) > new Date() ? "Đã lên lịch" : n.status)}
          </small>
          {canEdit && (
            <div className="row">
              {n.status !== LIVE && (
                <button className="primary" onClick={() => save({ ...n, status: LIVE })}>
                  Công bố
                </button>
              )}
              <button onClick={() => setForm(n)}>Sửa</button>
              <button className="danger" onClick={() => setDel(n)}>
                Xóa
              </button>
            </div>
          )}
        </div>
      ))}
      {form && (
        <EditorForm
          title="Thông báo"
          initial={form}
          close={() => setForm(null)}
          save={save}
          schema={[
            ["title", "Tiêu đề"],
            ["body", "Nội dung", "area"],
            ["target", "Gửi đến", [ALL, ...groups]],
            ["status", "Trạng thái", ["Nháp", LIVE]],
            ["at", "Thời điểm đăng", "datetime-local"],
          ]}
        />
      )}
      {del && (
        <Confirm
          title="Xóa thông báo"
          close={() => setDel(null)}
          ok={() => {
            update({ notices: notices.filter((x) => x.id !== del.id) });
            setDel(null);
          }}
        >
          Xóa “{del.title}”?
        </Confirm>
      )}
    </div>
  );
}

export function Ranking({ data, update, role, classes = [], account }: any) {
  const defaultCfg = {
    type: "Hiệu năng",
    min: 95,
    maxP95: 0,
    code: "",
    tie: "done",
    w: 100,
    noLate: false,
    task: data.assignments[0] || "",
  };
  const rawRanking = data.ranking || {};
  const allSnapshots: Record<string, any> =
    rawRanking.snapshots ||
    (rawRanking.publishedSnapshot
      ? {
          [`${rawRanking.code || "ALL"}|${rawRanking.task || defaultCfg.task}|${rawRanking.type || defaultCfg.type}`]:
            { ...rawRanking.publishedSnapshot, published: !!rawRanking.published },
        }
      : {});
  const cfg = {
    ...defaultCfg,
    ...rawRanking,
    task: data.assignments.includes(rawRanking.task) ? rawRanking.task : defaultCfg.task,
  };
  const snapKey = `${cfg.code || "ALL"}|${cfg.task}|${cfg.type}`;
  const currentSnap = allSnapshots[snapKey];
  const isStudent = role === 0;
  const myClassCodes = new Set(classes.map((c) => c[0]));
  const codeOf = (gid) => ({ ...seed[gid], ...data.groupMeta?.[gid] }).classCode || "SE1845";
  const teams = data.units.filter((u) => u.gid);
  const classOptions = [...new Set<string>(teams.map((u) => codeOf(u.gid)))];
  const publishedForStudent =
    isStudent && !myClassCodes.size
      ? []
      : Object.entries(allSnapshots).filter(
          ([, s]: any) =>
            s?.published &&
            (s.code
              ? myClassCodes.has(s.code)
              : s.classCodes?.length
                ? s.classCodes.some((c) => myClassCodes.has(c))
                : !isStudent),
        );
  const [studentPick, setStudentPick] = useState("");
  const activeStudentKey = publishedForStudent.some(([k]) => k === studentPick)
    ? studentPick
    : publishedForStudent[0]?.[0] || "";
  const activeStudentSnap = activeStudentKey ? allSnapshots[activeStudentKey] : null;
  const set = (p) => update({ ranking: { ...rawRanking, ...cfg, ...p, snapshots: allSnapshots } });
  const academic = cfg.type === "Học thuật";
  const TIE = {
    done: ["Hoàn tất cao hơn", (x, y) => y.done - x.done],
    score: ["Điểm cao hơn", (x, y) => (y.score ?? -1) - (x.score ?? -1)],
    early: ["Nộp sớm hơn", (x, y) => (+new Date(x.at) || 0) - (+new Date(y.at) || 0)],
  };
  const minDone = Number.isFinite(+cfg.min) ? Math.max(0, Math.min(100, +cfg.min)) : 95;
  const maxP95 = Number.isFinite(+cfg.maxP95) ? Math.max(0, +cfg.maxP95) : 0;
  const wP95 = Number.isFinite(+cfg.w) ? Math.max(0, Math.min(100, +cfg.w)) : 100;
  const all = teams
    .filter(
      (u) =>
        (!cfg.code || codeOf(u.gid) === cfg.code) &&
        (role === 2 || myClassCodes.has(codeOf(u.gid))),
    )
    .map((u) => {
      const id = u.gid,
        s = taskView(u.record, cfg.task);
      const pickedId = s.snapshots.find((x) => x.selectedForPerformance)?.id;
      const x =
        (!academic && pickedId ? s.snapshots.find((y) => y.id === pickedId) : null) ||
        s.snapshots.at(-1);
      if (!x) return { id, why: u.gone ? "Đã giải thể" : "Chưa nộp bài" };
      const good = x.run === sample.run,
        score = total(s);
      const p95 = x.metrics?.p95 ?? (good ? 246 : 325),
        done = x.metrics?.completion ?? (good ? 98.3 : 90.8);
      const why = [
        u.gone && "Đã giải thể",
        !academic && !x.verified && !x.demo && "Chưa xác minh bài thi",
        done < minDone && "Tỷ lệ hoàn tất thấp",
        maxP95 > 0 && p95 > maxP95 && "P95 vượt ngưỡng",
        cfg.noLate && x.late && "Nộp muộn",
        academic && score === null && "Chưa công bố điểm",
      ]
        .filter(Boolean)
        .join(", ");
      const curIdx = s.snapshots.indexOf(x);
      const prevSame =
        curIdx > 0
          ? [...s.snapshots.slice(0, curIdx)]
              .reverse()
              .find(
                (ps) =>
                  ps.metrics?.p95 !== undefined &&
                  (ps.metrics?.rate ?? ps.rate) === (x.metrics?.rate ?? x.rate),
              )
          : undefined;
      const prev = prevSame?.metrics?.p95;
      return {
        id,
        code: codeOf(id),
        design: x.design,
        p95,
        done,
        score,
        tp: x.metrics?.tput ?? "—",
        gain: prev ? prev - p95 : null,
        at: x.at || "",
        verified: !!x.verified || !!x.demo,
        why,
      };
    });
  const eligible = all.filter((r: any) => !r.why);
  const best = Math.min(...eligible.map((r: any) => r.p95), Infinity);
  const scored = eligible.map((r: any) => ({
    ...r,
    perf: Math.round(wP95 * (best / Math.max(1, r.p95)) + ((100 - wP95) * r.done) / 100),
  }));
  const isBetter = (a, b) => (academic ? b.score > a.score : b.perf > a.perf);
  const tieFn = (TIE[cfg.tie] || TIE.done)[1];
  const rows = scored
    .map((r) => ({ ...r, rank: 1 + scored.filter((other) => isBetter(r, other)).length }))
    .sort(
      (a, b) => a.rank - b.rank || tieFn(a, b) || String(a.id).localeCompare(String(b.id), "vi"),
    );
  const out = all.filter((r) => r.why);
  const studentRows = activeStudentSnap
    ? (activeStudentSnap.rows || []).filter(
        (r) => !myClassCodes.size || myClassCodes.has(r.code || codeOf(r.id)),
      )
    : [];
  const displayRows = isStudent ? studentRows : rows;
  const displayType = isStudent && activeStudentSnap ? activeStudentSnap.type : cfg.type;
  const displayTask = isStudent && activeStudentSnap ? activeStudentSnap.task : cfg.task;
  const cells = (r) =>
    isStudent
      ? [r.rank, r.id]
      : [
          r.rank,
          r.id,
          r.design,
          r.p95 + " ms",
          r.done + "%",
          r.score ?? "—",
          r.tp,
          r.gain === null ? "—" : (r.gain > 0 ? "+" : "") + r.gain + " ms",
          r.perf,
        ];
  const heads = isStudent
    ? "Hạng|Nhóm"
    : "Hạng|Nhóm|Thiết kế|P95|Hoàn tất|Điểm|Thông lượng|Cải thiện P95|Điểm hiệu năng";
  const publishSnapshot = () => {
    const snapObj = {
      type: cfg.type,
      task: cfg.task,
      code: cfg.code,
      classCodes: cfg.code ? [cfg.code] : [...myClassCodes],
      min: cfg.min,
      maxP95: cfg.maxP95,
      w: cfg.w,
      tie: cfg.tie,
      noLate: cfg.noLate,
      rows: rows.map((r) => ({ rank: r.rank, id: r.id, code: r.code })),
      published: true,
      publishedAt: new Date().toISOString(),
      publishedBy: account?.name || "Giảng viên",
    };
    const nextSnaps = { ...allSnapshots, [snapKey]: snapObj };
    update({
      ranking: {
        ...rawRanking,
        ...cfg,
        published: Object.values(nextSnaps).some((x: any) => x?.published),
        publishedSnapshot: snapObj,
        snapshots: nextSnaps,
      },
    });
  };
  const hideSnapshot = () => {
    const nextSnaps = { ...allSnapshots, [snapKey]: { ...currentSnap, published: false } };
    update({
      ranking: {
        ...rawRanking,
        ...cfg,
        published: Object.values(nextSnaps).some((x: any) => x?.published),
        snapshots: nextSnaps,
      },
    });
  };
  return (
    <div className="ad ad-grid">
      <h1>Bảng xếp hạng</h1>
      {role === 1 && (
        <>
          <div className="row flex-wrap">
            <label>
              Lớp
              <select value={cfg.code} onChange={(e) => set({ code: e.target.value })}>
                <option value="">Tất cả lớp của tôi</option>
                {classOptions.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              Bài tập
              <select value={cfg.task} onChange={(e) => set({ task: e.target.value })}>
                {data.assignments.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            <label>
              Loại
              <select value={cfg.type} onChange={(e) => set({ type: e.target.value })}>
                <option>Hiệu năng</option>
                <option>Học thuật</option>
              </select>
            </label>
            <label>
              Tỷ lệ hoàn tất tối thiểu (%)
              <input
                type="number"
                min={0}
                max={100}
                value={cfg.min}
                onChange={(e) => set({ min: +e.target.value })}
              />
            </label>
            <label>
              P95 tối đa (ms, 0 = không giới hạn)
              <input
                type="number"
                min={0}
                value={cfg.maxP95}
                onChange={(e) => set({ maxP95: +e.target.value })}
              />
            </label>
            <label>
              Trọng số P95 (%), còn lại là hoàn tất
              <input
                type="number"
                min={0}
                max={100}
                value={cfg.w}
                onChange={(e) => set({ w: Math.min(100, Math.max(0, +e.target.value)) })}
              />
            </label>
            {!academic && (
              <label>
                Thứ tự hiển thị khi đồng hạng
                <select value={cfg.tie} onChange={(e) => set({ tie: e.target.value })}>
                  {Object.entries(TIE).map(([k, [label]]: any) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              <input
                type="checkbox"
                checked={cfg.noLate}
                onChange={(e) => set({ noLate: e.target.checked })}
              />{" "}
              Loại bài nộp muộn
            </label>
            <button className="primary" onClick={publishSnapshot}>
              {currentSnap?.published ? "Cập nhật bản công bố" : "Công bố bản xếp hạng"}
            </button>
            {currentSnap?.published && <button onClick={hideSnapshot}>Ẩn bảng xếp hạng này</button>}
            <button onClick={() => csv("xep-hang", [heads.split("|"), ...rows.map(cells)])}>
              Xuất CSV
            </button>
          </div>
          <p className="muted">
            {currentSnap?.published
              ? `Đang xem trước (preview) cho ${cfg.code || "tất cả lớp"} · ${cfg.task} (${cfg.type}). Bản SV thấy được công bố lúc ${date(currentSnap.publishedAt)} bởi ${currentSnap.publishedBy}.`
              : `Chế độ xem trước (preview) cho ${cfg.code || "tất cả lớp"} · ${cfg.task} (${cfg.type}). Thay đổi sẽ lưu riêng từng lớp/bài tập/loại và không hiển thị với SV cho tới khi nhấn “Công bố bản xếp hạng”.`}
          </p>
        </>
      )}
      {isStudent && publishedForStudent.length > 1 && (
        <label className="row flex-wrap">
          Bảng xếp hạng đã công bố
          <select value={activeStudentKey} onChange={(e) => setStudentPick(e.target.value)}>
            {publishedForStudent.map(([k, s]: any) => (
              <option
                key={k}
                value={k}
              >{`${s.code || "Tất cả lớp"} · ${s.task} (${s.type})`}</option>
            ))}
          </select>
        </label>
      )}
      {role === 1 || activeStudentSnap ? (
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
        <p>Giảng viên chưa công bố bảng xếp hạng cho lớp của bạn.</p>
      )}
    </div>
  );
}
