import { useState } from "react";
import { Plus } from "lucide-react";
import { Modal } from "@/components/ui";
import { Grid, EditorForm, Confirm, Detail, Flag, date } from "@/features/admin/shared";
import "@/features/admin/admin.css";

import { names } from "@/lib/model";
const DRAFT = "Nháp", LIVE = "Đã công bố", CLOSED = "Đã đóng", ARCHIVED = "Lưu trữ";
const DEF = "Rubric mặc định";
const ALL = "Tất cả lớp";
const BLANK = { classCode: ALL, desc: "", instructions: "", objectives: "", start: "", attempts: "3", late: "Cho phép", resubmit: true, grace: 0, allowed: "", required: "", restricted: "", links: "", minimum: "", distribution: "Poisson", rate: 100, duration: 600, warmup: 60, service: 20, resources: "", queue: "", targets: "P95 ≤ 300 ms, hoàn tất ≥ 95%", diagram: true, result: true, explanation: true, proposal: true, pass: 50, publishAt: "", groups: [], files: [] };
const text = (key, label, kind = "area") => [key, label, kind, 0, 0, true];
const schema = [
  ["", "Thông tin cơ bản"], ["title", "Tên bài tập"], ["desc", "Mô tả", "area"], text("instructions", "Hướng dẫn"), text("objectives", "Mục tiêu học tập"),
  ["", "Thời hạn"], text("start", "Bắt đầu", "datetime-local"), ["due", "Hạn nộp", "datetime-local"], ["attempts", "Số lần nộp tối đa", ["1", "2", "3", "5", "10"]], ["late", "Nộp muộn", ["Cho phép", "Không cho phép"]], ["resubmit", "Cho nộp lại", "check"], ["grace", "Gia hạn thêm (giờ)", "number", 0, 168],
  ["", "Yêu cầu kiến trúc"], text("allowed", "Kiểu kiến trúc được phép"), text("required", "Thành phần bắt buộc"), text("restricted", "Thành phần bị cấm"), text("links", "Kết nối bắt buộc"), text("minimum", "Yêu cầu tối thiểu"),
  ["", "Cấu hình mô phỏng"], ["distribution", "Phân phối đến", ["Poisson", "Đều", "Cố định"]], ["rate", "Tốc độ đến (req/s)", "number", 1], ["duration", "Thời lượng (giây)", "number", 1], ["warmup", "Khởi động (giây)", "number", 0], ["service", "Thời gian phục vụ (ms)", "number", 1], text("resources", "Giới hạn tài nguyên"), text("queue", "Tham số hàng đợi"), text("targets", "Mục tiêu hiệu năng"),
  ["", "Yêu cầu bài nộp"], ["diagram", "Sơ đồ kiến trúc", "check"], ["result", "Kết quả mô phỏng", "check"], ["explanation", "Giải thích", "check"], ["proposal", "Đề xuất cải tiến", "check"],
  ["", "Chấm điểm và công bố"], ["pass", "Điểm đạt", "number", 0, 100], text("publishAt", "Ngày công bố", "datetime-local"), ["status", "Trạng thái", [DRAFT, LIVE, CLOSED, ARCHIVED]],
];

