import { Announcements } from "@/features/classroom/Extras";
import ClassOverview from "@/features/classroom/ClassOverview";
import { roster } from "./Students";
import { useEffect, useState } from "react";
import { QrCode, UsersRound, BookOpen, ClipboardList, ArrowLeft } from "lucide-react";
import { Grid, EditorForm, Confirm, Flag, Choices } from "@/components/DataGrid";
import "@/features/admin/admin.css";
import { taskView } from "@/features/classroom/records";
import { statusOf } from "@/features/classroom/SubmissionFlow";
import { GenerateJoinCodeModal, formatOtp } from "@/features/classroom/ClassJoinModal";

const ARCHIVED = "Lưu trữ",
  STATUS = ["Đang mở", "Nháp", "Đã kết thúc", ARCHIVED],
  TERMS = ["Spring", "Summer", "Fall"];
const base = {
  desc: "",
  semester: "Summer",
  year: "2026",
  department: "Software Engineering",
  max: 30,
  start: "2026-05-11",
  end: "2026-08-30",
  status: "Đang mở",
  created: "",
  enrollExpires: "",
  enrollMax: 50,
  enrollUsed: 0,
};
const schema = [
  ["name", "Tên lớp"],
  ["code", "Mã lớp"],
  ["desc", "Mô tả", "area", 0, 0, true],
  ["semester", "Học kỳ", TERMS],
  ["year", "Năm học"],
  ["department", "Khoa"],
  ["max", "Sĩ số tối đa", "number", 1, 500],
  ["enrollCode", "Mã ghi danh"],
  ["enrollExpires", "Hạn mã ghi danh", "date", 0, 0, true],
  ["enrollMax", "Số lượt dùng mã tối đa", "number", 1, 500],
  ["status", "Trạng thái", STATUS],
];

