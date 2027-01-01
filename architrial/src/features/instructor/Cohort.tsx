import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  FileCheck2,
  Search,
  SlidersHorizontal,
  RotateCcw,
  X,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import { Badge } from "@/components/ui";
import Review from "@/features/classroom/Review";
import { statusOf } from "@/features/classroom/SubmissionFlow";
import { submissionsOf, total } from "@/features/classroom/records";
import { Grid, Flag, date } from "@/components/DataGrid";
import "@/features/admin/admin.css";

const STATUS = [
  "Chưa nộp",
  "Đã nộp",
  "Đã nộp lại",
  "Đang chấm",
  "Cần chỉnh sửa",
  "Đã chấm",
  "Đã công bố điểm",
];
const WAITING = ["Đã nộp", "Đã nộp lại", "Đang chấm"];

export default function Cohort(props) {
  const {
    page,
    data,
    role,
    go,
    notify,
    pick,
    classes = [],
    gradeOpened = false,
    setGradeOpened,
    submitFilter = {},
  } = props;
  const [query, setQuery] = useState("");
  const [classFilter, setClassFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState("at");
  const [sortDesc, setSortDesc] = useState(true);
  const [pop, setPop] = useState(false);
  const popRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!pop) return;
    const onDown = (e: MouseEvent) => {
      if (popRef.current && !popRef.current.contains(e.target as Node)) setPop(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPop(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [pop]);

  if (role === 1 && page === "grade" && !gradeOpened) {
    const classCodes = new Set<string>(classes.map((c) => c[0]));
    const classCodeOf = (u, task) =>
      (u.gid ? data.groupMeta?.[u.gid]?.classCode : undefined) ||
      (data.meta?.[task]?.classCode && data.meta?.[task]?.classCode !== "Tất cả lớp"
        ? data.meta[task].classCode
        : undefined) ||
      classes?.[0]?.[0] ||
      "SE1845";
    const cards = (data.units || [])
      .flatMap((u) =>
        submissionsOf(u.record).map((s) => {
          const last = s.snapshots.at(-1) || {};
          const code = classCodeOf(u, s.task);
          return {
            key: (u.gid || u.id) + "|" + s.task,
            unit: u.id,
            classCode: code,
            name: u.name + (last.demo ? " (mẫu)" : ""),
            task: s.task,
            at: last.at || "",
            attempts: s.snapshots.length,
            late: !!last.late,
            score: total(s),
            status: statusOf(s),
          };
        }),
      )
      .filter((c) => !classCodes.size || classCodes.has(c.classCode));
    const q = query.trim().toLowerCase();
    const filtered = cards
      .filter(
        (c) =>
          (classFilter === "ALL" || c.classCode === classFilter) &&
          (statusFilter === "ALL" || c.status === statusFilter) &&
          (!q || (c.task + " " + c.name + " " + c.classCode).toLowerCase().includes(q)),
      )
      .sort((a, b) => {
        const cmp = String(a[sortBy] ?? "").localeCompare(String(b[sortBy] ?? ""), "vi", {
          numeric: true,
        });
        return sortDesc ? -cmp : cmp;
      });
    const waitingCount = cards.filter((c) => WAITING.includes(c.status)).length;
    const chips: [string, string, () => void][] = [];
    if (classFilter !== "ALL")
      chips.push(["class", `Lớp: ${classFilter}`, () => setClassFilter("ALL")]);
    if (statusFilter !== "ALL")
      chips.push(["status", `Trạng thái: ${statusFilter}`, () => setStatusFilter("ALL")]);
    if (sortBy !== "at" || !sortDesc)
      chips.push([
        "sort",
        `Xếp theo: ${sortBy === "at" ? "Ngày nộp" : sortBy === "task" ? "Bài tập" : "Nhóm"} (${sortDesc ? "Giảm" : "Tăng"})`,
        () => {
          setSortBy("at");
          setSortDesc(true);
        },
      ]);
    const hasFilter = chips.length > 0 || !!q;

    return (
      <>
        <div>
          <h1>Chấm điểm</h1>
          <p>
            Chọn bài đã nộp từ các lớp phụ trách để mở giao diện chấm điểm ({cards.length} bài đã
            nộp
            {waitingCount ? ` · ${waitingCount} chờ chấm` : ""}).
          </p>
        </div>
        <div className="ad-toolbar">
          <div className="ad-tools">
            <label className="ad-search">
              <Search size={16} />
              <input
                type="search"
                aria-label="Tìm bài nộp"
                placeholder="Tìm theo tên bài tập, nhóm, mã lớp…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <div className="ad-popWrap" ref={popRef}>
              <button
                type="button"
                className={"ad-filterBtn " + (pop || chips.length ? "on" : "")}
                aria-expanded={pop}
                onClick={() => setPop((v) => !v)}
              >
                <SlidersHorizontal size={15} />
                <span>Bộ lọc & sắp xếp</span>
                {chips.length > 0 && <span className="ad-filterBadge">{chips.length}</span>}
              </button>
              {pop && (
                <div className="ad-popover" role="dialog" aria-label="Bộ lọc và sắp xếp">
                  <div className="ad-popSec">
                    <div className="ad-popTitle">Bộ lọc</div>
                    <div className="ad-popGrid">
                      <label>
                        Lớp
                        <select
                          value={classFilter}
                          onChange={(e) => setClassFilter(e.target.value)}
                        >
                          <option value="ALL">Tất cả</option>
                          {classes.map(([code, name]) => (
                            <option key={code} value={code}>
                              {code} · {name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Trạng thái
                        <select
                          value={statusFilter}
                          onChange={(e) => setStatusFilter(e.target.value)}
                        >
                          <option value="ALL">Tất cả</option>
                          {STATUS.filter((st) => st !== "Chưa nộp").map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  </div>
                  <div className="ad-popSec">
                    <div className="ad-popTitle">Sắp xếp</div>
                    <div className="ad-popSort">
                      <select
                        aria-label="Sắp xếp theo"
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value)}
                      >
                        <option value="at">Ngày nộp</option>
                        <option value="task">Tên bài tập</option>
                        <option value="name">Nhóm / sinh viên</option>
                      </select>
                      <div className="ad-dirGroup" role="group" aria-label="Chiều sắp xếp">
                        <button
                          type="button"
                          className={!sortDesc ? "active" : ""}
                          onClick={() => setSortDesc(false)}
                        >
                          <ArrowUp size={13} />
                          Tăng
                        </button>
                        <button
                          type="button"
                          className={sortDesc ? "active" : ""}
                          onClick={() => setSortDesc(true)}
                        >
                          <ArrowDown size={13} />
                          Giảm
                        </button>
                      </div>
                    </div>
                  </div>
                  <div className="ad-popFoot">
                    <button
                      type="button"
                      className="flat"
                      onClick={() => {
                        setClassFilter("ALL");
                        setStatusFilter("ALL");
                        setSortBy("at");
                        setSortDesc(true);
                      }}
                    >
                      <RotateCcw size={14} />
                      Đặt lại
                    </button>
                    <button type="button" className="primary" onClick={() => setPop(false)}>
                      Xong
                    </button>
                  </div>
                </div>
              )}
            </div>
            <span className="gradeCardCount">{filtered.length} bài</span>
          </div>
          {chips.length > 0 && (
            <div className="ad-chips">
              {chips.map(([k, label, rm]) => (
                <button type="button" key={k} className="ad-chip" onClick={rm}>
                  <span>{label}</span>
                  <X size={12} />
                </button>
              ))}
              <button
                type="button"
                className="ad-chipClear"
                onClick={() => {
                  setQuery("");
                  setClassFilter("ALL");
                  setStatusFilter("ALL");
                  setSortBy("at");
                  setSortDesc(true);
                }}
              >
                Xóa tất cả
              </button>
            </div>
          )}
        </div>
        {filtered.length ? (
          <div className="classCardGrid">
            {filtered.map((c) => (
              <article className="classCard" key={c.key}>
                <div className="gradeCardTop">
                  <Badge tone="brand">{c.classCode}</Badge>
                  <Flag value={c.status} />
                </div>
                <h2>{c.task}</h2>
                <span className="classCardMeta">
                  {c.name}
                  {c.at ? " · " + date(c.at) : ""}
                </span>
                <span className="classCardStats">
                  <FileCheck2 size={15} />
                  {c.attempts} lần nộp{c.late ? " (muộn)" : ""} ·{" "}
                  {c.score !== null ? `Điểm: ${c.score}/100` : "Chưa công bố điểm"}
                </span>
                <hr />
                <button className="classCardOpen" onClick={() => pick(c.unit, c.task)}>
                  {c.score !== null ? "Xem & sửa điểm" : "Mở chấm điểm"}
                </button>
              </article>
            ))}
          </div>
        ) : (
          <div className="box stack">
            <p>
              {cards.length
                ? "Không tìm thấy bài đã nộp phù hợp với bộ lọc hiện tại."
                : "Chưa có bài nộp nào trong các lớp phụ trách."}
            </p>
            <div className="row flex-wrap">
              {hasFilter && (
                <button
                  onClick={() => {
                    setQuery("");
                    setClassFilter("ALL");
                    setStatusFilter("ALL");
                    setSortBy("at");
                    setSortDesc(true);
                  }}
                >
                  Xóa bộ lọc
                </button>
              )}
              <button onClick={() => go("submit")}>Xem tất cả bài nộp</button>
              {!cards.length && (
                <button className="primary" onClick={() => go("task")}>
                  Quản lý bài tập
                </button>
              )}
            </div>
          </div>
        )}
      </>
    );
  }

  if (role === 1 && page === "grade" && gradeOpened) {
    return (
      <>
        <div className="row justify-between flex-wrap">
          <button onClick={() => setGradeOpened?.(false)}>
            <ArrowLeft size={15} />
            Quay lại danh sách bài cần chấm
          </button>
          <span className="muted text-sm">
            Bài nộp của <strong>{data.unitName || "—"}</strong> · Bài tập{" "}
            <strong>{data.task || "—"}</strong>
          </span>
        </div>
        <Review {...props} />
      </>
    );
  }

  if (role !== 1 || page !== "submit") return <Review {...props} />;
  const rows = data.units.flatMap((u) => {
    const subs = submissionsOf(u.record);
    if (!subs.length)
      return u.gone
        ? []
        : [
            {
              id: u.gid,
              name: u.name,
              task: "—",
              at: "",
              attempt: "—",
              score: "—",
              status: "Chưa nộp",
            },
          ];
    return subs.map((s) => {
      const last = s.snapshots.at(-1);
      return {
        id: (u.gid || u.id) + "|" + s.task,
        unit: u.id,
        name: u.name + (last.demo ? " (mẫu)" : ""),
        task: s.task,
        at: last.at || "",
        attempt: s.snapshots.length + (last.late ? " (muộn)" : ""),
        score: total(s) ?? "—",
        status: statusOf(s),
      };
    });
  });
  return (
    <div className="ad ad-grid">
      <h1>Bài nộp của lớp</h1>
      <p>{rows.filter((r) => r.unit).length} bài đã nộp.</p>
      <Grid
        key={submitFilter?.q || ""}
        rows={rows}
        initial={submitFilter}
        heads="Nhóm|Bài tập|Nộp lúc|Lần nộp|Điểm|Trạng thái"
        search={(r) => r.name + " " + r.task}
        filters={{ status: ["Trạng thái", STATUS] }}
        sort={{ at: "Ngày nộp", name: "Tên nhóm" }}
        cells={(r) => [
          r.name,
          r.task,
          r.at ? date(r.at) : "—",
          r.attempt,
          r.score,
          <Flag value={r.status} />,
        ]}
        open={(r) => {
          if (!r.unit) return notify("Nhóm này chưa nộp bài");
          pick(r.unit, r.task);
          go("grade");
        }}
      />
    </div>
  );
}
