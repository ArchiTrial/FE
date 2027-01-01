import { useEffect, useRef, useState } from "react";
import { X, ChevronRight } from "lucide-react";
export function Logo({ label = "ArchiTrial" }: { label?: string }) {
  return (
    <div className="logo flex items-center gap-2">
      <svg width="32" height="34" viewBox="0 0 32 34" fill="currentColor">
        <path d="M16 1 31 9 16 17 1 9Z M1 13l15 8 15-8v5l-15 8-15-8z M1 22l15 8 15-8v4L16 34 1 26z" />
      </svg>
      {label || "ArchiTrial"}
    </div>
  );
}
export function IconBtn({ icon: I, label, active = false, ...props }: any) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      className={"icon " + (active ? "on" : "")}
      {...props}
    >
      <I />
    </button>
  );
}
export function Modal({ title, close, children }: any) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="p-6 grid gap-5">
        <div className="row justify-between">
          <h2>{title}</h2>
          <IconBtn icon={X} label="Đóng" onClick={close} />
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Tabs({ items, children }: any) {
  const [i, set] = useState(0);
  return (
    <>
      <div className="tabs row">
        {items.map((t, j) => (
          <button
            key={t}
            aria-pressed={i === j}
            className={i === j ? "selected" : ""}
            onClick={() => set(j)}
          >
            {t}
          </button>
        ))}
      </div>
      <div key={i} className="grid gap-5">
        {children[i]}
      </div>
    </>
  );
}
export function Table({ heads, rows, open, rowClass }: any) {
  return (
    <div className="tablewrap">
      <table>
        <thead>
          <tr>
            {heads.split("|").map((t) => (
              <th scope="col" key={t}>
                {t}
              </th>
            ))}
            {open && <th aria-label="Xem chi tiết" />}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr
              key={i}
              onClick={() => open?.(i)}
              className={[open ? "click" : "", rowClass?.(i) || ""].filter(Boolean).join(" ") || undefined}
            >
              {r.map((x, j) => (
                <td key={j}>{x}</td>
              ))}
              {open && (
                <td>
                  <IconBtn icon={ChevronRight} label={"Xem " + r[0]} />
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <p className="p-6">Chưa có dữ liệu.</p>}
    </div>
  );
}
export function Badge({ children, tone = "green" }: any) {
  return <span className={"badge " + tone}>{children}</span>;
}
export function Field({ label, options, unit, ...props }: any) {
  return (
    <label>
      {label}
      <div className="relative">
        {options ? (
          <select {...props}>
            {options.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        ) : (
          <input {...props} />
        )}
        {unit && <small className="unit">{unit}</small>}
      </div>
    </label>
  );
}
export function Metrics({ items }: any) {
  return (
    <div className={items.length === 6 ? "metrics six" : "metrics"}>
      {items.map(([label, val, unit, target]) => (
        <div className="box" key={label}>
          <p>{label}</p>
          <strong>
            {val}
            {unit && <span className="metricUnit">{unit}</span>}
          </strong>
          {target && <small>{target}</small>}
        </div>
      ))}
    </div>
  );
}
