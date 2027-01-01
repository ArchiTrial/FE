import { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Search,
  RotateCcw,
  SlidersHorizontal,
  X,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import { Modal, Table, Badge } from "@/components/ui";
export const date = (time) =>
  time ? new Date(time).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" }) : "—";
export const day = (t) => {
  if (!t) return "";
  const d = new Date(t);
  return isNaN(d.getTime())
    ? ""
    : new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
export function csv(name, rows) {
  const url = URL.createObjectURL(
    new Blob(
      [
        "\ufeff" +
          rows
            .map((r) =>
              r
                .map(
                  (x) =>
                    '"' +
                    String(x ?? "")
                      .replace(/^([\s]*[=+@-])/, "'$1")
                      .replaceAll('"', '""') +
                    '"',
                )
                .join(","),
            )
            .join("\r\n"),
      ],
      { type: "text/csv;charset=utf-8;" },
    ),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}
export function Detail({ rows }) {
  return (
    <dl className="ad-details">
      {rows.map(([k, v], i) => (
        <div key={i}>
          <dt>{k}</dt>
          <dd>{typeof v === "boolean" ? (v ? "Bật" : "Tắt") : v || v === 0 ? v : "—"}</dd>
        </div>
      ))}
    </dl>
  );
}
const TONES: Record<string, string> = {
  // Hoàn tất / hợp lệ / tích cực
  "Hoạt động": "green",
  "Thành công": "green",
  "Đã giải quyết": "green",
  Bật: "green",
  "Ổn định": "green",
  "Đã công bố": "green",
  "Đã công bố điểm": "green",
  "Đã chấp nhận": "green",
  "Đã xác minh": "green",
  "Hoàn tất": "green",
  // Đang bắt đầu / mở / thông tin mới
  "Đã nộp": "blue",
  "Đang mở": "blue",
  "Đang làm": "blue",
  "Mới mở": "blue",
  "Đang mời": "blue",
  "Đang học": "blue",
  Thấp: "blue",
  // Gửi lại / chờ duyệt / chờ phản hồi
  "Đã nộp lại": "violet",
  "Chờ duyệt": "violet",
  "Đang chờ": "violet",
  "Bảo trì": "violet",
  "Đang điều tra": "violet",
  // Đang xử lý / đang chấm
  "Đang chấm": "teal",
  "Đang xử lý": "teal",
  "Đang chạy": "teal",
  // Đã chấm (riêng biệt trước khi công bố điểm)
  "Đã chấm": "brand",
  // Cảnh báo / cần xem lại
  "Tạm khóa": "amber",
  "Tạm dừng": "amber",
  "Cần chỉnh sửa": "amber",
  "Trung bình": "amber",
  "Suy giảm": "amber",
  // Mức cao / quá hạn
  Cao: "orange",
  "Quá hạn": "orange",
  // Nghiêm trọng / lỗi / từ chối / xóa
  "Đã xóa": "red",
  "Nghiêm trọng": "red",
  "Thất bại": "red",
  "Đã từ chối": "red",
  "Đã giải thể": "red",
  // Trung tính / chưa làm / đóng / lưu trữ
  "Chưa nộp": "slate",
  Nháp: "slate",
  "Lưu trữ": "slate",
  "Đã đóng": "slate",
  "Đã kết thúc": "slate",
  "Đã hủy": "slate",
  "Đã rời lớp": "slate",
  "Ngừng hoạt động": "slate",
  Tắt: "slate",
  "Chưa phân công": "slate",
};
export const statusTone = (value: string) => TONES[value] || "slate";
export function Flag({ value }) {
  return <Badge tone={statusTone(value)}>{value}</Badge>;
}
export function Confirm({ title, children, close, ok }) {
  const [busy, set] = useState(false);
  return (
    <Modal title={title} close={close}>
      <div className="grid gap-3">{children}</div>
      <div className="row justify-end">
        <button onClick={close}>Hủy</button>
        <button
          disabled={busy}
          className="primary"
          onClick={async () => {
            set(true);
            try {
              await ok();
            } finally {
              set(false);
            }
          }}
        >
          {busy ? "Đang xử lý…" : "Xác nhận"}
        </button>
      </div>
    </Modal>
  );
}
export function Choices({ items, value, set }) {
  return (
    <div className="tabs row">
      {items.map((t, i) => (
        <button
          key={t}
          type="button"
          className={value === i ? "selected" : ""}
          onClick={() => set(i)}
        >
          {t}
        </button>
      ))}
    </div>
  );
}
export function Fields({ schema, data, set, locked = [] }: any) {
  return (
    <div className="ad-fields">
      {schema.map(([key, label, kind = "text", min = 0, max = 1000000, optional = false]) => {
        if (!key) return <h3 key={label}>{label}</h3>;
        const toggle = kind === "check",
          props = {
            disabled: locked.includes(key),
            required: !optional && !toggle,
            value: data[key] ?? "",
            name: key,
            onChange: (e) =>
              set({
                ...data,
                [key]: toggle
                  ? e.target.checked
                  : kind === "number" && e.target.value !== ""
                    ? Number(e.target.value)
                    : e.target.value,
              }),
          };
        return (
          <label key={key} className={toggle ? "ad-toggle" : kind === "area" ? "ad-wide" : ""}>
            {label}
            {toggle || optional ? "" : " *"}
            {Array.isArray(kind) ? (
              <select {...props}>
                {kind.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            ) : kind === "area" ? (
              <textarea {...props} rows={3} />
            ) : (
              <input
                {...props}
                type={toggle ? "checkbox" : kind}
                checked={toggle ? !!data[key] : undefined}
                min={kind === "number" ? min : undefined}
                max={kind === "number" ? max : kind === "date" ? day(Date.now()) : undefined}
                step={key === "temperature" ? 0.1 : undefined}
                autoComplete={kind === "password" ? "new-password" : undefined}
              />
            )}
          </label>
        );
      })}
    </div>
  );
}
export function EditorForm({
  title,
  initial,
  schema,
  save,
  close,
  validate = () => "",
  children = null,
  confirm = "",
  locked = [],
  label = "Lưu thay đổi",
}: any) {
  const [data, set] = useState(initial),
    [error, fail] = useState(""),
    [ask, A] = useState(false);
  function submit(e) {
    e.preventDefault();
    const issue = schema.find(
      ([key, , kind, , , opt]) =>
        key && !opt && kind !== "check" && !String(data[key] ?? "").trim(),
    )
      ? "Vui lòng điền đầy đủ thông tin."
      : validate(data);
    if (issue) return fail(issue);
    if (confirm) return A(true);
    save(data);
  }
  return (
    <Modal title={title} close={close}>
      <form className="grid gap-4" onSubmit={submit}>
        <Fields {...{ schema, data, set, locked }} />
        {children?.(data, set)}
        {error && (
          <p role="alert" className="red">
            {error}
          </p>
        )}
        <div className="row justify-end">
          <button type="button" onClick={close}>
            Hủy
          </button>
          <button className="primary">{label}</button>
        </div>
      </form>
      {ask && (
        <Confirm title={title} close={() => A(false)} ok={() => save(data)}>
          {confirm}
        </Confirm>
      )}
    </Modal>
  );
}
export function Grid({
  heads,
  rows,
  cells,
  open,
  filters = {},
  initial = {},
  search,
  placeholder = "Tìm kiếm…",
  sort = {},
  children,
  dates,
  limit = 8,
  onFilter,
  rowClass,
}: any) {
  const [f, F] = useState<any>(initial),
    [p, P] = useState(0),
    [size, S] = useState(limit),
    [pop, setPop] = useState(false);
  const popRef = useRef<HTMLDivElement>(null);
  function change(next) {
    F(next);
    P(0);
    onFilter?.();
  }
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
  const filterEntries = Object.entries(filters) as [string, [string, string[]]][];
  const sortEntries = Object.entries(sort) as [string, string][];
  const hasControls = filterEntries.length > 0 || !!dates || sortEntries.length > 0;
  const activeChips: [string, string, () => void][] = [];
  filterEntries.forEach(([key, [label]]) => {
    if (f[key]) activeChips.push([key, `${label}: ${f[key]}`, () => change({ ...f, [key]: "" })]);
  });
  if (dates && f.start)
    activeChips.push(["start", `Từ: ${f.start}`, () => change({ ...f, start: "" })]);
  if (dates && f.end) activeChips.push(["end", `Đến: ${f.end}`, () => change({ ...f, end: "" })]);
  if (f.order && sort[f.order])
    activeChips.push([
      "order",
      `Xếp theo: ${sort[f.order]} (${f.reverse ? "Giảm" : "Tăng"})`,
      () => change({ ...f, order: "", reverse: false }),
    ]);
  const activeCount = activeChips.length;
  const data = rows.filter(
    (r) =>
      (!f.q || String(search(r)).toLowerCase().includes(f.q.trim().toLowerCase())) &&
      Object.keys(filters).every((key) => !f[key] || r[key] === f[key]) &&
      (!dates ||
        ((!f.start || (day(r[dates]) && day(r[dates]) >= f.start)) &&
          (!f.end || (day(r[dates]) && day(r[dates]) <= f.end)))),
  );
  if (f.order)
    data.sort(
      (a, b) =>
        (f.reverse ? -1 : 1) *
        String(a[f.order] ?? "").localeCompare(String(b[f.order] ?? ""), "vi", { numeric: true }),
    );
  const last = Math.max(0, Math.ceil(data.length / size) - 1),
    index = Math.min(last, p),
    slice = data.slice(index * size, (index + 1) * size);
  return (
    <section className="ad-grid">
      {search && (
        <div className="ad-toolbar">
          <div className="ad-tools">
            <label className="ad-search">
              <Search size={16} />
              <input
                type="search"
                placeholder={placeholder}
                value={f.q || ""}
                onChange={(e) => change({ ...f, q: e.target.value })}
              />
            </label>
            {hasControls && (
              <div className="ad-popWrap" ref={popRef}>
                <button
                  type="button"
                  className={"ad-filterBtn " + (pop || activeCount ? "on" : "")}
                  aria-expanded={pop}
                  onClick={() => setPop((v) => !v)}
                >
                  <SlidersHorizontal size={15} />
                  <span>
                    {sortEntries.length && !filterEntries.length && !dates
                      ? "Sắp xếp"
                      : "Bộ lọc & sắp xếp"}
                  </span>
                  {activeCount > 0 && <span className="ad-filterBadge">{activeCount}</span>}
                </button>
                {pop && (
                  <div className="ad-popover" role="dialog" aria-label="Bộ lọc và sắp xếp">
                    {filterEntries.length > 0 && (
                      <div className="ad-popSec">
                        <div className="ad-popTitle">Bộ lọc</div>
                        <div className="ad-popGrid">
                          {filterEntries.map(([key, [label, options]]) => (
                            <label key={key}>
                              {label}
                              <select
                                value={f[key] || ""}
                                onChange={(e) => change({ ...f, [key]: e.target.value })}
                              >
                                <option value="">Tất cả</option>
                                {options.map((x) => (
                                  <option key={x}>{x}</option>
                                ))}
                              </select>
                            </label>
                          ))}
                        </div>
                      </div>
                    )}
                    {dates && (
                      <div className="ad-popSec">
                        <div className="ad-popTitle">Khoảng ngày</div>
                        <div className="ad-popGrid">
                          {[
                            ["start", "Từ ngày"],
                            ["end", "Đến ngày"],
                          ].map(([k, l]) => (
                            <label key={k}>
                              {l}
                              <input
                                type="date"
                                value={f[k] || ""}
                                onChange={(e) => change({ ...f, [k]: e.target.value })}
                              />
                            </label>
                          ))}
                        </div>
                      </div>
                    )}
                    {sortEntries.length > 0 && (
                      <div className="ad-popSec">
                        <div className="ad-popTitle">Sắp xếp</div>
                        <div className="ad-popSort">
                          <select
                            aria-label="Sắp xếp theo"
                            value={f.order || ""}
                            onChange={(e) => change({ ...f, order: e.target.value })}
                          >
                            <option value="">Mặc định</option>
                            {sortEntries.map(([k, v]) => (
                              <option key={k} value={k}>
                                {v}
                              </option>
                            ))}
                          </select>
                          <div className="ad-dirGroup" role="group" aria-label="Chiều sắp xếp">
                            <button
                              type="button"
                              className={!f.reverse ? "active" : ""}
                              onClick={() =>
                                change({
                                  ...f,
                                  order: f.order || sortEntries[0][0],
                                  reverse: false,
                                })
                              }
                            >
                              <ArrowUp size={13} />
                              Tăng
                            </button>
                            <button
                              type="button"
                              className={f.reverse ? "active" : ""}
                              onClick={() =>
                                change({ ...f, order: f.order || sortEntries[0][0], reverse: true })
                              }
                            >
                              <ArrowDown size={13} />
                              Giảm
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                    <div className="ad-popFoot">
                      <button
                        type="button"
                        className="flat"
                        onClick={() => change({ q: f.q || "" })}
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
            )}
          </div>
          {activeChips.length > 0 && (
            <div className="ad-chips">
              {activeChips.map(([k, label, rm]) => (
                <button type="button" key={k} className="ad-chip" onClick={rm}>
                  <span>{label}</span>
                  <X size={12} />
                </button>
              ))}
              <button type="button" className="ad-chipClear" onClick={() => change({})}>
                Xóa tất cả
              </button>
            </div>
          )}
        </div>
      )}
      {children?.(data, slice)}
      <Table
        heads={heads}
        rows={slice.map(cells)}
        rowClass={rowClass ? (i) => rowClass(slice[i]) : undefined}
        open={open ? (i) => open(slice[i]) : undefined}
      />
      <div className="row justify-between">
        <small>
          {data.length} kết quả · Trang {index + 1}/{last + 1}
        </small>
        <div className="row">
          <select
            aria-label="Số dòng"
            value={size}
            onChange={(e) => {
              S(+e.target.value);
              P(0);
            }}
          >
            {[...new Set([limit, 15, 30])].map((n) => (
              <option value={n} key={n}>
                {n} dòng
              </option>
            ))}
          </select>
          <button aria-label="Trang trước" disabled={!index} onClick={() => P(index - 1)}>
            <ChevronLeft />
          </button>
          <button aria-label="Trang sau" disabled={index === last} onClick={() => P(index + 1)}>
            <ChevronRight />
          </button>
        </div>
      </div>
    </section>
  );
}