export default function Assignments({ d, role, update, go, can, creating = false, cls = null, classes = [] }: any) {
  const [mode, setMode] = useState(creating ? "create" : ""),
    [item, setItem] = useState<any>(creating ? { ...BLANK, title: "", due: "", status: DRAFT, rubric: DEF } : null);
  const meta = d.meta || {};
  const rows = d.assignments
    .map((title) => {
      const m = { ...BLANK, due: "2026-06-24T23:59", status: LIVE, ...meta[title] };
      const count = (d.allSnapshots || d.snapshots).filter((s) => s.task === title).length;
      return { ...m, title, count, mine: count ? "Đã nộp" : new Date(m.due) < new Date() ? "Quá hạn" : "Chưa nộp" };
    })
    .filter((r) => role === 1 || !cls || [ALL, cls[0]].includes(r.classCode))
    .filter((r) => role === 1 || (r.status === LIVE && (!r.publishAt || new Date(r.publishAt) <= new Date())) || r.status === CLOSED);
  const close = () => { setMode(""); if (creating) go("task"); };
  const show = (next, row) => { setItem(row); setMode(next); };

  const rubrics = d.rubrics || [];
  const rubricName = (title) => rubrics.find((r) => r.task === title && r.id !== "default")?.name || DEF;
  const details = (x) => [
    ["Lớp", x.classCode],
    ...schema.filter(([k]) => k && k !== "title" && k !== "status").map(([k, label, kind]: any) => [label, kind === "check" ? !!x[k] : kind === "datetime-local" ? date(x[k]) : x[k]]),
    ["Rubric", rubricName(x.title)], ["Nhóm nhận bài", x.groups.join(", ") || "Tất cả"], ["Tệp đính kèm", x.files.join(", ")], ["Trạng thái", x[role === 1 ? "status" : "mine"]], ["Lượt nộp", role === 1 ? x.count : x.count + "/" + x.attempts],
  ];
  function save({ title, count, mine, rubric, ...rest }, old?) {
    const name = title.trim();
    const nextMeta = { ...meta };
    if (old) delete nextMeta[old];
    nextMeta[name] = rest;
    const linked = rubrics.map((r) => {
      if (rubric !== undefined && r.id !== "default" && r.name === rubric) return { ...r, task: name };
      if (old && r.task === old) return { ...r, task: rubric === undefined ? name : "Chưa gắn" };
      return r;
    });
    update({
      meta: nextMeta,
      ...(d.rubrics ? { rubrics: linked } : {}),
      assignments: old ? d.assignments.map((t) => (t === old ? name : t)) : [...d.assignments, name],
      ...(!old || d.task === old ? { task: name } : {}),
    });
    close();
  }
  const extra = (v, set) => (
    <div className="stack">
      <label>Rubric
        <select value={v.rubric} onChange={(e) => set({ ...v, rubric: e.target.value })}>
          {[DEF, ...rubrics.filter((r) => r.id !== "default").map((r) => r.name)].map((n) => <option key={n}>{n}</option>)}
        </select>
      </label>
      <p>Nhóm nhận bài (không chọn nghĩa là tất cả)</p>
      <div className="row flex-wrap">
        {d.groups.map((g) => (
          <label className="ad-toggle" key={g}>{g}<input type="checkbox" checked={v.groups.includes(g)} onChange={() => set({ ...v, groups: v.groups.includes(g) ? v.groups.filter((x) => x !== g) : [...v.groups, g] })} /></label>
        ))}
      </div>
      <label>Tệp đính kèm (bản demo chỉ lưu tên tệp)<input type="file" multiple onChange={(e) => set({ ...v, files: [...new Set([...v.files, ...Array.from(e.target.files || []).map((f) => f.name)])] })} /></label>
      {v.files.map((n) => <button type="button" key={n} onClick={() => set({ ...v, files: v.files.filter((x) => x !== n) })}>Gỡ {n}</button>)}
    </div>
  );
  const validate = (v) => {
    const name = v.title.trim();
    const unknown = (v.required + "," + v.restricted).split(/[,;·\n]+/).map((x) => x.trim()).filter((x) => x && !names.some((n) => n.toLowerCase() === x.toLowerCase()));
    if (unknown.length) return "Không có thành phần: " + unknown.join(", ") + ". Tên hợp lệ: " + names.join(", ");
    if (v.start && v.due <= v.start) return "Hạn nộp phải sau thời điểm bắt đầu.";
    if (v.publishAt && v.publishAt > v.due) return "Ngày công bố phải trước hạn nộp.";
    if (+v.warmup >= +v.duration) return "Thời gian khởi động phải ngắn hơn thời lượng mô phỏng.";
    if (mode === "edit" && item.count && v.status === DRAFT) return "Bài đã có bài nộp nên không thể về nháp.";
    if (rubrics.some((r) => r.name === v.rubric && r.id !== "default" && d.assignments.includes(r.task) && (mode !== "edit" || r.task !== item.title))) return "Rubric này đang gắn với bài khác, hãy nhân bản rubric.";
    if (d.assignments.some((t) => t === name && (mode !== "edit" || t !== item.title))) return "Tên bài tập đã tồn tại.";
    if (mode === "edit" && item.count && name !== item.title) return "Bài đã có bài nộp nên không thể đổi tên.";
    return "";
  };
  function remove() {
    const nextMeta = { ...meta };
    delete nextMeta[item.title];
    const left = d.assignments.filter((t) => t !== item.title);
    update({ assignments: left, meta: nextMeta, ...(d.task === item.title ? { task: left[0] || "" } : {}) });
    close();
  }
  const status = role === 1 ? "status" : "mine";

  return (
    <div className="ad ad-grid">
      {role === 1 && can("task", 1) && (
        <div className="row justify-end">
          <button className="primary" onClick={() => show("create", { ...BLANK, title: "", due: "", status: DRAFT, rubric: DEF })}>
            <Plus /> Tạo bài tập
          </button>
        </div>
      )}
      <Grid
        rows={rows}
        heads="Bài tập|Hạn nộp|Lượt nộp|Trạng thái"
        search={(r) => r.title + " " + r.desc}
        filters={{ [status]: ["Trạng thái", role === 1 ? [DRAFT, LIVE, CLOSED, ARCHIVED] : ["Chưa nộp", "Đã nộp", "Quá hạn"]] }}
        sort={{ due: "Hạn nộp", title: "Tên bài tập" }}
        cells={(r) => [r.title, date(r.due), r.count, <Flag value={r[status]} />]}
        open={(r) => show("view", r)}
      />
      {mode === "view" && (
        <Modal title={item.title} close={close}>
          <Detail rows={details(item)} />
          <div className="row flex-wrap">
            <button className="primary" onClick={() => { update({ task: item.title }); close(); go("task"); }}>
              Mở chi tiết
            </button>
            {role === 1 && can("task", 3) && (
              <>
                <button onClick={() => show("edit", { ...item, rubric: rubricName(item.title) })}>Chỉnh sửa</button>
                <button onClick={() => show("copy", { ...item, title: item.title + " (bản sao)", status: DRAFT, rubric: DEF })}>Nhân bản</button>
                {item.status !== LIVE && <button onClick={() => save({ ...item, status: LIVE }, item.title)}>Công bố</button>}
                {item.status === LIVE && !item.count && <button onClick={() => save({ ...item, status: DRAFT }, item.title)}>Hủy công bố</button>}
                {item.status === LIVE && <button onClick={() => save({ ...item, status: CLOSED }, item.title)}>Đóng bài</button>}
                {item.status !== ARCHIVED && <button onClick={() => save({ ...item, status: ARCHIVED }, item.title)}>Lưu trữ</button>}
                {item.status === DRAFT && !item.count && <button className="danger" onClick={() => setMode("delete")}>Xóa</button>}
              </>
            )}
          </div>
        </Modal>
      )}
      {["create", "edit", "copy"].includes(mode) && (
        <EditorForm
          title={mode === "edit" ? "Chỉnh sửa bài tập" : "Tạo bài tập"}
          initial={item}
          schema={[...schema.slice(0, 2), ["classCode", "Lớp nhận bài", [ALL, ...classes.map((c) => c[0])]], ...schema.slice(2)]}
          validate={validate}
          close={close}
          save={(v) => save(v, mode === "edit" ? item.title : undefined)}
          children={extra}
          confirm={mode === "edit" && item.count ? "Bài tập đã có bài nộp. Thay đổi có thể ảnh hưởng đến nhóm đã nộp." : ""}
        />
      )}
      {mode === "delete" && (
        <Confirm title="Xóa bài nháp" close={close} ok={remove}>Xóa vĩnh viễn “{item.title}”?</Confirm>
      )}
    </div>
  );
}
