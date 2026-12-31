import { useState } from "react";
import { Plus } from "lucide-react";
import { Modal } from "@/components/ui";
import { Grid, EditorForm, Confirm, Detail } from "@/features/admin/shared";
import "@/features/admin/admin.css";
import { criteria, desc, weights } from "./Review";

const NONE = "Chưa gắn";
export const defaultItems = (data?) => criteria.map((name, i) => ({ name, weight: weights[i], desc: (i === 1 && data?.rubric) || desc[i] }));
const list = (data) => data.rubrics || [{ id: "default", name: "Rubric mặc định", desc: "", task: NONE, items: defaultItems(data) }];
export function rubricFor(data, task) {
  const all = list(data);
  return all.find((r) => r.task === task) || all.find((r) => r.id === "default");
}
export function fitGrade(grade, items) {
  return {
    ...grade,
    items,
    scores: items.map((c, i) => Math.min(c.weight, grade.scores[i] ?? 0)),
    comments: items.map((_, i) => grade.comments[i] || ""),
  };
}

export default function Rubrics({ data, update, notify, can }) {
  const [mode, setMode] = useState(""), [item, setItem] = useState<any>(null);
  const rows = list(data), allowed = can("grade", 3);
  const close = () => setMode("");
  const show = (next, row) => { setItem(row); setMode(next); };
  function store(next) { update({ rubrics: next }); close(); notify("Đã cập nhật rubric"); }
  function save(v) {
    const entry = { ...v, id: v.id || "RB" + Date.now(), name: v.name.trim() };
    store(v.id ? rows.map((r) => (r.id === v.id ? entry : r)) : [...rows, entry]);
  }
  function validate(v) {
    if (rows.some((r) => r.id !== v.id && r.name.toLowerCase() === v.name.trim().toLowerCase())) return "Tên rubric đã tồn tại.";
    if (v.task !== NONE && rows.some((r) => r.id !== v.id && r.task === v.task)) return "Bài tập này đã có rubric khác.";
    const names = v.items.map((c) => c.name.trim().toLowerCase());
    if (!names.length || names.includes("") || new Set(names).size !== names.length) return "Tên tiêu chí không được trống hoặc trùng.";
    if (v.items.some((c) => !Number.isInteger(c.weight) || c.weight <= 0)) return "Trọng số phải là số nguyên dương.";
    const total = v.items.reduce((s, c) => s + c.weight, 0);
    return total === 100 ? "" : "Tổng trọng số phải bằng 100% (hiện là " + total + "%).";
  }
  return (
    <div className="ad ad-grid">
      {allowed && (
        <div className="row justify-end">
          <button className="primary" onClick={() => show("edit", { id: "", name: "", desc: "", task: NONE, items: defaultItems(data) })}><Plus /> Tạo rubric</button>
        </div>
      )}
      <Grid
        rows={rows}
        heads="Rubric|Bài tập|Tiêu chí"
        search={(r) => r.name + " " + r.task}
        sort={{ name: "Tên rubric" }}
        cells={(r) => [r.name, r.task, r.items.map((c) => c.name + " " + c.weight + "%").join(" · ")]}
        open={(r) => show("view", r)}
      />
      {mode === "view" && (
        <Modal title={item.name} close={close}>
          <Detail rows={[["Mô tả", item.desc], ["Bài tập", item.task], ...item.items.map((c) => [c.name + " · " + c.weight + "%", c.desc])]} />
          {allowed && (
            <div className="row flex-wrap">
              <button className="primary" onClick={() => setMode("edit")}>Chỉnh sửa</button>
              <button onClick={() => show("edit", { ...item, id: "", task: NONE, name: item.name + " (bản sao)" })}>Nhân bản</button>
              {item.id !== "default" && <button className="danger" onClick={() => setMode("delete")}>Xóa</button>}
            </div>
          )}
        </Modal>
      )}
      {mode === "edit" && (
        <EditorForm
          title={item.id ? "Chỉnh sửa rubric" : "Tạo rubric"}
          initial={item}
          schema={[["name", "Tên rubric"], ["desc", "Mô tả", "area", 0, 0, true], ["task", "Áp dụng cho bài tập", [NONE, ...data.assignments]]]}
          validate={validate}
          close={close}
          save={save}
        >
          {(v, set) => {
            const change = (i, patch) => set({ ...v, items: v.items.map((c, j) => (i === j ? { ...c, ...patch } : c)) });
            return (
              <div className="stack">
                {v.items.map((c, i) => (
                  <div className="box" key={i}>
                    <label>Tiêu chí<input value={c.name} onChange={(e) => change(i, { name: e.target.value })} /></label>
                    <label>Trọng số, cũng là điểm tối đa<input type="number" value={c.weight} onChange={(e) => change(i, { weight: +e.target.value })} /></label>
                    <label>Mức đạt và hướng dẫn chấm<textarea value={c.desc} onChange={(e) => change(i, { desc: e.target.value })} /></label>
                    <button type="button" className="danger" onClick={() => set({ ...v, items: v.items.filter((_, j) => j !== i) })}>Bỏ tiêu chí</button>
                  </div>
                ))}
                <button type="button" onClick={() => set({ ...v, items: [...v.items, { name: "", weight: 0, desc: "" }] })}>Thêm tiêu chí</button>
                <strong>Tổng: {v.items.reduce((s, c) => s + c.weight, 0)}%</strong>
              </div>
            );
          }}
        </EditorForm>
      )}
      {mode === "delete" && (
        <Confirm title="Xóa rubric" close={close} ok={() => store(rows.filter((r) => r.id !== item.id))}>
          Xóa “{item.name}”? Điểm đã lưu hoặc công bố vẫn giữ tiêu chí cũ.
        </Confirm>
      )}
    </div>
  );
}
