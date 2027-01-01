import { useState } from "react";
import { Modal } from "@/components/ui";
import { Grid, EditorForm, Confirm, Detail, Flag, date } from "@/components/DataGrid";
import "@/features/admin/admin.css";
import { initial } from "@/features/editor/Editor";
import { Diagram } from "@/features/classroom/records";

const LIVE = "Đang làm",
  OLD = "Lưu trữ",
  BLANK = "Sơ đồ trống";
const designOf = (d) => ({
  versions: d.versions,
  versionMeta: d.versionMeta || {},
  ...Object.fromEntries(d.versions.map((_, i) => ["v" + (i + 1), d["v" + (i + 1)]])),
});

// Dự án đang mở dùng versions/v1…vn của bản ghi; dự án khác cất thiết kế trong project.design.
export default function Projects({ data: d, update, go, notify, can, cls, classes, saved }) {
  const [sel, setSel] = useState(""),
    [diagramIdx, setDiagramIdx] = useState(0),
    [form, setForm] = useState<any>(null),
    [del, setDel] = useState(false);
  const projects = d.projects || (d.versions?.length
    ? [
        {
          id: "PRJ-1",
          name: (d.versions.at(-1) || "Dự án").replace(/ v\d+$/, ""),
          task: d.task,
          classCode: cls[0],
          status: LIVE,
          created: d.versionMeta?.[0]?.at || "",
          updated: "",
        },
      ]
    : []);
  const active = d.activeProject || projects[0]?.id || "";
  const designFor = (p) => (p.id === active ? designOf(d) : p.design);
  const diagramsOf = (p) => {
    const x = designFor(p);
    if (p.sheets?.length >= 2) {
      return p.sheets.map((s) => ({
        key: s.id,
        label: s.name,
        graph: s.graph || { nodes: [], edges: [] },
      }));
    }
    if (x?.versions?.length >= 2) {
      return x.versions.map((name, i) => ({
        key: "v" + (i + 1),
        label: name,
        graph: x["v" + (i + 1)] || initial,
      }));
    }
    if (p.sheets?.length === 1) {
      return p.sheets.map((s) => ({
        key: s.id,
        label: s.name,
        graph: s.graph || { nodes: [], edges: [] },
      }));
    }
    return (x?.versions || []).map((name, i) => ({
      key: "v" + (i + 1),
      label: name,
      graph: x["v" + (i + 1)] || initial,
    }));
  };
  const latest = (p) => {
    const x = designFor(p);
    return x?.["v" + x.versions.length] || initial;
  };
  const rows = projects.map((p) => {
    const x = designFor(p);
    return {
      ...p,
      count: x?.versions?.length || 0,
      diagramCount: diagramsOf(p).length,
      locked: (x?.versions || []).some((v) => (d.allSnapshots || []).some((s) => s.design === v)),
    };
  });
  const item = rows.find((p) => p.id === sel);
  const itemDiagrams = item ? diagramsOf(item) : [];
  const safeDiagramIdx = itemDiagrams.length ? Math.min(diagramIdx, itemDiagrams.length - 1) : 0;
  const currentDiagram = itemDiagrams[safeDiagramIdx] || {
    key: "empty",
    label: "",
    graph: { nodes: [], edges: [] },
  };
  // Luôn ghi kèm versions để thiết kế dùng chung của nhóm được khởi tạo đúng
  const put = (list) => update({ projects: list, activeProject: active, versions: d.versions });
  const patch = (id, p) =>
    put(projects.map((x) => (x.id === id ? { ...x, ...p, updated: new Date().toISOString() } : x)));

  function open(p) {
    if (p.id !== active) {
      if (!saved) return notify("Hãy lưu thiết kế đang mở trước khi đổi dự án");
      const next = p.design,
        change: any = {
          task: p.task || d.task,
          versions: next.versions,
          versionMeta: next.versionMeta,
          activeProject: p.id,
          editorKey: Date.now(),
        };
      for (let i = 1; i <= Math.max(d.versions.length, next.versions.length); i++)
        change["v" + i] = next["v" + i];
      change.projects = projects.map((x) =>
        x.id === active
          ? { ...x, design: designOf(d) }
          : x.id === p.id
            ? { ...x, design: undefined }
            : x,
      );
      update(change);
    }
    go("editor");
  }
  function save({ id, name, task, classCode, source }) {
    name = name.trim();
    if (id) patch(id, { name, task, classCode });
    else {
      const from = rows.find((p) => p.name === source),
        now = new Date().toISOString();
      put([
        ...projects,
        {
          id: "PRJ-" + Date.now().toString(36).toUpperCase(),
          name,
          task,
          classCode,
          status: LIVE,
          created: now,
          updated: now,
          design: {
            versions: [name + " v1"],
            versionMeta: {},
            v1: structuredClone(from ? latest(from) : { nodes: [], edges: [] }),
          },
        },
      ]);
    }
    setForm(null);
    notify("Đã lưu dự án");
  }
  function validate(v) {
    const name = v.name.trim(),
      old = projects.find((p) => p.id === v.id)?.name;
    if (projects.some((p) => p.id !== v.id && p.name.toLowerCase() === name.toLowerCase()))
      return "Tên dự án đã tồn tại.";
    if (
      name !== old &&
      (d.allSnapshots || []).some((s) => s.design?.replace(/ v\d+$/, "") === name)
    )
      return "Tên này đã dùng trong bài nộp.";
    return "";
  }
  const codes = classes.map((c) => c[0]);
  const taskOptions = d.open !== undefined ? d.open : d.assignments;
  const create = (source = BLANK) => {
    setSel("");
    setForm({
      id: "",
      name: source === BLANK ? "" : source + " (bản sao)",
      classCode: cls[0] || "",
      task: taskOptions.includes(d.task) ? d.task : taskOptions[0] || "",
      source,
    });
  };

  return (
    <div className="ad ad-grid">
      <div className="row justify-between">
        <h1>Dự án của tôi</h1>
        {can("editor", 1) && (
          <button
            className="primary"
            disabled={!codes.length || !taskOptions.length}
            title={
              !codes.length
                ? "Hãy tham gia lớp học trước khi tạo dự án"
                : !taskOptions.length
                  ? "Chưa có bài tập đã công bố"
                  : undefined
            }
            onClick={() => create()}
          >
            Tạo dự án
          </button>
        )}
      </div>
      <Grid
        rows={rows}
        heads="Dự án|Lớp|Bài tập|Phiên bản|Sửa gần nhất|Trạng thái"
        search={(p) => p.name + " " + p.id}
        filters={{
          classCode: ["Lớp", codes],
          task: ["Bài tập", d.assignments],
          status: ["Trạng thái", [LIVE, OLD]],
        }}
        sort={{ updated: "Sửa gần nhất", name: "Tên dự án" }}
        cells={(p) => [
          p.name + (p.id === active ? " (đang mở)" : ""),
          p.classCode,
          p.task,
          p.count,
          date(p.updated),
          <Flag value={p.status} />,
        ]}
        open={(p) => {
          const list = diagramsOf(p);
          const idx = p.activeSheetId
            ? list.findIndex((x) => x.key === p.activeSheetId)
            : list.length - 1;
          setDiagramIdx(idx >= 0 ? idx : 0);
          setSel(p.id);
        }}
      />
      {item && !form && !del && (
        <Modal title={item.name} close={() => setSel("")}>
          <Detail
            rows={[
              ["Mã dự án", item.id],
              ["Lớp", item.classCode],
              ["Nhóm", d.myGroup],
              ["Bài tập", item.task],
              ["Phiên bản", item.count],
              ["Sơ đồ", itemDiagrams.length],
              ["Ngày tạo", date(item.created)],
              ["Thành phần", currentDiagram.graph?.nodes?.length ?? 0],
              ["Kết nối", currentDiagram.graph?.edges?.length ?? 0],
            ]}
          />
          {itemDiagrams.length >= 2 && (
            <div className="stack" style={{ gap: 8 }}>
              <div className="row justify-between flex-wrap">
                <strong>Chọn sơ đồ để xem</strong>
                <small className="muted">
                  {safeDiagramIdx + 1}/{itemDiagrams.length}
                </small>
              </div>
              <div className="tabs row flex-wrap" role="tablist" aria-label="Danh sách sơ đồ">
                {itemDiagrams.map((diag, idx) => (
                  <button
                    key={diag.key}
                    type="button"
                    role="tab"
                    aria-selected={idx === safeDiagramIdx}
                    className={idx === safeDiagramIdx ? "selected" : ""}
                    onClick={() => setDiagramIdx(idx)}
                  >
                    {diag.label}
                  </button>
                ))}
              </div>
            </div>
          )}
          <Diagram graph={currentDiagram.graph} />
          <div className="row flex-wrap">
            {item.status === LIVE && (
              <button className="primary" onClick={() => open(item)}>
                Mở trong trình thiết kế
              </button>
            )}
            {can("editor", 3) && <button onClick={() => setForm(item)}>Sửa thông tin</button>}
            {can("editor", 1) && <button onClick={() => create(item.name)}>Nhân bản</button>}
            {item.id !== active && can("editor", 3) && (
              <button onClick={() => patch(item.id, { status: item.status === OLD ? LIVE : OLD })}>
                {item.status === OLD ? "Khôi phục" : "Lưu trữ"}
              </button>
            )}
            {item.id !== active && !item.locked && can("editor", 4) && (
              <button className="danger" onClick={() => setDel(true)}>
                Xóa
              </button>
            )}
          </div>
          {item.locked && <p>Dự án đã có bài nộp nên chỉ có thể lưu trữ, không xóa.</p>}
        </Modal>
      )}
      {form && (
        <EditorForm
          title={form.id ? "Sửa dự án" : "Tạo dự án"}
          initial={form}
          schema={[
            ["name", "Tên dự án"],
            ["classCode", "Lớp", codes],
            ["task", "Bài tập", taskOptions],
          ]}
          validate={validate}
          close={() => setForm(null)}
          save={save}
        />
      )}
      {del && item && (
        <Confirm
          title="Xóa dự án"
          close={() => setDel(false)}
          ok={() => {
            put(projects.filter((p) => p.id !== item.id));
            setDel(false);
            setSel("");
          }}
        >
          Xóa vĩnh viễn “{item.name}” và các phiên bản của nó?
        </Confirm>
      )}
    </div>
  );
}
