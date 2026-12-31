import { useState } from "react";
import { Modal } from "@/components/ui";
import { Grid, EditorForm, Confirm, Detail, Flag, date } from "@/features/admin/shared";
import "@/features/admin/admin.css";
import { initial } from "@/features/editor/Editor";
import { Diagram } from "./records";

const LIVE = "Đang làm", OLD = "Lưu trữ", BLANK = "Sơ đồ trống";
const designOf = (d) => ({ versions: d.versions, versionMeta: d.versionMeta || {}, ...Object.fromEntries(d.versions.map((_, i) => ["v" + (i + 1), d["v" + (i + 1)]])) });

// Dự án đang mở dùng versions/v1…vn của bản ghi; dự án khác cất thiết kế trong project.design.
export default function Projects({ data: d, update, go, notify, can, cls, classes, saved }) {
  const [sel, setSel] = useState(""), [form, setForm] = useState<any>(null), [del, setDel] = useState(false);
  const projects = d.projects || [{ id: "PRJ-1", name: d.versions.at(-1).replace(/ v\d+$/, ""), task: d.task, classCode: cls[0], status: LIVE, created: d.versionMeta?.[0]?.at || "", updated: "" }];
  const active = d.activeProject || projects[0].id;
  const designFor = (p) => (p.id === active ? designOf(d) : p.design);
  const latest = (p) => { const x = designFor(p); return x["v" + x.versions.length] || initial; };
  const rows = projects.map((p) => ({ ...p, count: designFor(p).versions.length, locked: designFor(p).versions.some((v) => (d.allSnapshots || []).some((s) => s.design === v)) }));
  const item = rows.find((p) => p.id === sel);
  // Luôn ghi kèm versions để thiết kế dùng chung của nhóm được khởi tạo đúng
  const put = (list) => update({ projects: list, activeProject: active, versions: d.versions });
  const patch = (id, p) => put(projects.map((x) => (x.id === id ? { ...x, ...p, updated: new Date().toISOString() } : x)));

  function open(p) {
    if (p.id !== active) {
      if (!saved) return notify("Hãy lưu thiết kế đang mở trước khi đổi dự án");
      const next = p.design, change: any = { versions: next.versions, versionMeta: next.versionMeta, activeProject: p.id, editorKey: Date.now() };
      for (let i = 1; i <= Math.max(d.versions.length, next.versions.length); i++) change["v" + i] = next["v" + i];
      change.projects = projects.map((x) => (x.id === active ? { ...x, design: designOf(d) } : x.id === p.id ? { ...x, design: undefined } : x));
      update(change);
    }
    go("editor");
  }
  function save({ id, name, task, classCode, source }) {
    name = name.trim();
    if (id) patch(id, { name, task, classCode });
    else {
      const from = rows.find((p) => p.name === source), now = new Date().toISOString();
      put([...projects, { id: "PRJ-" + Date.now().toString(36).toUpperCase(), name, task, classCode, status: LIVE, created: now, updated: now, design: { versions: [name + " v1"], versionMeta: {}, v1: structuredClone(from ? latest(from) : { nodes: [], edges: [] }) } }]);
    }
    setForm(null);
    notify("Đã lưu dự án");
  }
  function validate(v) {
    const name = v.name.trim(), old = projects.find((p) => p.id === v.id)?.name;
    if (projects.some((p) => p.id !== v.id && p.name.toLowerCase() === name.toLowerCase())) return "Tên dự án đã tồn tại.";
    if (name !== old && (d.allSnapshots || []).some((s) => s.design?.replace(/ v\d+$/, "") === name)) return "Tên này đã dùng trong bài nộp.";
    return "";
  }
  const create = (source = BLANK) => { setSel(""); setForm({ id: "", name: source === BLANK ? "" : source + " (bản sao)", classCode: cls[0], task: d.task, source }); };
  const codes = classes.map((c) => c[0]);

  return (
    <div className="ad ad-grid">
      <div className="row justify-between">
        <h1>Dự án của tôi</h1>
        {can("editor", 1) && <button className="primary" onClick={() => create()}>Tạo dự án</button>}
      </div>
      <Grid
        rows={rows}
        heads="Dự án|Lớp|Bài tập|Phiên bản|Sửa gần nhất|Trạng thái"
        search={(p) => p.name + " " + p.id}
        filters={{ classCode: ["Lớp", codes], task: ["Bài tập", d.assignments], status: ["Trạng thái", [LIVE, OLD]] }}
        sort={{ updated: "Sửa gần nhất", name: "Tên dự án" }}
        cells={(p) => [p.name + (p.id === active ? " (đang mở)" : ""), p.classCode, p.task, p.count, date(p.updated), <Flag value={p.status} />]}
        open={(p) => setSel(p.id)}
      />
      {item && !form && !del && (
        <Modal title={item.name} close={() => setSel("")}>
          <Detail rows={[["Mã dự án", item.id], ["Lớp", item.classCode], ["Nhóm", d.myGroup], ["Bài tập", item.task], ["Phiên bản", item.count], ["Ngày tạo", date(item.created)], ["Thành phần", latest(item).nodes.length], ["Kết nối", latest(item).edges.length]]} />
          <Diagram graph={latest(item)} />
          <div className="row flex-wrap">
            {item.status === LIVE && <button className="primary" onClick={() => open(item)}>Mở trong trình thiết kế</button>}
            {can("editor", 3) && <button onClick={() => setForm(item)}>Sửa thông tin</button>}
            {can("editor", 1) && <button onClick={() => create(item.name)}>Nhân bản</button>}
            {item.id !== active && can("editor", 3) && <button onClick={() => patch(item.id, { status: item.status === OLD ? LIVE : OLD })}>{item.status === OLD ? "Khôi phục" : "Lưu trữ"}</button>}
            {item.id !== active && !item.locked && can("editor", 4) && <button className="danger" onClick={() => setDel(true)}>Xóa</button>}
          </div>
          {item.locked && <p>Dự án đã có bài nộp nên chỉ có thể lưu trữ, không xóa.</p>}
        </Modal>
      )}
      {form && <EditorForm title={form.id ? "Sửa dự án" : "Tạo dự án"} initial={form} schema={[["name", "Tên dự án"], ["classCode", "Lớp", codes], ["task", "Bài tập", d.assignments]]} validate={validate} close={() => setForm(null)} save={save} />}
      {del && item && <Confirm title="Xóa dự án" close={() => setDel(false)} ok={() => { put(projects.filter((p) => p.id !== item.id)); setDel(false); setSel(""); }}>Xóa vĩnh viễn “{item.name}” và các phiên bản của nó?</Confirm>}
    </div>
  );
}