export default function Classes({
  data,
  update,
  classes,
  all,
  setClasses,
  notify,
  can,
  account,
  go,
  setTaskDetail,
  onRenameClassCode,
  openedClass = "",
  setOpenedClass,
}) {
  const [sel, setSelState] = useState(openedClass),
    [tab, setTab] = useState(0),
    [form, setForm] = useState<any>(null),
    [ask, setAsk] = useState(""),
    [qrOpen, setQrOpen] = useState(false);
  useEffect(() => {
    setSelState(openedClass || "");
  }, [openedClass]);
  const setSel = (code: string) => {
    setSelState(code);
    setOpenedClass?.(code);
  };
  const meta = data.classMeta || {};
  const groupsOf = (code) =>
    data.groups.filter((id) => (data.groupMeta?.[id]?.classCode || "SE1845") === code);
  const tasksOf = (code) =>
    data.assignments.filter((t) =>
      [undefined, "", "Tất cả lớp", code].includes(data.meta?.[t]?.classCode),
    );
  const rows = classes.map(([code, name], i) => ({
    ...base,
    enrollCode: code + "-JOIN",
    ...meta[code],
    code,
    name,
    i,
    students: roster(data, classes).filter((e) => e.code === code && e.status === "Đang học")
      .length,
    groups: groupsOf(code).length,
    tasks: tasksOf(code).length,
  }));
  const item = rows.find((r) => r.code === sel);

  function save({ i, students, groups, tasks, code, name, ...rest }) {
    const c = code.trim().toUpperCase(),
      next = { ...meta };
    const oldCode = i !== undefined ? classes[i]?.[0] : undefined;
    const prevMeta = oldCode ? meta[oldCode] : undefined;
    if (oldCode) delete next[oldCode];
    next[c] = {
      ...rest,
      ownerId: prevMeta?.ownerId || account.id,
      ownerName: prevMeta?.ownerName || account.name,
      enrollCode: rest.enrollCode.trim(),
      created: rest.created || new Date().toISOString().slice(0, 10),
    };
    const row = [c, name.trim()];
    setClasses(i === undefined ? [...classes, row] : classes.map((x, j) => (j === i ? row : x)));
    const renamed = !!oldCode && oldCode !== c;
    const nextGroupMeta = renamed
      ? Object.fromEntries(
          Object.entries<any>(data.groupMeta || {}).map(([gid, g]) => [
            gid,
            (g.classCode || "SE1845") === oldCode ? { ...g, classCode: c } : g,
          ]),
        )
      : data.groupMeta;
    const nextTaskMeta = renamed
      ? Object.fromEntries(
          Object.entries<any>(data.meta || {}).map(([t, m]) => [
            t,
            m.classCode === oldCode ? { ...m, classCode: c } : m,
          ]),
        )
      : data.meta;
    let nextRanking = data.ranking;
    if (renamed && data.ranking?.snapshots) {
      const snaps: Record<string, any> = {};
      Object.entries<any>(data.ranking.snapshots).forEach(([k, s]) => {
        const nk = s?.code === oldCode ? `${c}|${s.task}|${s.type}` : k;
        snaps[nk] = {
          ...s,
          ...(s?.code === oldCode ? { code: c } : {}),
          ...(s?.classCodes
            ? { classCodes: s.classCodes.map((cc) => (cc === oldCode ? c : cc)) }
            : {}),
          ...(s?.rows
            ? { rows: s.rows.map((r) => (r.code === oldCode ? { ...r, code: c } : r)) }
            : {}),
        };
      });
      nextRanking = {
        ...data.ranking,
        ...(data.ranking.code === oldCode ? { code: c } : {}),
        snapshots: snaps,
      };
    }
    update({
      notices: data.notices?.map((n) => (n.code === oldCode ? { ...n, code: c } : n)),
      classMeta: next,
      ...(renamed ? { groupMeta: nextGroupMeta, meta: nextTaskMeta, ranking: nextRanking } : {}),
      enrollments:
        i === undefined
          ? data.enrollments
          : roster(data, classes).map((e) => (e.code === oldCode ? { ...e, code: c } : e)),
    });
    if (renamed) onRenameClassCode?.(oldCode, c);
    setForm(null);
    if (sel) setSel(c);
    notify("Đã lưu lớp học");
  }
  function validate(v) {
    const oldCode = v.i !== undefined ? classes[v.i]?.[0] : undefined;
    const allRows = (all || classes).map(([code]) => ({
      code,
      enrollCode: meta[code]?.enrollCode || code + "-JOIN",
    }));
    if (
      allRows.some(
        (r) => r.code !== oldCode && r.code.toUpperCase() === v.code.trim().toUpperCase(),
      )
    )
      return "Mã lớp đã tồn tại.";
    if (allRows.some((r) => r.code !== oldCode && r.enrollCode === v.enrollCode.trim()))
      return "Mã ghi danh đã được dùng.";
    if (!v.start || !v.end || v.end <= v.start) return "Ngày kết thúc phải sau ngày bắt đầu.";
    if (!Number.isInteger(+v.max) || +v.max < Math.max(1, v.students || 0))
      return "Sĩ số tối đa phải là số nguyên, không nhỏ hơn số sinh viên hiện có.";
    return "";
  }
  function setStatus(status) {
    update({ classMeta: { ...meta, [item.code]: { ...meta[item.code], status } } });
    setAsk("");
    notify("Đã cập nhật trạng thái lớp");
  }
  function remove() {
    const next = { ...meta };
    delete next[item.code];
    setClasses(classes.filter((_, j) => j !== item.i));
    update({
      enrollments: roster(data, classes).filter((e) => e.code !== item.code),
      classMeta: next,
      class: data.class === item.i ? 0 : data.class > item.i ? data.class - 1 : data.class,
    });
    setAsk("");
    setSel("");
    notify("Đã xóa lớp học");
  }
  const lines = (list) =>
    list.length ? (
      <div className="box">
        {list.map((x) => (
          <p key={x}>{x}</p>
        ))}
      </div>
    ) : (
      <p>Lớp này chưa có dữ liệu.</p>
    );
  const content = () => {
    if (tab === 0) {
      const otpActive =
        !!item.enrollOtp &&
        (!item.enrollOtpExpiresAt || new Date(item.enrollOtpExpiresAt).getTime() > Date.now()) &&
        (!item.enrollOtpMax || (item.enrollOtpUsed || 0) < item.enrollOtpMax);
      return (
        <ClassOverview
          data={data}
          role={1}
          classItem={item}
          classes={classes}
          update={update}
          go={go}
          can={can}
          joinInfo={{
            code: item.enrollCode,
            usage: `${item.enrollUsed || 0}/${item.enrollMax || 50}`,
            expires: item.enrollExpires || "Không giới hạn",
            otp: item.enrollOtp
              ? `${formatOtp(item.enrollOtp)} · ${otpActive ? "Đang hoạt động" : "Hết hạn/hết lượt"} (${item.enrollOtpUsed || 0}/${item.enrollOtpMax || 50})`
              : "Chưa tạo",
          }}
          onOpenTask={(title) => {
            update({ task: title });
            setTaskDetail?.(title);
            go("task");
          }}
          quickActions={[
            { label: "Danh sách sinh viên", Icon: UsersRound, onClick: () => setTab(1) },
            { label: "Quản lý nhóm", Icon: UsersRound, onClick: () => setTab(2) },
            { label: "Bài tập của lớp", Icon: BookOpen, onClick: () => setTab(3) },
            { label: "Bài nộp", Icon: ClipboardList, onClick: () => setTab(4) },
          ]}
        />
      );
    }
    if (tab === 5)
      return (
        <Announcements
          data={data}
          update={update}
          code={item.code}
          canEdit={can("class", 1)}
          groups={groupsOf(item.code)}
        />
      );
    if (tab === 1)
      return lines(
        roster(data, classes)
          .filter((e) => e.code === item.code)
          .map((e) => e.name + ": " + e.status),
      );
    if (tab === 2) return lines(groupsOf(item.code).map((id) => data.groupMeta?.[id]?.name || id));
    if (tab === 3) return lines(tasksOf(item.code));
    const classTasks = tasksOf(item.code);
    return lines(
      data.units
        .filter((u) => groupsOf(item.code).includes(u.gid))
        .flatMap((u) =>
          (u.record.snapshots || [])
            .filter((s) => classTasks.includes(s.task))
            .map((s) => `${u.gid} · ${s.task}: ${statusOf(taskView(u.record, s.task))}`),
        ),
    );
  };

  return (
    <div className="ad ad-grid">
      {item ? (
        <>
          <div className="row flex-wrap">
            <button onClick={() => setSel("")}>
              <ArrowLeft size={15} />
              Quay lại danh sách
            </button>
            {can("class", 3) && (
              <>
                <button className="primary" onClick={() => setQrOpen(true)}>
                  <QrCode size={15} />
                  Tạo mã
                </button>
                <button onClick={() => setForm(item)}>
                  Chỉnh sửa
                </button>
                {item.status === ARCHIVED ? (
                  <button onClick={() => setStatus("Đang mở")}>Mở lại</button>
                ) : (
                  <button onClick={() => setAsk("archive")}>Lưu trữ</button>
                )}
                {item.groups === 0 &&
                  !data.units.some(
                    (u) =>
                      groupsOf(item.code).includes(u.gid) && (u.record.snapshots || []).length > 0,
                  ) && (
                    <button className="danger" onClick={() => setAsk("delete")}>
                      Xóa lớp
                    </button>
                  )}
              </>
            )}
          </div>
          <h1>
            {item.name} ({item.code})
          </h1>
          <Flag value={item.status} />
          {(item.groups > 0 ||
            data.units.some(
              (u) => groupsOf(item.code).includes(u.gid) && (u.record.snapshots || []).length > 0,
            )) && <p>Lớp đang có nhóm hoặc bài nộp nên chỉ có thể lưu trữ, không xóa.</p>}
          <Choices
            items={["Tổng quan", "Sinh viên", "Nhóm", "Bài tập", "Bài nộp", "Thông báo"]}
            value={tab}
            set={setTab}
          />
          {content()}
        </>
      ) : (
        <>
          <div className="row justify-between">
            <h1>Lớp học</h1>
            {can("class", 1) && (
              <button
                className="primary"
                onClick={() => setForm({ ...base, name: "", code: "", enrollCode: "" })}
              >
                Tạo lớp học
              </button>
            )}
          </div>
          <Grid
            rows={rows}
            heads="Mã lớp|Tên lớp|Học kỳ|Sinh viên|Nhóm|Bài tập|Trạng thái"
            search={(r) => r.code + " " + r.name}
            filters={{ semester: ["Học kỳ", TERMS], status: ["Trạng thái", STATUS] }}
            sort={{ code: "Mã lớp", name: "Tên lớp" }}
            cells={(r) => [
              r.code,
              r.name,
              r.semester + " " + r.year,
              r.students,
              r.groups,
              r.tasks,
              <Flag value={r.status} />,
            ]}
            open={(r) => {
              setTab(0);
              setSel(r.code);
            }}
          />
        </>
      )}
      {form && (
        <EditorForm
          title={form.i === undefined ? "Tạo lớp học" : "Chỉnh sửa lớp học"}
          initial={form}
          schema={schema}
          validate={validate}
          close={() => setForm(null)}
          save={save}
        >
          {(v, set) => (
            <div className="row flex-wrap">
              {[
                ["start", "Ngày bắt đầu"],
                ["end", "Ngày kết thúc"],
              ].map(([k, label]) => (
                <label key={k}>
                  {label}
                  <input
                    type="date"
                    value={v[k]}
                    onChange={(e) => set({ ...v, [k]: e.target.value })}
                  />
                </label>
              ))}
            </div>
          )}
        </EditorForm>
      )}
      {qrOpen && item && (
        <GenerateJoinCodeModal
          classItem={{ code: item.code, name: item.name, enrollCode: item.enrollCode }}
          meta={meta[item.code] || {}}
          notify={notify}
          close={() => setQrOpen(false)}
          onSave={(patch) => {
            update({
              classMeta: {
                ...meta,
                [item.code]: {
                  enrollCode: item.enrollCode,
                  ownerId: item.ownerId || account.id,
                  ownerName: item.ownerName || account.name,
                  ...meta[item.code],
                  ...patch,
                },
              },
            });
          }}
        />
      )}
      {ask && (
        <Confirm
          title={ask === "delete" ? "Xóa lớp học" : "Lưu trữ lớp học"}
          close={() => setAsk("")}
          ok={() => (ask === "delete" ? remove() : setStatus(ARCHIVED))}
        >
          {ask === "delete"
            ? "Xóa vĩnh viễn lớp " + item.code + "?"
            : "Lưu trữ lớp " + item.code + "? Dữ liệu được giữ nguyên."}
        </Confirm>
      )}
    </div>
  );
}
