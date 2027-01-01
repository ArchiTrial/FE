import { useState } from "react";
import { Modal } from "@/components/ui";
import { Grid, EditorForm, Confirm, Detail, Flag, csv } from "@/components/DataGrid";
import "@/features/admin/admin.css";
import { submissionsOf, total } from "@/features/classroom/records";
import { seed, others, GONE } from "@/features/classroom/Groups";

const ON = "Đang học",
  LEFT = "Đã rời lớp",
  STATUS = [ON, "Đang mời", "Tạm dừng", LEFT],
  NONE = "Chưa có nhóm";

export const roster = (data, classes) =>
  data.enrollments ||
  [data.members[0], ...others].map((name, i) => ({
    id: "E" + i,
    name,
    sid: "SE19000" + i,
    email: `sv${i}@demo.edu.vn`,
    code: classes[0]?.[0],
    date: "2026-05-11",
    status: ON,
    note: "",
  }));

export default function Students({ data, update, classes, notify, can, go }) {
  const [form, setForm] = useState<any>(null),
    [sel, setSel] = useState(""),
    [ask, setAsk] = useState(false);
  if (!classes.length) {
    return (
      <div className="stack">
        <h1>Sinh viên</h1>
        <div className="box stack">
          <p>Bạn chưa có lớp học nào. Hãy tạo lớp trước khi quản lý sinh viên.</p>
          <div className="row">
            <button className="primary" onClick={() => go?.("class")}>
              Mở Lớp học của tôi
            </button>
          </div>
        </div>
      </div>
    );
  }
  const me = data.members[0],
    main = classes[0]?.[0];
  const raw = (n) => (n === me ? "@me" : n);
  const info = (id) => ({ max: 5, members: [], leader: "", ...seed[id], ...data.groupMeta?.[id] });
  const groupIds = data.groups.filter((id) => info(id).status !== GONE);
  const list = roster(data, classes);
  const codeOf = (id) => info(id).classCode || "SE1845";
  const rows = list.map((e) => {
    const group =
      groupIds.find((id) => codeOf(id) === e.code && info(id).members.includes(raw(e.name))) ||
      NONE;
    const unit = data.units.find((u) =>
      group === NONE ? !u.gid && u.name === e.name : u.gid === group,
    );
    const tasks = data.assignments.filter((t) =>
        [undefined, "", "Tất cả lớp", e.code].includes(data.meta?.[t]?.classCode),
      ),
      subs = submissionsOf(unit?.record).filter((x) => tasks.includes(x.task)),
      s = { snapshots: unit?.record.snapshots || [] },
      done = subs.length;
    const scores = subs.map(total).filter((x) => x !== null) as number[];
    const feedback = subs
      .map((x) => x.published?.feedback && x.task + ": " + x.published.feedback)
      .filter(Boolean)
      .join("; ");
    return {
      ...e,
      group,
      s,
      feedback,
      progress: e.code === main || group !== NONE ? `${done}/${tasks.length}` : "0/0",
      score: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : "—",
    };
  });
  const item = rows.find((r) => r.id === sel);

  const [picked, setPicked] = useState<string[]>([]),
    [bulk, setBulk] = useState(false);
  function apply(entries, target) {
    const next = [
      ...list.map((e) => entries.find((x) => x.id === e.id) || e),
      ...entries.filter((x) => !list.some((e) => e.id === x.id)),
    ];
    const groupMeta = { ...data.groupMeta };
    groupIds.forEach((id) => {
      const g = info(id),
        who = entries
          .filter((e) => [e.code, list.find((x) => x.id === e.id)?.code].includes(codeOf(id)))
          .map((e) => raw(e.name));
      const joining = entries
        .filter((e) => id === target && e.code === codeOf(id))
        .map((e) => raw(e.name));
      if (!who.length || (id !== target && !g.members.some((m) => who.includes(m)))) return;
      const members = [...g.members.filter((m) => !who.includes(m)), ...joining];
      groupMeta[id] = {
        ...data.groupMeta?.[id],
        members,
        leader: members.includes(g.leader) ? g.leader : members[0] || "",
      };
    });
    // TODO(BE): Remove legacy `members` array sync once all views read class_enrollments directly.
    update({
      enrollments: next,
      groupMeta,
      ...(main === "SE1845"
        ? {
            members: [
              me,
              ...next
                .filter((e) => e.code === main && e.status === ON && e.name !== me)
                .map((e) => e.name),
            ],
          }
        : {}),
    });
    setPicked([]);
    notify("Đã cập nhật sinh viên");
  }
  const store = (entry, target) => apply([entry], target);
  const chosen = list.filter((e) => picked.includes(e.id) && e.name !== me);
  function moveGroup(target) {
    const movable = chosen.filter(
      (e) => e.status === ON && (target === NONE || e.code === codeOf(target)),
    );
    if (!movable.length) return notify("Chỉ chuyển được sinh viên đang học, cùng lớp với nhóm");
    if (
      target !== NONE &&
      new Set([...info(target).members, ...movable.map((e) => raw(e.name))]).size > info(target).max
    )
      return notify("Nhóm không đủ chỗ");
    apply(movable, target);
  }
  const addTo = (code) =>
    apply(
      chosen
        .filter(
          (e) =>
            !list.some(
              (x) =>
                x.code === code && (x.email === e.email || x.sid === e.sid || x.name === e.name),
            ),
        )
        .map((e, i) => ({ ...e, id: "E" + Date.now() + i, code, status: ON })),
      NONE,
    );
  function save({ s, feedback, progress, score, group, ...entry }) {
    store(
      {
        ...entry,
        id: entry.id || "E" + Date.now(),
        name: entry.name.trim(),
        email: entry.email.trim().toLowerCase(),
        sid: entry.sid.trim().toUpperCase(),
      },
      entry.status === LEFT ? NONE : group,
    );
    setForm(null);
  }
  function validate(v) {
    const same = list.filter((e) => e.id !== v.id && e.code === v.code);
    if (!/^\S+@\S+\.\S+$/.test(v.email.trim())) return "Email không hợp lệ.";
    if (
      same.some(
        (e) => e.email === v.email.trim().toLowerCase() || e.sid === v.sid.trim().toUpperCase(),
      )
    )
      return "Email hoặc mã sinh viên đã có trong lớp này.";
    if (same.some((e) => e.name === v.name.trim()))
      return "Họ tên đã có trong lớp, hãy thêm ký hiệu phân biệt.";
    if (v.name.trim() === me && v.status !== ON)
      return "Không thể đổi trạng thái tài khoản demo đang đăng nhập phía sinh viên.";
    if (v.group !== NONE && codeOf(v.group) !== v.code) return "Nhóm này không thuộc lớp đã chọn.";
    if (
      v.group !== NONE &&
      !info(v.group).members.includes(raw(v.name.trim())) &&
      info(v.group).members.length >= info(v.group).max
    )
      return "Nhóm đã đủ thành viên.";
    return "";
  }
  async function importCsv(file) {
    if (!file) return;
    const added: any[] = [];
    (await file.text())
      .replace(/^\ufeff/, "")
      .split(/\r?\n/)
      .forEach((line, i) => {
        const [sid = "", name = "", email = "", cls = ""] = line
          .split(",")
          .map((x) => x.replaceAll('"', "").trim());
        const code = classes.some((c) => c[0] === cls) ? cls : main;
        if (
          !sid ||
          !name ||
          !/^\S+@\S+\.\S+$/.test(email) ||
          [...list, ...added].some(
            (e) =>
              e.code === code &&
              (e.sid === sid.toUpperCase() || e.email === email.toLowerCase() || e.name === name),
          )
        )
          return;
        added.push({
          id: "E" + Date.now() + i,
          sid: sid.toUpperCase(),
          name,
          email: email.toLowerCase(),
          code,
          date: new Date().toISOString().slice(0, 10),
          status: ON,
          note: "",
        });
      });
    const next = [...list, ...added];
    // TODO(BE): Remove legacy `members` array sync once all views read class_enrollments directly.
    update({
      enrollments: next,
      ...(main === "SE1845"
        ? {
            members: [
              me,
              ...next
                .filter((e) => e.code === main && e.status === ON && e.name !== me)
                .map((e) => e.name),
            ],
          }
        : {}),
    });
    notify(`Đã nhập ${added.length} sinh viên, bỏ qua dòng trùng hoặc thiếu`);
  }
  const schema = [
    ["name", "Họ tên"],
    ["sid", "Mã sinh viên"],
    ["email", "Email"],
    ["code", "Lớp", classes.map((c) => c[0])],
    ["group", "Nhóm", [NONE, ...groupIds]],
    ["status", "Trạng thái", STATUS],
    ["note", "Ghi chú của giảng viên", "area", 0, 0, true],
  ];

  return (
    <div className="ad ad-grid">
      <div className="row justify-between">
        <h1>Sinh viên</h1>
        <div className="row">
          <button
            onClick={() =>
              csv("sinh-vien", [
                ["MSSV", "Họ tên", "Email", "Lớp", "Nhóm", "Trạng thái"],
                ...rows.map((r) => [r.sid, r.name, r.email, r.code, r.group, r.status]),
              ])
            }
          >
            Xuất CSV
          </button>
          {can("class", 1) && (
            <label>
              Nhập CSV (MSSV, Họ tên, Email, Lớp)
              <input
                type="file"
                accept=".csv"
                onChange={(e) => {
                  importCsv(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
          )}
          {can("class", 1) && (
            <button
              className="primary"
              onClick={() =>
                setForm({
                  id: "",
                  name: "",
                  sid: "",
                  email: "",
                  code: main,
                  group: NONE,
                  status: ON,
                  note: "",
                  date: new Date().toISOString().slice(0, 10),
                })
              }
            >
              Thêm sinh viên
            </button>
          )}
        </div>
      </div>
      {picked.length > 0 && can("class", 3) && (
        <div className="row flex-wrap">
          <strong>Đã chọn {picked.length}</strong>
          <select aria-label="Chuyển nhóm" value="" onChange={(e) => moveGroup(e.target.value)}>
            <option value="" disabled>
              Chuyển nhóm…
            </option>
            {[NONE, ...groupIds].map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
          <button
            onClick={() => {
              const n = chosen.filter((e) => e.status === "Đang mời").length;
              notify(
                n
                  ? `Đã ghi nhận gửi lại ${n} lời mời (mẫu, chưa gửi email thật)`
                  : "Hãy chọn sinh viên có trạng thái Đang mời",
              );
            }}
          >
            Gửi lại lời mời (mẫu)
          </button>
          <select aria-label="Thêm vào lớp" value="" onChange={(e) => addTo(e.target.value)}>
            <option value="" disabled>
              Thêm vào lớp…
            </option>
            {classes.map((c) => (
              <option key={c[0]}>{c[0]}</option>
            ))}
          </select>
          <button className="danger" onClick={() => setBulk(true)}>
            Xóa khỏi lớp
          </button>
        </div>
      )}
      {bulk && (
        <Confirm
          title="Xóa nhiều sinh viên"
          close={() => setBulk(false)}
          ok={() => {
            apply(
              chosen.map((e) => ({ ...e, status: LEFT })),
              NONE,
            );
            setBulk(false);
          }}
        >
          Xóa {chosen.length} sinh viên khỏi lớp? Bài nộp và điểm vẫn được giữ.
        </Confirm>
      )}
      <Grid
        rows={rows}
        heads="MSSV|Họ tên|Email|Lớp|Nhóm|Đã nộp|Điểm TB|Trạng thái|Chọn"
        search={(r) => r.name + " " + r.email + " " + r.sid}
        filters={{
          code: ["Lớp", classes.map((c) => c[0])],
          group: ["Nhóm", [NONE, ...groupIds]],
          status: ["Trạng thái", STATUS],
          progress: ["Tiến độ nộp", [...new Set(rows.map((r) => r.progress))]],
        }}
        sort={{ name: "Họ tên", sid: "MSSV" }}
        cells={(r) => [
          r.sid,
          r.name,
          r.email,
          r.code,
          r.group,
          r.progress,
          r.score,
          <Flag value={r.status} />,
          <input
            type="checkbox"
            aria-label={"Chọn " + r.name}
            checked={picked.includes(r.id)}
            onClick={(e) => e.stopPropagation()}
            onChange={() =>
              setPicked(
                picked.includes(r.id) ? picked.filter((x) => x !== r.id) : [...picked, r.id],
              )
            }
          />,
        ]}
        open={(r) => setSel(r.id)}
      />
      {item && !form && !ask && (
        <Modal title={item.name} close={() => setSel("")}>
          <Detail
            rows={[
              ["MSSV", item.sid],
              ["Email", item.email],
              ["Lớp", item.code],
              ["Ngày ghi danh", item.date],
              ["Nhóm", item.group],
              ["Trạng thái", item.status],
              ["Ghi chú", item.note],
              ["Bài đã nộp", item.s?.snapshots.map((x, i) => `Lần ${i + 1}: ${x.task}`).join("; ")],
              ["Điểm", item.score],
              ["Nhận xét", item.feedback],
            ]}
          />
          {can("class", 3) && (
            <div className="row">
              <button className="primary" onClick={() => setForm(item)}>
                Chỉnh sửa
              </button>
              {item.status === LEFT ? (
                <button
                  onClick={() => store({ ...list.find((e) => e.id === item.id), status: ON }, NONE)}
                >
                  Khôi phục
                </button>
              ) : (
                item.name !== me && (
                  <button className="danger" onClick={() => setAsk(true)}>
                    Xóa khỏi lớp
                  </button>
                )
              )}
            </div>
          )}
        </Modal>
      )}
      {form && (
        <EditorForm
          title={form.id ? "Chỉnh sửa ghi danh" : "Thêm sinh viên"}
          initial={form}
          schema={schema}
          locked={form.id ? ["name", "sid", "email", "code"] : []}
          validate={validate}
          close={() => setForm(null)}
          save={save}
        />
      )}
      {ask && item && (
        <Confirm
          title="Xóa khỏi lớp"
          close={() => setAsk(false)}
          ok={() => {
            store({ ...list.find((e) => e.id === item.id), status: LEFT }, NONE);
            setAsk(false);
          }}
        >
          Xóa {item.name} khỏi lớp và nhóm? Tài khoản, bài nộp và điểm vẫn được giữ.
        </Confirm>
      )}
    </div>
  );
}
