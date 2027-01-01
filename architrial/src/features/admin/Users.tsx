import { useState } from "react";
import { UserPlus, Ellipsis, Pencil, Download, KeyRound, Copy } from "lucide-react";
import { roles, accountError, verifier, demos } from "@/lib/access";
import { Badge, Modal } from "@/components/ui";
import { now, stateOf, status, uid } from "@/lib/model";
import { Grid, Detail, Choices, Fields, Flag, date, Confirm, csv } from "@/components/DataGrid";
import { ROLE_SCOPES as scopes, permissionList } from "./Roles";
import { seed as groupSeed } from "@/features/classroom/Groups";
import { classes as seedClasses } from "@/features/classroom/Pages";
const edit = "Chỉnh sửa người dùng",
  create = "Tạo người dùng",
  change = "Đổi vai trò",
  remove = "Xóa tài khoản",
  purge = "Xóa vĩnh viễn",
  restore = "Khôi phục",
  reset = "Đặt lại mật khẩu",
  logout = "Buộc đăng xuất",
  activate = "Kích hoạt",
  lock = "Tạm khóa",
  deactivate = "Ngừng hoạt động",
  view = "Xem chi tiết",
  activity = "Xem hoạt động";
function generatePassword(min = 8) {
  const len = Math.max(12, min),
    sets = ["ABCDEFGHJKLMNPQRSTUVWXYZ", "abcdefghijkmnpqrstuvwxyz", "23456789", "!@#$%^&*"],
    all = sets.join("");
  const pick = (s) => s[crypto.getRandomValues(new Uint32Array(1))[0] % s.length];
  const chars = [...sets.map(pick), ...Array.from({ length: len - sets.length }, () => pick(all))];
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}
const ownerOfClass = (records, code) => records?.student?.classMeta?.[code]?.ownerId || demos[1].id;
const ownedClassesOf = (assignedClasses, records, id) =>
  (assignedClasses || []).filter(([c]) => ownerOfClass(records, c) === id).map(([c]) => c);
