import { useState } from "react";
import { Plus } from "lucide-react";
import { Modal } from "@/components/ui";
import { Grid, EditorForm, Confirm, Detail, Flag } from "@/features/admin/shared";
import "@/features/admin/admin.css";

export const OPEN = "Đang mở", CLOSED = "Đã đóng", GONE = "Đã giải thể";
const WAIT = "Đang chờ", YES = "Đã chấp nhận", NO = "Đã từ chối", CANCEL = "Đã hủy";
export const others = ["Phạm Tuấn Kiệt", "Lê Hà My", "Đỗ Nhật Minh", "Lê Thảo Vy", "Ngô Gia Huy", "Hoàng Hà My", "Phan Minh Khang"];
export const seed = {
  A01: { members: ["@me", others[0], others[1]], leader: "@me" },
  A02: { members: [others[2], others[3]], leader: others[2] },
  B03: { members: [others[4], others[5]], leader: others[4] },
};

export default function Groups({ d, role, update, notify, can, code }: any) {
  const [mode, setMode] = useState(""), [item, setItem] = useState<any>(null);
  const me = d.members[0];
  const label = (n) => (n === "@me" ? me : n);
  const raw = (n) => (n === me ? "@me" : n);
  const pool = [...new Set<string>([...(d.enrollments ? d.members : [me, ...others]), ...(d.students || [])])];
  const groups = d.groups.map((id) => ({ id, name: id, desc: "", max: 5, status: OPEN, members: [], leader: "", ...seed[id], ...d.groupMeta?.[id] })).filter((g: any) => (g.classCode || "SE1845") === code);
  const requests = d.groupRequests || [{ id: "R1", group: "A01", who: others[6], type: "join", status: WAIT }];
  const mine = groups.find((g) => g.status !== GONE && g.members.includes("@me"));
  const teacher = role === 1 && can("groups", 3);
  const leads = (g) => !!g && g.status !== GONE && (teacher || (role === 0 && g.leader === "@me"));
  const groupOf = (who) => groups.find((g) => g.status !== GONE && g.members.includes(who));
  const nameOf = (id) => groups.find((g) => g.id === id)?.name || id;
  const close = () => setMode("");
  const show = (next, row) => { setItem(row); setMode(next); };

  function put(g, extra = {}) {
    const { id, ...data } = g;
    update({ groupMeta: { ...d.groupMeta, [id]: data }, ...extra });
  }
  function save(v) {
    const id = v.id || "G" + Date.now().toString(36).toUpperCase();
    put(
      { id, classCode: code, name: v.name.trim(), desc: v.desc, max: +v.max, status: v.status, members: v.members, leader: raw(v.leader) },
      v.id ? {} : { groups: [...d.groups, id] },
    );
    close();
    notify("Đã lưu nhóm");
  }
  function validate(v) {
    if (groups.some((g) => g.id !== v.id && g.name.toLowerCase() === v.name.trim().toLowerCase())) return "Tên nhóm đã tồn tại.";
    if (v.members.length > v.max) return "Vượt quá số thành viên tối đa.";
    if (!v.members.includes(raw(v.leader))) return "Trưởng nhóm phải là thành viên của nhóm.";
    if (role === 0 && !v.id && !v.members.includes("@me")) return "Bạn phải là thành viên của nhóm mình tạo.";
    const busy = v.members.find((m) => groupOf(m) && groupOf(m).id !== v.id);
    return busy ? label(busy) + " đã thuộc nhóm khác." : "";
  }
  function send(group, who, type) {
    if (requests.some((r) => r.group === group && r.who === who && r.status === WAIT)) return notify("Đã có yêu cầu đang chờ");
    update({ groupRequests: [...requests, { id: "R" + Date.now(), group, who, type, status: WAIT }] });
    close();
    notify(type === "join" ? "Đã gửi yêu cầu tham gia" : "Đã gửi lời mời");
  }
  function answer(r, status) {
    const next = requests.map((x) => (x.id === r.id ? { ...x, status } : x));
    if (status === YES) {
      const g = groups.find((x) => x.id === r.group);
      if (!g || g.status !== OPEN || g.members.length >= g.max) return notify("Nhóm đã đầy hoặc không nhận thành viên");
      if (groupOf(r.who)) return notify("Sinh viên đã thuộc một nhóm");
      put({ ...g, members: [...g.members, r.who] }, { groupRequests: next });
    } else update({ groupRequests: next });
    close();
    notify("Đã cập nhật: " + status);
  }
  const blank = { id: "", name: "", desc: "", max: 5, status: OPEN, members: role === 0 ? ["@me"] : [], leader: me };
  const visible = requests.filter((r) => groups.some((g) => g.id === r.group)).filter((r) => role === 1 || r.who === "@me" || (mine?.leader === "@me" && r.group === mine.id));
  const canAnswer = (r) => (r.type === "join" ? leads(groups.find((g) => g.id === r.group)) : role === 0 && r.who === "@me");
  const canCancel = (r) => (r.type === "join" ? role === 0 && r.who === "@me" : leads(groups.find((g) => g.id === r.group)));

  return (
    <div className="ad ad-grid">
      <div className="row justify-between">
        <p>{role === 0 ? (mine ? "Nhóm của bạn: " + mine.name : "Bạn chưa có nhóm.") : groups.length + " nhóm"}</p>
        {((role === 0 && !mine) || (role === 1 && can("groups", 1))) && (
          <button className="primary" onClick={() => show("edit", blank)}><Plus /> Tạo nhóm</button>
        )}
      </div>
      <Grid
        rows={groups}
        heads="Nhóm|Trưởng nhóm|Thành viên|Trạng thái"
        search={(g) => g.name + " " + g.members.map(label).join(" ")}
        filters={{ status: ["Trạng thái", [OPEN, CLOSED, GONE]] }}
        sort={{ name: "Tên nhóm" }}
        cells={(g) => [g.name, label(g.leader) || "—", g.members.length + "/" + g.max, <Flag value={g.status} />]}
        open={(g) => show("view", g)}
      />
      <h2>Lời mời và yêu cầu tham gia</h2>
      <Grid
        rows={visible}
        heads="Sinh viên|Nhóm|Loại|Trạng thái"
        search={(r) => label(r.who) + " " + nameOf(r.group)}
        filters={{ status: ["Trạng thái", [WAIT, YES, NO, CANCEL]] }}
        cells={(r) => [label(r.who), nameOf(r.group), r.type === "join" ? "Xin tham gia" : "Lời mời", <Flag value={r.status} />]}
        open={(r) => show("request", r)}
      />
      {mode === "view" && (
        <Modal title={"Nhóm " + item.name} close={close}>
          <Detail rows={[["Mã nhóm", item.id], ["Mô tả", item.desc], ["Trưởng nhóm", label(item.leader)], ["Thành viên", item.members.map(label).join(", ")], ["Trạng thái", item.status]]} />
          <div className="row flex-wrap">
            {leads(item) && (
              <>
                <button className="primary" onClick={() => show("edit", { ...item, leader: label(item.leader) })}>Sửa và quản lý thành viên</button>
                <button onClick={() => setMode("invite")}>Mời thành viên</button>
                <button className="danger" onClick={() => setMode("disband")}>Giải thể</button>
              </>
            )}
            {role === 0 && !mine && item.status === OPEN && <button onClick={() => send(item.id, "@me", "join")}>Xin tham gia</button>}
            {role === 0 && mine?.id === item.id && item.leader !== "@me" && <button onClick={() => setMode("leave")}>Rời nhóm</button>}
            {teacher && item.status === GONE && item.id !== "A01" && <button className="danger" onClick={() => setMode("delete")}>Xóa hẳn</button>}
          </div>
        </Modal>
      )}
      {mode === "edit" && (
        <EditorForm
          title={item.id ? "Chỉnh sửa nhóm" : "Tạo nhóm"}
          initial={item}
          schema={[["name", "Tên nhóm"], ["desc", "Mô tả", "area", 0, 0, true], ["max", "Số thành viên tối đa", "number", 1, 10], ["status", "Trạng thái", [OPEN, CLOSED]], ["leader", "Trưởng nhóm", pool]]}
          validate={validate}
          close={close}
          save={save}
        >
          {(v, set) => (
            <fieldset className="stack">
              <legend>Thành viên</legend>
              {pool.map((n) => (
                <label className="ad-toggle" key={n}>
                  {n}
                  <input type="checkbox" checked={v.members.includes(raw(n))} onChange={(e) => set({ ...v, members: e.target.checked ? [...v.members, raw(n)] : v.members.filter((m) => m !== raw(n)) })} />
                </label>
              ))}
            </fieldset>
          )}
        </EditorForm>
      )}
      {mode === "invite" && (
        <Modal title={"Mời vào nhóm " + item.name} close={close}>
          {pool.filter((n) => !groupOf(raw(n))).map((n) => (
            <button key={n} onClick={() => send(item.id, raw(n), "invite")}>{n}</button>
          ))}
          {pool.every((n) => groupOf(raw(n))) && <p>Tất cả sinh viên đã có nhóm.</p>}
        </Modal>
      )}
      {mode === "request" && (
        <Modal title={label(item.who) + " · " + nameOf(item.group)} close={close}>
          <p>Trạng thái: {item.status}</p>
          {item.status === WAIT && (
            <div className="row">
              {canAnswer(item) && (
                <>
                  <button className="primary" onClick={() => answer(item, YES)}>Chấp nhận</button>
                  <button onClick={() => answer(item, NO)}>Từ chối</button>
                </>
              )}
              {canCancel(item) && <button onClick={() => answer(item, CANCEL)}>Hủy</button>}
            </div>
          )}
        </Modal>
      )}
      {["disband", "leave", "delete"].includes(mode) && (
        <Confirm
          title={mode === "leave" ? "Rời nhóm" : mode === "delete" ? "Xóa nhóm" : "Giải thể nhóm"}
          close={close}
          ok={() => {
            if (mode === "delete") update({ groups: d.groups.filter((x) => x !== item.id) });
            else if (mode === "leave") put({ ...item, members: item.members.filter((m) => m !== "@me") });
            else put({ ...item, status: GONE, members: [], leader: "" }, { groupRequests: requests.map((r) => (r.group === item.id && r.status === WAIT ? { ...r, status: CANCEL } : r)) });
            close();
          }}
        >
          Xác nhận thao tác với nhóm {item.name}? Bài nộp và lịch sử mô phỏng vẫn được giữ.
        </Confirm>
      )}
    </div>
  );
}
