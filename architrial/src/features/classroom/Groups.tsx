import { useState } from "react";
import { Plus, Search } from "lucide-react";
import { Modal } from "@/components/ui";
import { Grid, EditorForm, Confirm, Detail, Flag } from "@/components/DataGrid";
import "@/features/admin/admin.css";

export const OPEN = "Đang mở",
  CLOSED = "Đã đóng",
  GONE = "Đã giải thể";
const WAIT = "Đang chờ",
  YES = "Đã chấp nhận",
  NO = "Đã từ chối",
  CANCEL = "Đã hủy";
const searchKey = (value: unknown) =>
  String(value || "")
    .toLocaleLowerCase()
    .replace(/đ/g, "d")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
export const others = [
  "Phạm Tuấn Kiệt",
  "Lê Hà My",
  "Đỗ Nhật Minh",
  "Lê Thảo Vy",
  "Ngô Gia Huy",
  "Hoàng Hà My",
  "Phan Minh Khang",
];
export const seed = {
  A01: { members: ["@me", others[0], others[1]], leader: "@me" },
  A02: { members: [others[2], others[3]], leader: others[2] },
  B03: { members: [others[4], others[5]], leader: others[4] },
};

export default function Groups({
  d,
  role,
  update,
  notify,
  can,
  code,
  hideRequests = false,
  onlyMine = false,
  go,
}: any) {
  const [mode, setMode] = useState(""),
    [item, setItem] = useState<any>(null),
    [newLeader, setNewLeader] = useState(""),
    [memberQuery, setMemberQuery] = useState(""),
    [memberSearchOpen, setMemberSearchOpen] = useState(false),
    [showAllMembers, setShowAllMembers] = useState(false),
    [leaderQuery, setLeaderQuery] = useState(""),
    [leaderSearchOpen, setLeaderSearchOpen] = useState(false);
  const me = d.members[0];
  const label = (n) => (n === "@me" ? me : n);
  const raw = (n) => (n === me ? "@me" : n);
  const enrolledInClass = d.enrollments
    ? d.enrollments.filter((e) => e.code === code && e.status === "Đang học").map((e) => e.name)
    : [];
  // TODO(BE): Replace fallback pool with real class_enrollments query for `code`.
  const pool = [
    ...new Set<string>(
      enrolledInClass.length
        ? enrolledInClass
        : code === "SE1845"
          ? [me, ...others]
          : d.students || [],
    ),
  ];
  const groups = d.groups
    .map((id) => ({
      id,
      name: id,
      desc: "",
      max: 5,
      status: OPEN,
      members: [],
      leader: "",
      ...seed[id],
      ...d.groupMeta?.[id],
    }))
    .filter((g: any) => (g.classCode || "SE1845") === code);
  const requests = d.groupRequests || [
    { id: "R1", group: "A01", who: others[6], type: "join", status: WAIT },
  ];
  const mine = groups.find((g) => g.status !== GONE && g.members.includes("@me"));
  const teacher = role === 1 && can("groups", 3);
  const leads = (g) => !!g && g.status !== GONE && (teacher || (role === 0 && g.leader === "@me"));
  const groupOf = (who) => groups.find((g) => g.status !== GONE && g.members.includes(who));
  const availableMembers = pool.filter((name) => {
    const group = groupOf(raw(name));
    return !group || group.id === item?.id;
  });
  const matchingMembers = availableMembers.filter((name) =>
    searchKey(name).includes(searchKey(memberQuery.trim())),
  );
  const nameOf = (id) => groups.find((g) => g.id === id)?.name || id;
  const close = () => setMode("");
  const show = (next, row) => {
    setItem(row);
    setMode(next);
    setMemberQuery("");
    setMemberSearchOpen(false);
    setShowAllMembers(false);
    setLeaderQuery("");
    setLeaderSearchOpen(false);
    if (next === "transfer")
      setNewLeader(row.members.map(label).find((n) => raw(n) !== row.leader) || "");
  };

  function put(g, extra = {}) {
    const { id, ...data } = g;
    update({ groupMeta: { ...d.groupMeta, [id]: data }, ...extra });
  }
  function save(v) {
    const id = v.id || "G" + Date.now().toString(36).toUpperCase();
    put(
      {
        id,
        classCode: code,
        name: v.name.trim(),
        desc: v.desc,
        max: +v.max,
        status: v.status,
        members: v.members,
        leader: raw(v.leader),
      },
      v.id ? {} : { groups: [...d.groups, id] },
    );
    close();
    notify("Đã lưu nhóm");
  }
  function validate(v) {
    if (groups.some((g) => g.id !== v.id && g.name.toLowerCase() === v.name.trim().toLowerCase()))
      return "Tên nhóm đã tồn tại.";
    if (v.members.length > v.max) return "Vượt quá số thành viên tối đa.";
    if (!v.members.includes(raw(v.leader))) return "Trưởng nhóm phải là thành viên của nhóm.";
    if (role === 0 && !v.id && !v.members.includes("@me"))
      return "Bạn phải là thành viên của nhóm mình tạo.";
    const busy = v.members.find((m) => groupOf(m) && groupOf(m).id !== v.id);
    return busy ? label(busy) + " đã thuộc nhóm khác." : "";
  }
  function send(group, who, type) {
    if (requests.some((r) => r.group === group && r.who === who && r.status === WAIT))
      return notify("Đã có yêu cầu đang chờ");
    update({
      groupRequests: [...requests, { id: "R" + Date.now(), group, who, type, status: WAIT }],
    });
    close();
    notify(type === "join" ? "Đã gửi yêu cầu tham gia" : "Đã gửi lời mời");
  }
  function answer(r, status) {
    const next = requests.map((x) => (x.id === r.id ? { ...x, status } : x));
    if (status === YES) {
      const g = groups.find((x) => x.id === r.group);
      if (!g || g.status !== OPEN || g.members.length >= g.max)
        return notify("Nhóm đã đầy hoặc không nhận thành viên");
      if (groupOf(r.who)) return notify("Sinh viên đã thuộc một nhóm");
      put({ ...g, members: [...g.members, r.who] }, { groupRequests: next });
    } else update({ groupRequests: next });
    close();
    notify("Đã cập nhật: " + status);
  }
  const blank = {
    id: "",
    name: "",
    desc: "",
    max: 5,
    status: OPEN,
    members: role === 0 ? ["@me"] : [],
    leader: me,
  };
  const visible = requests
    .filter((r) => groups.some((g) => g.id === r.group))
    .filter(
      (r) => role === 1 || r.who === "@me" || (mine?.leader === "@me" && r.group === mine.id),
    );
  const canAnswer = (r) =>
    r.type === "join" ? leads(groups.find((g) => g.id === r.group)) : role === 0 && r.who === "@me";
  const canCancel = (r) =>
    r.type === "join" ? role === 0 && r.who === "@me" : leads(groups.find((g) => g.id === r.group));

  const mineCard =
    onlyMine &&
    role === 0 &&
    (mine ? (
      <section className="box stack">
        <div className="row justify-between flex-wrap">
          <div>
            <h2 style={{ margin: 0 }}>{mine.name}</h2>
            <p className="muted">
              Mã nhóm: {mine.id} · Trưởng nhóm: <strong>{label(mine.leader)}</strong>
            </p>
          </div>
          <Flag value={mine.status} />
        </div>
        {mine.desc && <p>{mine.desc}</p>}
        <Detail
          rows={[
            [
              "Thành viên",
              `${mine.members.length}/${mine.max} · ${mine.members.map(label).join(", ")}`,
            ],
            ["Vai trò của bạn", mine.leader === "@me" ? "Trưởng nhóm" : "Thành viên"],
          ]}
        />
        <div className="row flex-wrap">
          {leads(mine) && (
            <>
              <button
                className="primary"
                onClick={() => show("edit", { ...mine, leader: label(mine.leader) })}
              >
                Sửa nhóm
              </button>
              {mine.members.length > 1 && (
                <button onClick={() => show("transfer", mine)}>Chuyển trưởng nhóm</button>
              )}
              <button
                onClick={() => {
                  setItem(mine);
                  setMode("invite");
                }}
              >
                Mời thành viên
              </button>
              <button
                className="danger"
                onClick={() => {
                  setItem(mine);
                  setMode("disband");
                }}
              >
                Giải thể
              </button>
            </>
          )}
          {mine.leader !== "@me" && (
            <button
              onClick={() => {
                setItem(mine);
                setMode("leave");
              }}
            >
              Rời nhóm
            </button>
          )}
        </div>
        {leads(mine) &&
          requests.filter((r) => r.group === mine.id && r.type === "join" && r.status === WAIT)
            .length > 0 && (
            <div className="stack" style={{ marginTop: 8 }}>
              <strong>Yêu cầu xin vào nhóm đang chờ</strong>
              {requests
                .filter((r) => r.group === mine.id && r.type === "join" && r.status === WAIT)
                .map((r) => (
                  <div className="row justify-between flex-wrap" key={r.id}>
                    <span>{label(r.who)}</span>
                    <div className="row">
                      <button className="primary" onClick={() => answer(r, YES)}>
                        Chấp nhận
                      </button>
                      <button onClick={() => answer(r, NO)}>Từ chối</button>
                    </div>
                  </div>
                ))}
            </div>
          )}
      </section>
    ) : (
      <section className="box stack">
        <h2>Bạn chưa có nhóm trong lớp {code}</h2>
        <p className="muted">
          Tạo nhóm mới (bạn sẽ là trưởng nhóm) hoặc mở danh sách lớp để xin tham gia nhóm khác.
        </p>
        <div className="row flex-wrap">
          <button className="primary" onClick={() => show("edit", blank)}>
            <Plus /> Tạo nhóm
          </button>
          {go && <button onClick={() => go("class")}>Mở danh sách lớp</button>}
        </div>
        {requests.filter(
          (r) =>
            r.who === "@me" &&
            r.type === "invite" &&
            r.status === WAIT &&
            groups.some((g) => g.id === r.group),
        ).length > 0 && (
          <div className="stack" style={{ marginTop: 8 }}>
            <strong>Lời mời vào nhóm đang chờ</strong>
            {requests
              .filter(
                (r) =>
                  r.who === "@me" &&
                  r.type === "invite" &&
                  r.status === WAIT &&
                  groups.some((g) => g.id === r.group),
              )
              .map((r) => (
                <div className="row justify-between flex-wrap" key={r.id}>
                  <span>
                    Nhóm <strong>{nameOf(r.group)}</strong>
                  </span>
                  <div className="row">
                    <button className="primary" onClick={() => answer(r, YES)}>
                      Chấp nhận
                    </button>
                    <button onClick={() => answer(r, NO)}>Từ chối</button>
                  </div>
                </div>
              ))}
          </div>
        )}
      </section>
    ));

  return (
    <div className="ad ad-grid">
      {onlyMine && role === 0 ? (
        mineCard
      ) : (
        <>
          <div className="row justify-between flex-wrap">
            <p>
              {role === 0
                ? mine
                  ? `Nhóm của bạn: ${mine.name}${mine.leader === "@me" ? " (Trưởng nhóm)" : ""}`
                  : "Bạn chưa có nhóm trong lớp này."
                : groups.length + " nhóm"}
            </p>
            {(role === 0 || (role === 1 && can("groups", 1))) && (
              <button
                className="primary"
                disabled={role === 0 && !!mine}
                title={
                  role === 0 && mine
                    ? "Bạn đang ở trong nhóm " +
                      mine.name +
                      ". Rời hoặc giải thể nhóm để tạo nhóm mới."
                    : undefined
                }
                onClick={() => show("edit", blank)}
              >
                <Plus /> Tạo nhóm
              </button>
            )}
          </div>
          <Grid
            rows={groups}
            heads="Nhóm|Trưởng nhóm|Thành viên|Trạng thái"
            search={(g) => g.name + " " + g.members.map(label).join(" ")}
            filters={{ status: ["Trạng thái", [OPEN, CLOSED, GONE]] }}
            sort={{ name: "Tên nhóm" }}
            cells={(g) => [
              g.name,
              label(g.leader) || "—",
              g.members.length + "/" + g.max,
              <Flag value={g.status} />,
            ]}
            open={(g) => show("view", g)}
          />
        </>
      )}
      {!hideRequests && !onlyMine && (
        <>
          <h2>Lời mời và yêu cầu tham gia</h2>
          <Grid
            rows={visible}
            heads="Sinh viên|Nhóm|Loại|Trạng thái"
            search={(r) => label(r.who) + " " + nameOf(r.group)}
            filters={{ status: ["Trạng thái", [WAIT, YES, NO, CANCEL]] }}
            cells={(r) => [
              label(r.who),
              nameOf(r.group),
              r.type === "join" ? "Xin tham gia" : "Lời mời",
              <Flag value={r.status} />,
            ]}
            open={(r) => show("request", r)}
          />
        </>
      )}
      {mode === "view" && (
        <Modal title={"Nhóm " + item.name} close={close}>
          <Detail
            rows={[
              ["Mã nhóm", item.id],
              ["Mô tả", item.desc],
              ["Trưởng nhóm", label(item.leader)],
              ["Thành viên", item.members.map(label).join(", ")],
              ["Trạng thái", item.status],
            ]}
          />
          <div className="row flex-wrap">
            {leads(item) && (
              <>
                <button
                  className="primary"
                  onClick={() => show("edit", { ...item, leader: label(item.leader) })}
                >
                  {role === 0 ? "Sửa nhóm" : "Sửa và quản lý thành viên"}
                </button>
                {item.members.length > 1 && (
                  <button onClick={() => show("transfer", item)}>Chuyển trưởng nhóm</button>
                )}
                <button onClick={() => setMode("invite")}>Mời thành viên</button>
                <button className="danger" onClick={() => setMode("disband")}>
                  Giải thể
                </button>
              </>
            )}
            {role === 0 && !mine && item.status === OPEN && (
              <button onClick={() => send(item.id, "@me", "join")}>Xin tham gia</button>
            )}
            {role === 0 && mine?.id === item.id && item.leader !== "@me" && (
              <button onClick={() => setMode("leave")}>Rời nhóm</button>
            )}
            {teacher && item.status === GONE && item.id !== "A01" && (
              <button className="danger" onClick={() => setMode("delete")}>
                Xóa hẳn
              </button>
            )}
          </div>
        </Modal>
      )}
      {mode === "edit" && (
        <EditorForm
          title={item.id ? "Chỉnh sửa nhóm" : "Tạo nhóm"}
          initial={item}
          schema={[
            ["name", "Tên nhóm"],
            ["desc", "Mô tả", "area", 0, 0, true],
            ["max", "Số thành viên tối đa", "number", 1, 10],
            ["status", "Trạng thái", [OPEN, CLOSED]],
            ...(role === 1
              ? []
              : [["leader", "Trưởng nhóm", role === 0 && item.id ? item.members.map(label) : [me]]]),
          ]}
          locked={role === 0 && !item.id ? ["leader"] : []}
          validate={validate}
          close={close}
          save={save}
        >
          {(v, set) =>
            role === 1 ? (
              <div className="stack">
                <fieldset className="stack">
                  <legend className="row justify-between">
                    Thành viên
                    <button
                      type="button"
                      className="icon"
                      aria-label={memberSearchOpen ? "Đóng tìm thành viên" : "Tìm thành viên"}
                      aria-expanded={memberSearchOpen}
                      title={memberSearchOpen ? "Đóng tìm kiếm" : "Tìm thành viên"}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setMemberSearchOpen((open) => !open);
                        setMemberQuery("");
                        setShowAllMembers(false);
                      }}
                    >
                      <Search size={15} />
                    </button>
                  </legend>
                  {memberSearchOpen && (
                    <input
                      type="search"
                      autoFocus
                      aria-label="Tìm thành viên"
                      placeholder="Nhập tên sinh viên để tìm…"
                      value={memberQuery}
                      onChange={(e) => {
                        setMemberQuery(e.target.value);
                        setShowAllMembers(false);
                      }}
                    />
                  )}
                  {matchingMembers.length ? (
                    matchingMembers
                      .slice(0, showAllMembers ? matchingMembers.length : 4)
                      .map((n) => {
                        const member = raw(n);
                        return (
                          <label className="ad-toggle" key={n}>
                            <span>{n}</span>
                            <input
                              type="checkbox"
                              checked={v.members.includes(member)}
                              onChange={(e) => {
                                const members = e.target.checked
                                  ? [...v.members, member]
                                  : v.members.filter((m) => m !== member);
                                const leader = members.includes(raw(v.leader))
                                  ? v.leader
                                  : label(members[0]) || "";
                                set({ ...v, members, leader });
                              }}
                            />
                          </label>
                        );
                      })
                  ) : (
                    <p className="muted">Không tìm thấy sinh viên phù hợp.</p>
                  )}
                  {matchingMembers.length > 4 && (
                    <button
                      type="button"
                      className="flat"
                      onClick={() => setShowAllMembers((showing) => !showing)}
                    >
                      {showAllMembers ? "Thu gọn danh sách" : `Hiện tất cả (${matchingMembers.length})`}
                    </button>
                  )}
                </fieldset>
                <label>
                  Trưởng nhóm *
                  <div className="row flex-wrap">
                    {leaderSearchOpen ? (
                      <input
                        type="search"
                        autoFocus
                        aria-label="Tìm trưởng nhóm"
                        placeholder="Nhập tên trưởng nhóm…"
                        value={leaderQuery}
                        onChange={(e) => setLeaderQuery(e.target.value)}
                        style={{ flex: 1, minWidth: 180 }}
                      />
                    ) : (
                      <select
                        value={v.leader}
                        onChange={(e) => set({ ...v, leader: e.target.value })}
                        style={{ flex: 1, minWidth: 180 }}
                      >
                        <option value="">Chọn thành viên làm trưởng nhóm</option>
                        {v.members.map((member) => {
                          const name = label(member);
                          return (
                            <option key={member} value={name}>
                              {name}
                            </option>
                          );
                        })}
                      </select>
                    )}
                    <button
                      type="button"
                      className="icon"
                      aria-label={leaderSearchOpen ? "Đóng tìm trưởng nhóm" : "Tìm trưởng nhóm"}
                      aria-expanded={leaderSearchOpen}
                      title={leaderSearchOpen ? "Đóng tìm kiếm" : "Tìm trưởng nhóm"}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setLeaderSearchOpen((open) => !open);
                        setLeaderQuery("");
                      }}
                    >
                      <Search size={15} />
                    </button>
                  </div>
                  {leaderSearchOpen && (
                    <div className="stack" style={{ marginTop: 6 }}>
                      {!v.members.some((member) =>
                        searchKey(label(member)).includes(searchKey(leaderQuery.trim())),
                      ) && <p className="muted">Không tìm thấy thành viên phù hợp.</p>}
                      {v.members
                        .map(label)
                        .filter((name) => searchKey(name).includes(searchKey(leaderQuery.trim())))
                        .map((name) => (
                          <button
                            type="button"
                            className="flat"
                            key={name}
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              set({ ...v, leader: name });
                              setLeaderSearchOpen(false);
                              setLeaderQuery("");
                            }}
                          >
                            {name}
                          </button>
                        ))}
                    </div>
                  )}
                </label>
              </div>
            ) : !item.id ? (
              <p className="muted">
                Bạn sẽ tự động là trưởng nhóm sau khi tạo. Sau đó bạn có thể mời các bạn chưa có
                nhóm hoặc chuyển quyền trưởng nhóm.
              </p>
            ) : (
              <p className="muted">
                Chỉ trưởng nhóm mới có thể mời thành viên chưa có nhóm vào nhóm.
              </p>
            )
          }
        </EditorForm>
      )}
      {mode === "transfer" && (
        <Confirm
          title={"Chuyển trưởng nhóm · " + item.name}
          close={close}
          ok={() => {
            if (!newLeader) return notify("Vui lòng chọn thành viên");
            put({ ...item, leader: raw(newLeader) });
            close();
            notify("Đã chuyển trưởng nhóm cho " + newLeader);
          }}
        >
          <p>
            Trưởng nhóm hiện tại: <strong>{label(item.leader)}</strong>
          </p>
          <label>
            Chọn trưởng nhóm mới
            <select value={newLeader} onChange={(e) => setNewLeader(e.target.value)}>
              {item.members
                .filter((m) => m !== item.leader)
                .map((m) => {
                  const name = label(m);
                  return (
                    <option key={m} value={name}>
                      {name}
                    </option>
                  );
                })}
            </select>
          </label>
          <p className="amber">
            Sau khi chuyển, chỉ trưởng nhóm mới có quyền mời thành viên, sửa hoặc giải thể nhóm.
          </p>
        </Confirm>
      )}
      {mode === "invite" && leads(item) && (
        <Modal title={"Mời vào nhóm " + item.name} close={close}>
          <p className="muted">Chỉ hiển thị thành viên chưa thuộc nhóm nào trong lớp {code}.</p>
          <div className="stack">
            {pool
              .filter((n) => !groupOf(raw(n)))
              .map((n) => {
                const invited = requests.some(
                  (r) => r.group === item.id && r.who === raw(n) && r.status === WAIT,
                );
                return (
                  <div className="row justify-between" key={n}>
                    <span>{n}</span>
                    <button disabled={invited} onClick={() => send(item.id, raw(n), "invite")}>
                      {invited ? "Đã gửi lời mời" : "Mời vào nhóm"}
                    </button>
                  </div>
                );
              })}
            {pool.every((n) => groupOf(raw(n))) && <p>Tất cả sinh viên trong lớp đã có nhóm.</p>}
          </div>
        </Modal>
      )}
      {mode === "request" && (
        <Modal title={label(item.who) + " · " + nameOf(item.group)} close={close}>
          <p>Trạng thái: {item.status}</p>
          {item.status === WAIT && (
            <div className="row">
              {canAnswer(item) && (
                <>
                  <button className="primary" onClick={() => answer(item, YES)}>
                    Chấp nhận
                  </button>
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
            else if (mode === "leave")
              put({ ...item, members: item.members.filter((m) => m !== "@me") });
            else
              put(
                { ...item, status: GONE, members: [], leader: "" },
                {
                  groupRequests: requests.map((r) =>
                    r.group === item.id && r.status === WAIT ? { ...r, status: CANCEL } : r,
                  ),
                },
              );
            close();
          }}
        >
          Xác nhận thao tác với nhóm {item.name}? Bài nộp và lịch sử mô phỏng vẫn được giữ.
        </Confirm>
      )}
    </div>
  );
}
