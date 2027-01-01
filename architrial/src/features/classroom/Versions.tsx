import { useState } from "react";
import { Modal, Table } from "@/components/ui";
import { Confirm, date } from "@/components/DataGrid";

const stats = (g, sheets?) =>
  g
    ? `${g.nodes.length} thành phần, ${g.edges.length} kết nối${sheets?.length ? ` · ${sheets.length} sheet` : ""}`
    : "Phiên bản mẫu chưa lưu sơ đồ";

export default function Versions({ data, update, role, go, notify }) {
  const [sel, setSel] = useState<number | null>(null),
    [other, setOther] = useState(""),
    [ask, setAsk] = useState(""),
    [form, setForm] = useState({ label: "", note: "" });
  const meta = data.versionMeta || {};
  const rows = data.versions
    .map((name, i) => ({
      name,
      i,
      graph: data["v" + (i + 1)],
      ...meta[i],
      locked: (data.allSnapshots || data.snapshots).some((s) => s.design === name),
      latest: i === data.versions.length - 1,
    }))
    .filter((r) => !r.deleted)
    .reverse();
  const item = rows.find((r) => r.i === sel),
    compare = rows.find((r) => String(r.i) === other);
  const patch = (i, p) => ({ ...meta, [i]: { ...meta[i], ...p } });
  const close = () => {
    setSel(null);
    setAsk("");
    setOther("");
  };

  // Khôi phục và nhân bản tạo phiên bản mới, không ghi đè lịch sử
  function copy(verb) {
    const n = data.versions.length;
    const name = item.name.replace(/ v\d+$/, "") + " v" + (n + 1);
    const savedSheets = item.sheets ? structuredClone(item.sheets) : undefined;
    update({
      versions: [...data.versions, name],
      ["v" + (n + 1)]: item.graph,
      versionMeta: patch(n, {
        author: data.members[0],
        at: new Date().toISOString(),
        note: `${verb} từ v${item.i + 1}`,
        ...(savedSheets ? { sheets: savedSheets } : {}),
      }),
      ...(savedSheets && data.projects && data.activeProject
        ? {
            projects: data.projects.map((p) =>
              p.id === data.activeProject
                ? { ...p, sheets: savedSheets, updated: new Date().toISOString() }
                : p,
            ),
          }
        : {}),
      editorKey: Date.now(),
    });
    close();
    notify("Đã tạo " + name);
    if (verb === "Khôi phục") go("editor");
  }

  return (
    <>
      <Table
        heads="Số|Tên phiên bản|Người tạo|Ngày tạo|Thay đổi|Bài nộp"
        rows={rows.map((r) => [
          "v" + (r.i + 1),
          r.label || r.name,
          r.author || data.members[0],
          r.at ? date(r.at) : "—",
          r.note || "—",
          r.locked ? "Đã khóa trong bài nộp" : "Chưa nộp",
        ])}
        open={(k) => {
          setSel(rows[k].i);
          setForm({ label: rows[k].label || "", note: rows[k].note || "" });
        }}
      />
      {item && !ask && (
        <Modal title={item.label || item.name} close={close}>
          <p>{stats(item.graph, item.sheets)}</p>
          <label>
            So sánh với
            <select value={other} onChange={(e) => setOther(e.target.value)}>
              <option value="">Chọn phiên bản</option>
              {rows
                .filter((r) => r.i !== item.i)
                .map((r) => (
                  <option key={r.i} value={r.i}>
                    {r.label || r.name}
                  </option>
                ))}
            </select>
          </label>
          {compare && (
            <p>
              {compare.label || compare.name}: {stats(compare.graph, compare.sheets)}
              {item.graph && compare.graph
                ? `. Chênh lệch: ${item.graph.nodes.length - compare.graph.nodes.length} thành phần, ${item.graph.edges.length - compare.graph.edges.length} kết nối`
                : ""}
            </p>
          )}
          {!role && (
            <>
              <label>
                Tên hiển thị
                <input
                  value={form.label}
                  placeholder={item.name}
                  onChange={(e) => setForm({ ...form, label: e.target.value })}
                />
              </label>
              <label>
                Tóm tắt thay đổi
                <textarea
                  value={form.note}
                  onChange={(e) => setForm({ ...form, note: e.target.value })}
                />
              </label>
              <div className="row flex-wrap">
                <button
                  className="primary"
                  onClick={() => {
                    update({
                      versionMeta: patch(item.i, {
                        label: form.label.trim(),
                        note: form.note.trim(),
                      }),
                    });
                    close();
                    notify("Đã lưu");
                  }}
                >
                  Lưu thông tin
                </button>
                <button disabled={!item.graph} onClick={() => setAsk("restore")}>
                  Khôi phục
                </button>
                <button disabled={!item.graph} onClick={() => copy("Nhân bản")}>
                  Nhân bản
                </button>
                <button
                  className="danger"
                  disabled={item.locked || item.latest}
                  onClick={() => setAsk("delete")}
                >
                  Xóa
                </button>
              </div>
            </>
          )}
        </Modal>
      )}
      {item && ask && (
        <Confirm
          title={ask === "delete" ? "Xóa phiên bản" : "Khôi phục phiên bản"}
          close={() => setAsk("")}
          ok={() => {
            if (ask === "restore") return copy("Khôi phục");
            update({ versionMeta: patch(item.i, { deleted: true }) });
            close();
          }}
        >
          {ask === "delete"
            ? `Xóa ${item.label || item.name}?`
            : "Sơ đồ chưa lưu trong trình thiết kế sẽ mất. Tiếp tục?"}
        </Confirm>
      )}
    </>
  );
}