function Avatar({ a }) {
  return a.prefs?.avatar ? (
    <img className="ad-avatar" src={a.prefs.avatar} />
  ) : (
    <span className={`ad-avatar ad-roleAvatar-${a.role ?? 0}`}>
      {a.name
        .split(" ")
        .slice(-2)
        .map((w) => w[0])
        .join("")}
    </span>
  );
}
function UserDetail({ a, ctx, close, tab, open }) {
  const { system, assignedClasses, records, can } = ctx,
    [i, I] = useState(tab),
    record = records[a.id],
    logs = system.logs.filter((l) => l.actorId === a.id || l.target === a.id),
    profile = [
      ["Họ và tên", a.name],
      ["Email", a.email],
      [a.role ? "Mã nhân viên" : "Mã sinh viên", a.studentId],
      ["Khoa / Bộ môn", a.department],
      ["Điện thoại", a.prefs?.phone],
    ];
  const base = records?.student || {},
    demoName = base.members?.[0] || demos[0].name,
    groupMeta = { ...groupSeed, ...base.groupMeta },
    taskMeta = base.meta || {};
  const myClasses =
    a.role === 1
      ? ownedClassesOf(assignedClasses, records, a.id)
      : a.role === 0
        ? [...new Set([...seedClasses.map((c) => c[0]), ...(record?.joinedCodes || [])])].filter(
            (c) => assignedClasses.some((x) => x[0] === c),
          )
        : [];
  const myGroups = (base.groups || []).filter((id) => {
    const g = groupMeta[id];
    if (!g || g.status === "Đã giải thể") return false;
    const code = g.classCode || "SE1845";
    if (a.role === 1) return myClasses.includes(code);
    if (a.role === 0)
      return (g.members || []).some((m) => m === a.name || (a.name === demoName && m === "@me"));
    return false;
  });
  const myTasks = (base.assignments || []).filter((t) => {
    const m = taskMeta[t] || {};
    if (m.classCode && m.classCode !== "Tất cả lớp") return myClasses.includes(m.classCode);
    if (a.role === 1) return (m.ownerId || demos[1].id) === a.id;
    if (a.role === 0)
      return (
        myClasses.some((c) => ownerOfClass(records, c) === (m.ownerId || demos[1].id)) &&
        (!m.status || ["Đã công bố", "Đã đóng"].includes(m.status))
      );
    return false;
  });
  const simCount =
    a.role === 0
      ? (record?.simRuns?.length ?? 0)
      : logs.filter((l) => l.module === "simulation").length;
  return (
    <Modal title="Chi tiết người dùng" close={close}>
      <div className="row">
        <Avatar a={a} />
        <div className="grow">
          <h2>{a.name}</h2>
          <p>
            {a.id} · {roles[a.role]}
          </p>
        </div>
        <Flag value={a.status} />
        {a.status !== status[3] && can("users", 3) && (
          <button onClick={() => open(edit)}>
            <Pencil />
            Chỉnh sửa người dùng
          </button>
        )}
      </div>
      <Choices
        items={["Tổng quan", "Hồ sơ", "Hoạt động", "Truy cập", "Liên kết", "Bảo mật"]}
        value={i}
        set={I}
      />
      {i === 2 ? (
        <Grid
          heads="Thời gian|Người thực hiện|Thao tác|Kết quả"
          rows={logs}
          cells={(l) => [date(l.time), l.actor, l.action, l.result]}
        />
      ) : (
        <Detail
          rows={
            [
              [
                ...profile,
                ["Ngày tạo", date(a.created)],
                ["Lần đăng nhập cuối", date(a.login)],
                ["Cập nhật bởi", a.by],
                ["Thời gian cập nhật", date(a.updated)],
              ],
              [
                ...profile,
                ["Ngày sinh", a.prefs?.dob],
                ["Giới tính", a.prefs?.gender],
                ["Giới thiệu", a.prefs?.bio],
                ["Lời mời", a.invited ? "Đã gửi (mô phỏng)" : "Không"],
              ],
              [],
              [
                ["Truy cập", a.active ? "Được phép" : "Đã chặn"],
                ["Phạm vi", scopes[a.role]],
                ...permissionList(system.permissions[a.role]),
              ],
              a.role === 2
                ? [["Vai trò", "Quản trị vận hành — không liên kết lớp hoặc bài nộp riêng tư"]]
                : [
                    ["Lớp học", myClasses.length ? myClasses.join(", ") : "Chưa có lớp"],
                    ["Nhóm", myGroups.length ? myGroups.join(", ") : "—"],
                    ["Bài tập liên quan", myTasks.length],
                    ["Lượt mô phỏng", simCount],
                  ],
              [
                ["Xác thực hai bước", system.settings.twoFactor || !!a.prefs?.twoFactor],
                ["Đổi mật khẩu gần nhất", date(a.passwordAt || a.created)],
                [
                  "Phiên đăng nhập",
                  a.session ? "Trình duyệt · " + date(a.login) : "Không có phiên hoạt động",
                ],
                ["Lần đăng nhập cuối", date(a.login)],
              ],
            ][i]
          }
        />
      )}
    </Modal>
  );
}
function UserForm({ a, ctx, close, commit }) {
  const adding = !a,
    { account, accounts, system, can, notify, assignedClasses, records } = ctx,
    [data, set] = useState<any>({
      id: a?.id || "",
      name: a?.name || "",
      email: a?.email || "",
      role: roles[a?.role ?? 0],
      studentId: a?.studentId || "",
      department: a?.department || "",
      status: a?.status || status[0],
      phone: a?.prefs?.phone || "",
      gender: a?.prefs?.gender || "Chưa cập nhật",
      dob: a?.prefs?.dob || "",
      bio: a?.prefs?.bio || "",
      invite: true,
    }),
    [initial] = useState(data),
    [error, F] = useState(""),
    [ask, A] = useState(false),
    [busy, B] = useState(false),
    [genPwd, G] = useState(""),
    [transferTo, TT] = useState("");
  const owned = a && a.role === 1 ? ownedClassesOf(assignedClasses, records, a.id) : [];
  const altInstructors = accounts.filter(
    (x) => x.role === 1 && x.active && stateOf(x) !== status[3] && x.id !== a?.id,
  );
  const schema = [
    ["", "Thông tin tài khoản"],
    ...(!adding ? [["id", "User ID"]] : []),
    ["name", "Họ và tên"],
    ["email", "Email", "email"],
    ["role", "Vai trò", roles],
    ["status", "Trạng thái", status.slice(0, 3)],
    ["", "Thông tin cá nhân"],
    ["studentId", data.role === roles[0] ? "Mã sinh viên" : "Mã nhân viên"],
    ["department", "Khoa / Bộ môn"],
    ["phone", "Số điện thoại", "tel", 0, 0, true],
    ["dob", "Ngày sinh", "date", 0, 0, true],
    ["gender", "Giới tính", ["Chưa cập nhật", "Nam", "Nữ", "Khác", "Không muốn chia sẻ"]],
    ["bio", "Giới thiệu", "area", 0, 0, true],
    ...(adding
      ? [
          ["", "Bảo mật"],
          ["password", "Mật khẩu", "password"],
          ["confirm", "Xác nhận mật khẩu", "password"],
          ["invite", "Gửi lời mời (mô phỏng)", "check"],
        ]
      : []),
  ];
  const diff = schema
    .filter(
      ([k]) =>
        k &&
        initial[String(k)] !== data[String(k)] &&
        !["id", "password", "confirm"].includes(String(k)),
    )
    .map((x) => x[1]);
  const role = roles.indexOf(data.role),
    email = data.email.trim().toLowerCase(),
    studentId = data.studentId.trim().toUpperCase(),
    sensitive = role !== a?.role || email !== a?.email || data.status !== a?.status;
  const needsTransfer = !!owned.length && (role !== 1 || data.status !== status[0]);
  async function save() {
    B(true);
    try {
      const base = a || {
        id: uid("U"),
        created: now(),
        password: await verifier(data.password),
        invited: data.invite,
      };
      commit(
        [
          {
            ...base,
            name: data.name.trim(),
            email,
            studentId,
            department: data.department.trim(),
            status: data.status,
            role,
            prefs: {
              ...base.prefs,
              phone: data.phone.trim(),
              dob: data.dob,
              gender: data.gender,
              bio: data.bio.trim(),
            },
          },
        ],
        adding ? create : role !== a.role ? change : edit,
        adding ? roles[role] + (data.invite ? " · Đã gửi lời mời mô phỏng" : "") : diff.join(", "),
        needsTransfer && transferTo ? { [a.id]: transferTo } : undefined,
      );
    } finally {
      B(false);
    }
  }
  function submit(e) {
    e.preventDefault();
    const others = accounts.filter((x) => x.id !== a?.id);
    if (!data.name.trim() || !studentId || !data.department.trim() || role < 0)
      return F("Vui lòng điền đầy đủ thông tin bắt buộc.");
    if (
      others.some(
        (x) => x.studentId?.toUpperCase() === studentId || x.id.toUpperCase() === studentId,
      )
    )
      return F("Mã sinh viên hoặc nhân viên đã tồn tại.");
    if (data.phone && !/^\+?[\d .()-]{8,18}$/.test(data.phone))
      return F("Số điện thoại không hợp lệ.");
    const issue = accountError(
      others,
      email,
      adding ? data.password : "Example1",
      true,
      adding ? system.settings.minLength : 8,
    );
    if (issue) return F(issue);
    if (adding && data.password !== data.confirm) return F("Mật khẩu xác nhận không khớp.");
    if (sensitive && (!adding || role === 2)) A(true);
    else save();
  }
  return (
    <Modal title={adding ? create : edit} close={close}>
      <form className="grid gap-4" onSubmit={submit}>
        <Fields
          schema={schema}
          data={data}
          set={set}
          locked={
            adding
              ? []
              : [
                  "id",
                  ...(a?.id === account.id ? ["status", "role"] : !can("roles", 7) ? ["role"] : []),
                ]
          }
        />
        {adding ? (
          <div className="grid gap-2">
            <div className="row flex-wrap">
              <button
                type="button"
                onClick={() => {
                  const p = generatePassword(system.settings.minLength);
                  G(p);
                  set({ ...data, password: p, confirm: p });
                  F("");
                }}
              >
                <KeyRound />
                Tạo mật khẩu ngẫu nhiên
              </button>
              {genPwd && (
                <>
                  <code className="text-xs px-2 py-1 rounded bg-[var(--bg)] border border-[var(--line)]">
                    {genPwd}
                  </code>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(genPwd);
                      notify("Đã sao chép mật khẩu tạm thời");
                    }}
                  >
                    <Copy />
                    Sao chép
                  </button>
                </>
              )}
            </div>
            <small>
              Tối thiểu {system.settings.minLength} ký tự, gồm chữ hoa, chữ thường và số. Chỉ dùng
              mật khẩu thử nghiệm.
            </small>
          </div>
        ) : (
          <p>Đã thay đổi: {diff.join(", ") || "Chưa có thay đổi"}</p>
        )}
        {error && (
          <p role="alert" className="red">
            {error}
          </p>
        )}
        <div className="row justify-end">
          <button type="button" onClick={close}>
            Hủy
          </button>
          <button disabled={busy || (!adding && !diff.length)} className="primary">
            {busy ? "Đang lưu…" : adding ? create : "Lưu thay đổi"}
          </button>
        </div>
      </form>
      {ask && (
        <Confirm title="Xác nhận thông tin truy cập" close={() => A(false)} ok={save}>
          <p>
            {data.name} · {email}
          </p>
          <p>
            {data.role} · {data.status}
          </p>
          {role === 2 && <p className="amber">Tài khoản này có quyền quản trị hệ thống.</p>}
          {needsTransfer && (
            <div className="stack">
              <p className="amber">
                Giảng viên này đang sở hữu {owned.length} lớp ({owned.join(", ")}).
              </p>
              {altInstructors.length > 0 && (
                <label>
                  Chuyển quyền sở hữu lớp cho
                  <select value={transferTo} onChange={(e) => TT(e.target.value)}>
                    <option value="">Giữ nguyên (tạm không người quản lý)</option>
                    {altInstructors.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.name} ({x.email})
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          )}
        </Confirm>
      )}
    </Modal>
  );
}
export default function Users(ctx) {
  const {
      accounts,
      setAccounts,
      account,
      notify,
      filter,
      can,
      log,
      page,
      assignedClasses,
      records,
      onUserSync,
    } = ctx,
    assign = page === "roles",
    [ids, select] = useState<string[]>([]),
    [targetUser, setTargetUser] = useState<any>(null),
    [bulkMode, setBulkMode] = useState(false),
    [mode, M] = useState(""),
    [role, R] = useState(0),
    [pwd, P] = useState<any>({}),
    [genReset, GR] = useState(""),
    [confirmPurge, CP] = useState(false),
    [transferTo, TT] = useState(""),
    [error, F] = useState(""),
    [archive, T] = useState(false),
    [rev, V] = useState(0);
  const rows = accounts.map((a) => ({ ...a, status: stateOf(a), label: roles[a.role] })),
    selectedRows = rows.filter((a) => ids.includes(a.id)),
    activeRow = targetUser ? rows.find((u) => u.id === targetUser.id) || targetUser : null,
    chosen = bulkMode ? selectedRows : activeRow ? [activeRow] : [],
    a = chosen[0],
    self = chosen.some((x) => x.id === account.id),
    bulk = bulkMode && chosen.length > 1,
    bulkSelf = selectedRows.some((x) => x.id === account.id);
  const ownedSelected = chosen
    .filter((u) => u.role === 1)
    .flatMap((u) => ownedClassesOf(assignedClasses, records, u.id));
  const altInstructors = accounts.filter(
    (x) =>
      x.role === 1 && x.active && stateOf(x) !== status[3] && !chosen.some((c) => c.id === x.id),
  );
  function open(action, user?) {
    if (user) {
      setTargetUser(user);
      setBulkMode(false);
    } else if (action === create) {
      setTargetUser(null);
      setBulkMode(false);
    }
    R((user || (!bulkMode ? activeRow : selectedRows[0]))?.role ?? 0);
    P({});
    GR("");
    CP(false);
    TT("");
    F("");
    M(action);
  }
  function openBulk(action) {
    setBulkMode(true);
    setTargetUser(null);
    R(selectedRows[0]?.role ?? 0);
    P({});
    GR("");
    CP(false);
    TT("");
    F("");
    M(action);
  }
  function close(clearSelection = false) {
    M("");
    CP(false);
    GR("");
    TT("");
    setTargetUser(null);
    setBulkMode(false);
    if (clearSelection) select([]);
  }
  function commit(changes, action, details = "", transferMap?) {
    const stamp = now(),
      updated = changes.map(({ label, ...x }) => {
        const prev = accounts.find((y) => y.id === x.id),
          active = x.status === status[0];
        return {
          ...x,
          active,
          updated: stamp,
          by: account.name,
          session:
            !active || prev?.role !== x.role || [logout, reset].includes(action)
              ? undefined
              : x.session,
        };
      });
    const added = updated.filter((u) => !accounts.some((x) => x.id === u.id)),
      next = [...added, ...accounts.map((u) => updated.find((x) => x.id === u.id) || u)];
    if (
      !next.some((u) => u.role === 2 && u.active) ||
      updated.some((u) => u.id === account.id && (!u.active || u.role !== 2))
    )
      return F("Không thể vô hiệu hóa chính mình hoặc quản trị viên cuối cùng.");
    setAccounts(next);
    onUserSync?.(updated, accounts, transferMap);
    updated.forEach((u) => {
      const old = accounts.find((x) => x.id === u.id);
      log(
        account,
        action,
        action === change ? "roles" : "users",
        u.id,
        details + (old && old.role !== u.role ? ` · ${roles[old.role]} → ${roles[u.role]}` : ""),
      );
    });
    close(bulkMode);
    if ([create, restore].includes(action)) {
      T(false);
      V(rev + 1);
    }
    notify(`${action} thành công · ${updated.length} tài khoản`);
  }
  const blocked = self && ![view, activity, edit].includes(mode);
  async function execute() {
    if (blocked) return;
    if (mode === purge) {
      if (!confirmPurge) return F("Vui lòng xác nhận hiểu rõ thao tác xóa vĩnh viễn.");
      const idsDel = new Set(chosen.map((u) => u.id)),
        next = accounts.filter((u) => !idsDel.has(u.id));
      if (!next.some((u) => u.role === 2 && u.active))
        return F("Không thể xóa quản trị viên cuối cùng còn hoạt động.");
      const tMap = transferTo
        ? Object.fromEntries(chosen.filter((u) => u.role === 1).map((u) => [u.id, transferTo]))
        : undefined;
      setAccounts(next);
      onUserSync?.([], accounts, tMap);
      chosen.forEach((u) => log(account, purge, "users", u.id, `${u.email} · ${u.label}`));
      close(bulkMode);
      notify(`${purge} thành công · ${chosen.length} tài khoản`);
      return;
    }
    if (mode === change && !bulk && role === a?.role)
      return F("Vai trò mới trùng với vai trò hiện tại.");
    let password;
    if (mode === reset) {
      const issue = accountError(
        [],
        a.email,
        pwd.password || "",
        true,
        ctx.system.settings.minLength,
      );
      if (issue || pwd.password !== pwd.confirm) return F(issue || "Mật khẩu xác nhận không khớp.");
      password = await verifier(pwd.password);
    }
    const needsTransfer =
      ownedSelected.length > 0 &&
      ((mode === change && role !== 1) || [lock, deactivate, remove].includes(mode));
    const tMap =
      needsTransfer && transferTo
        ? Object.fromEntries(chosen.filter((u) => u.role === 1).map((u) => [u.id, transferTo]))
        : undefined;
    commit(
      chosen.map((u) => ({
        ...u,
        role: mode === change ? role : u.role,
        status:
          {
            [activate]: status[0],
            [lock]: status[1],
            [deactivate]: status[2],
            [remove]: status[3],
            [restore]: status[2],
          }[mode] || u.status,
        ...(mode === reset ? { password, passwordAt: now() } : {}),
        ...(mode === logout ? { session: undefined } : {}),
      })),
      mode,
      "",
      tMap,
    );
  }
  const exportRows = () => {
    csv("users", [
      ["ID", "Họ tên", "Email", "Vai trò", "Mã", "Khoa", "Điện thoại", "Trạng thái"],
      ...selectedRows.map((x) => [
        x.id,
        x.name,
        x.email,
        x.label,
        x.studentId,
        x.department,
        x.prefs?.phone,
        x.status,
      ]),
    ]);
    log(account, "Xuất CSV", "users", ids.join(", "));
  };
  const options = [
    ...(can("users", 2) ? [view, activity] : []),
    ...(archive
      ? can("users", 4)
        ? [restore, purge]
        : []
      : [
          ...(can("users", 3) ? [edit, activate, lock, deactivate] : []),
          ...(can("roles", 7) ? [change] : []),
          ...(can("users", 7) ? [reset, logout] : []),
          ...(can("users", 4) ? [remove] : []),
        ]),
  ];
  const showTransfer =
    ownedSelected.length > 0 &&
    ((mode === change && role !== 1) || [lock, deactivate, remove, purge].includes(mode));
  return (
    <>
      {!assign && (
        <>
          <div className="row justify-between">
            <Choices
              value={+archive}
              set={(v) => {
                T(!!v);
                select([]);
              }}
              items={["Danh sách người dùng", "Đã xóa"]}
            />
            {can("users", 1) && (
              <button className="primary" onClick={() => open(create)}>
                <UserPlus />
                Tạo người dùng
              </button>
            )}
          </div>
        </>
      )}
      <Grid
        key={String(archive) + rev}
        rows={rows.filter((u) => (u.status === status[3]) === archive)}
        initial={rev ? {} : filter}
        rowClass={(u) => `ad-roleRow-${u.role}`}
        search={(u) => [u.name, u.email, u.id, u.studentId].join(" ")}
        placeholder="Tên, email, User ID hoặc mã…"
        dates="created"
        sort={{ name: "Họ tên", created: "Ngày tạo", login: "Đăng nhập", id: "User ID" }}
        filters={{
          label: ["Vai trò", roles],
          ...(!archive ? { status: ["Trạng thái", status.slice(0, 3)] } : {}),
        }}
        onFilter={() => select([])}
        heads={
          assign
            ? "Người dùng|Email|Vai trò hiện tại|Thao tác"
            : "Chọn|Người dùng|User ID|Email|Vai trò|Mã SV / NV|Khoa / Bộ môn|Điện thoại|Ngày tạo|Đăng nhập gần nhất|Trạng thái|Thao tác"
        }
        open={!assign && can("users", 2) ? (u) => open(view, u) : null}
        cells={(u) =>
          assign
            ? [
                u.name,
                u.email,
                <Badge tone={`ad-roleBadge-${u.role}`}>{u.label}</Badge>,
                <button
                  disabled={account.id === u.id || !can("roles", 7)}
                  onClick={() => open(change, u)}
                >
                  Đổi vai trò
                </button>,
              ]
            : [
                <input
                  type="checkbox"
                  aria-label={"Chọn " + u.name}
                  checked={ids.includes(u.id)}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) =>
                    select(e.target.checked ? [...ids, u.id] : ids.filter((id) => id !== u.id))
                  }
                />,
                <div className="row">
                  <Avatar a={u} />
                  {u.name}
                </div>,
                u.id,
                u.email,
                <Badge tone={`ad-roleBadge-${u.role}`}>{u.label}</Badge>,
                u.studentId || "—",
                u.department || "—",
                u.prefs?.phone || "—",
                date(u.created),
                date(u.login),
                <Flag value={u.status} />,
                <button
                  aria-label={"Thao tác " + u.name}
                  onClick={(e) => {
                    e.stopPropagation();
                    open("Thao tác", u);
                  }}
                >
                  <Ellipsis />
                </button>,
              ]
        }
      >
        {(all) =>
          !assign && (
            <div className="row flex-wrap">
              <button
                disabled={!all.length && !ids.length}
                onClick={() => select(ids.length ? [] : all.map((u) => u.id))}
              >
                {ids.length ? `Bỏ chọn (${ids.length})` : `Chọn tất cả (${all.length})`}
              </button>
              {ids.length > 0 && (
                <>
                  {options
                    .filter((t) =>
                      [activate, lock, deactivate, change, remove, restore, purge].includes(t),
                    )
                    .map((t) => (
                      <button
                        key={t}
                        disabled={bulkSelf}
                        className={t === purge ? "red" : ""}
                        onClick={() => openBulk(t)}
                      >
                        {t}
                      </button>
                    ))}
                  {can("users", 6) && (
                    <button onClick={exportRows}>
                      <Download />
                      Xuất CSV
                    </button>
                  )}
                  {bulkSelf && <small>Bỏ chọn chính bạn để thay đổi hàng loạt.</small>}
                </>
              )}
            </div>
          )
        }
      </Grid>
      {mode === "Thao tác" && a ? (
        <Modal title={a.name} close={() => close(false)}>
          <p>
            {a.email} · {a.label}
          </p>
          <div className="ad-fields">
            {options.map((t) => (
              <button
                key={t}
                disabled={
                  (self && ![view, activity, edit].includes(t)) ||
                  [activate, lock, deactivate].indexOf(t) === status.indexOf(a.status)
                }
                className={[remove, purge].includes(t) ? "red" : ""}
                onClick={() => open(t)}
              >
                {t}
              </button>
            ))}
          </div>
        </Modal>
      ) : [view, activity].includes(mode) && a ? (
        <UserDetail
          {...{ a, ctx, close: () => close(false), open, tab: mode === activity ? 2 : 0 }}
        />
      ) : [create, edit].includes(mode) ? (
        <UserForm {...{ a: mode === create ? null : a, ctx, close: () => close(false), commit }} />
      ) : (
        mode &&
        chosen.length > 0 && (
          <Confirm title={mode} close={() => close(false)} ok={execute}>
            {chosen.map((u) => (
              <p key={u.id}>
                {u.name} · {u.email} · {u.label}
              </p>
            ))}
            {mode === change && (
              <>
                <label>
                  Vai trò mới
                  <select value={role} onChange={(e) => R(+e.target.value)}>
                    {roles.map((r, i) => (
                      <option value={i} key={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </label>
                <p className="amber">{scopes[role]} Phiên hiện tại sẽ kết thúc.</p>
              </>
            )}
            {showTransfer && (
              <div className="stack">
                <p className="amber">
                  Các giảng viên đã chọn đang sở hữu lớp: {ownedSelected.join(", ")}.
                </p>
                {altInstructors.length > 0 ? (
                  <label>
                    Chuyển quyền sở hữu lớp cho
                    <select value={transferTo} onChange={(e) => TT(e.target.value)}>
                      <option value="">Giữ nguyên (tạm không người quản lý)</option>
                      {altInstructors.map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.name} ({x.email})
                        </option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <small className="amber">
                    Không còn giảng viên hoạt động khác để chuyển giao.
                  </small>
                )}
              </div>
            )}
            {mode === reset && (
              <>
                <Fields
                  schema={[
                    ["password", "Mật khẩu mới", "password"],
                    ["confirm", "Xác nhận mật khẩu", "password"],
                  ]}
                  data={pwd}
                  set={P}
                />
                <div className="row flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      const p = generatePassword(ctx.system.settings.minLength);
                      GR(p);
                      P({ password: p, confirm: p });
                      F("");
                    }}
                  >
                    <KeyRound />
                    Tạo mật khẩu ngẫu nhiên
                  </button>
                  {genReset && (
                    <>
                      <code className="text-xs px-2 py-1 rounded bg-[var(--bg)] border border-[var(--line)]">
                        {genReset}
                      </code>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(genReset);
                          notify("Đã sao chép mật khẩu tạm thời");
                        }}
                      >
                        <Copy />
                        Sao chép
                      </button>
                    </>
                  )}
                </div>
              </>
            )}
            {mode === purge && (
              <label className="ad-toggle red">
                <input
                  type="checkbox"
                  checked={confirmPurge}
                  onChange={(e) => {
                    CP(e.target.checked);
                    F("");
                  }}
                />
                Tôi hiểu tài khoản sẽ bị xóa vĩnh viễn và không thể khôi phục.
              </label>
            )}
            <p>
              {mode === purge
                ? "Chỉ xóa bản ghi tài khoản; nhật ký kiểm toán vẫn được giữ nguyên."
                : mode === remove
                  ? "Thu hồi truy cập. Bài nộp, điểm, nhóm và lịch sử vẫn được giữ khi lưu trữ."
                  : mode === restore
                    ? "Khôi phục về trạng thái ngừng hoạt động. Kích hoạt riêng để mở truy cập."
                    : `Áp dụng cho ${bulk ? chosen.length : 1} tài khoản?`}
            </p>
            {error && (
              <p role="alert" className="red">
                {error}
              </p>
            )}
          </Confirm>
        )
      )}
    </>
  );
}
