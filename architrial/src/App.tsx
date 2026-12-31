import Inbox, { buildInbox } from "./features/classroom/Inbox";
import { saveState } from "@/lib/api";
import {
  storageKey,
  initialUsers,
  initialSystem,
  audit,
  allowed,
  now,
} from "@/lib/model";
import { lazy, Suspense } from "react";
const Admin = lazy(() => import("./features/admin/Admin"));
import { useState, useRef, useEffect } from "react";
import {
  Bell,
  CircleHelp,
  Settings,
  Moon,
  Sun,
  Search,
  ChevronRight,
  CloudCheck,
  CloudOff,
  UserRound,
  ShieldAlert,
  LogOut,
} from "lucide-react";
import { Logo, IconBtn, Modal, Badge } from "@/components/ui";
import AccountPage, { AccountMenu } from "./features/account/AccountPage";
import { seed } from "./features/classroom/Groups";
import { simulate } from "@/lib/simulate";
import Editor from "./features/editor/Editor";
import Pages, {
  classes as seedClasses,
  assignment,
} from "./features/classroom/Pages";
import Public from "./features/public/Public";
import {
  accountPages,
  type Preferences,
  menus,
  roles,
  demos,
  scopes,
  publicPages,
  resolvePage,
  type Account,
} from "@/lib/access";
const readRoute = () =>
  window.location.hash.replace(/^#\/?/, "") ||
  location.pathname.replace(/^\//, "") ||
  "landing";
import {
  gradingOf,
  taskView,
  writeTask,
  recordOf,
  unitsOf,
} from "./features/classroom/records";
const SHARED = [
  "assignments",
  "meta",
  "rubrics",
  "notices",
  "classMeta",
  "ranking",
  "hidden",
  "groups",
  "groupMeta",
  "groupRequests",
  "enrollments",
  "noteState",
  "events",
  "assignedReviewers",
];
const swap = (value: any, from: string, to: string) =>
  value === undefined
    ? value
    : JSON.parse(JSON.stringify(value), (_, x) => (x === from ? to : x));
// Shared data stores real names; each screen sees its own student as "@me".
const viewOf = (d: any) => {
  const real = (v: any) => swap(v, "@me", demos[0].name),
    mine = (v: any) => swap(real(v), d.members[0], "@me");
  return {
    ...d,
    groupMeta: mine({ ...real(seed), ...real(d.groupMeta) }),
    groupRequests: mine(d.groupRequests),
  };
};
const SUB = [
  "simRuns",
  "snapshots",
  "published",
  "review",
  "draft",
  "private",
  "history",
  "appeal",
  "aiLog",
  "grading",
  "others",
];
const EMPTY = {
  simRuns: [],
  snapshots: [],
  published: null,
  review: null,
  draft: null,
  private: null,
  history: [],
  appeal: null,
  aiLog: [],
  activeGroup: undefined,
};
const subOf = (record: any) => ({
  ...EMPTY,
  ...Object.fromEntries(
    Object.entries(record || {}).filter(([k]) => SUB.includes(k)),
  ),
});
function academicData(name: string) {
  return {
    versions: ["Three-Tier Architecture v1", "Three-Tier Architecture v2"],
    class: 0,
    task: assignment,
    members: [name, "Phạm Tuấn Kiệt", "Lê Hà My"],
    groups: ["A01", "A02", "B03"],
    invites: [],
    assignments: [assignment],
    history: [],
    snapshots: [],
  };
}
const DESIGN = /^(v\d+|versions|versionMeta|projects|activeProject)$/;
const designOf = (r: any) =>
  Object.fromEntries(Object.entries(r || {}).filter(([k]) => DESIGN.test(k)));
export default function App({ initial }: any) {
  const [stored] = useState<any>(() => initial),
    [filter, setFilter] = useState({}),
    [route, setRoute] = useState(readRoute),
    [accounts, setAccounts] = useState<Account[]>(
      () => stored?.accounts || initialUsers(),
    ),
    [activeId, setActiveId] = useState<string | null>(() =>
      sessionStorage.getItem("architrial.user"),
    ),
    account =
      accounts.find(
        (a) =>
          a.id === activeId &&
          a.active &&
          a.session === sessionStorage.getItem("architrial.session"),
      ) ?? null,
    [dark, D] = useState(false),
    [modal, M] = useState(""),
    [query, Q] = useState(""),
    [viewing, setViewing] = useState(demos[0].id),
    [gradeTask, setGradeTask] = useState(""),
    [toast, N] = useState(""),
    timer = useRef<any>(null),
    [saved, V] = useState(true),
    [title, rename] = useState("Three-Tier Architecture"),
    [records, setRecords] = useState<Record<string, any>>(
      stored?.records || {
        [demos[0].id]: academicData(demos[0].name),
      },
    ),
    [system, setSystem] = useState<any>(
      () => stored?.system || initialSystem(),
    ),
    [assignedClasses, setClasses] = useState(
      stored?.assignedClasses || seedClasses,
    );
  const log = (
    actor,
    action,
    module,
    target,
    details = "",
    result = "Thành công",
  ) => {
    const entry = audit(actor, action, module, target, details, result);
    setSystem((prev) => ({ ...prev, logs: [entry, ...prev.logs] }));
  };
  const can = (id, action = 0) => allowed(system, role, id, action);
  const role = account?.role ?? -1,
    links =
      menus[role]?.filter(
        ([id]) => can(id) && (id !== "create" || can(id, 1)),
      ) || [],
    requested = resolvePage(route, role),
    page =
      can(requested) && (requested !== "create" || can(requested, 1))
        ? requested
        : "denied",
    classes =
      role === 1
        ? assignedClasses
        : [
            ...assignedClasses.filter(([c]) =>
              seedClasses.some((s) => s[0] === c),
            ),
            ...(records[activeId!]?.joinedCodes || [])
              .map((code) => assignedClasses.find(([c]) => c === code))
              .filter(Boolean),
          ],
    owner = role === 0 ? account!.id : demos[0].id,
    shared: any = Object.fromEntries(
      SHARED.filter((k) => records[demos[0].id]?.[k] !== undefined).map((k) => [
        k,
        records[demos[0].id][k],
      ]),
    ),
    demoName = records[demos[0].id]?.members[0] || demos[0].name,
    groupsNow: any = {
      ...swap(seed, "@me", demoName),
      ...swap(records[demos[0].id]?.groupMeta || {}, "@me", demoName),
    },
    myGroup =
      role === 0
        ? Object.keys(groupsNow).find((id) => {
            const g = groupsNow[id];
            return (
              (g.classCode || "SE1845") ===
                classes[
                  records[owner].class < classes.length
                    ? records[owner].class
                    : 0
                ]?.[0] &&
              g.status !== "Đã giải thể" &&
              g.members?.includes(account!.name)
            );
          })
        : undefined,
    units = unitsOf(
      records,
      shared.groups || records[demos[0].id]?.groups || [],
      groupsNow,
      accounts,
      demoName,
    ),
    submitted = units.filter((u) => u.record.snapshots?.length),
    unit = submitted.find((u) => u.id === viewing) || submitted[0],
    holder =
      role === 1
        ? unit?.id || demos[0].id
        : !myGroup
          ? owner
          : groupsNow[myGroup].members.includes(demoName)
            ? demos[0].id
            : "group:" + myGroup,
    record: any = role === 2 ? {} : recordOf(records, holder),
    sentTasks: string[] = [
      ...new Set<string>((record.snapshots || []).map((s) => s.task)),
    ],
    grading: any = gradingOf(record),
    gradingPage = ["grade", "assistant"].includes(page),
    forStudent = () => {
      const mine = { ...records[owner], ...shared };
      if (mine.class >= classes.length) mine.class = 0;
      const open = mine.assignments.filter((t) => {
        const m = mine.meta?.[t] || {};
        return (
          (!m.status || ["Đã công bố", "Đã đóng"].includes(m.status)) &&
          (!m.classCode ||
            ["Tất cả lớp", classes[mine.class]?.[0]].includes(m.classCode))
        );
      });
      if (
        !open.includes(mine.task) &&
        !(["submit", "grade"].includes(page) && sentTasks.includes(mine.task))
      )
        mine.task = open[0] || mine.task;
      return { ...mine, open };
    },
    instructorView = () => {
      const base: any = { ...records[demos[0].id], ...shared };
      const scoped = gradingPage
        ? taskView(
            record,
            sentTasks.includes(gradeTask)
              ? gradeTask
              : record.snapshots?.at(-1)?.task || base.task,
          )
        : {
            history: units.flatMap((u) =>
              Object.values<any>(gradingOf(u.record)).flatMap(
                (g) => g.history || [],
              ),
            ),
          };
      return {
        ...base,
        ...scoped,
        unitName: unit?.name,
        allSnapshots: units.flatMap((u) => u.record.snapshots || []),
      };
    },
    studentView = () => {
      const mine = forStudent();
      return {
        ...mine,
        ...(holder !== owner ? subOf(record) : {}),
        ...(holder !== owner && (holder === demos[0].id || record.designShared)
          ? designOf(record)
          : {}),
        ...taskView(record, mine.task),
        grading,
        allSnapshots: record.snapshots || [],
        taskOptions: [...new Set([...mine.open, ...sentTasks])],
      };
    },
    data =
      role === 2
        ? system
        : viewOf({
            ...(role === 0 ? studentView() : instructorView()),
            units,
            myGroup: role === 0 ? myGroup : gradingPage ? unit?.gid : undefined,
            students: accounts.filter((a) => a.role === 0).map((a) => a.name),
          }),
    update = (patch) => {
      if (role === 2) return;
      if (patch.assignments)
        log(
          account,
          (patch.assignments.length > data.assignments.length
            ? "Tạo"
            : patch.assignments.length < data.assignments.length
              ? "Xóa"
              : "Sửa") + " bài tập",
          "task",
          "BT-" + patch.assignments.length,
        );
      else if (patch.rubric || patch.scenario)
        log(
          account,
          "Sửa bài tập",
          "task",
          "BT-" + (data.assignments.indexOf(data.task) + 1),
        );
      if (patch.versions) log(account, "Lưu thiết kế", "editor", account.id);
      const stored: any = { ...patch };
      for (const k of ["groupMeta", "groupRequests"])
        if (stored[k]) stored[k] = swap(stored[k], "@me", data.members[0]);
      const events: any[] = [],
        add = (dest, label) => events.push({ dest, label, at: Date.now() });
      Object.entries<any>(patch.groupMeta || {}).forEach(([id, g]) => {
        const was = !!(
            data.groupMeta?.[id]?.members ?? seed[id]?.members
          )?.includes("@me"),
          is = !!g.members?.includes("@me");
        if (g.members && was !== is)
          add(
            "groups",
            (is
              ? "Bạn được thêm vào nhóm "
              : "Bạn đã rời hoặc bị xóa khỏi nhóm ") + id,
          );
      });
      Object.entries<any>(patch.meta || {}).forEach(([t, m]) => {
        const prev = data.meta?.[t];
        if (
          role === 1 &&
          data.assignments.includes(t) &&
          (!prev?.status || prev.status === "Đã công bố") &&
          m.status === "Đã công bố" &&
          JSON.stringify(m) !== JSON.stringify(prev)
        )
          add("task", "Bài tập được cập nhật: " + t);
      });
      if (role === 1 && holder === demos[0].id)
        Object.entries<any>(patch.grading || {}).forEach(([t, g]) => {
          const old = data.grading?.[t]?.published;
          if (
            old &&
            g.published &&
            JSON.stringify(old) !== JSON.stringify(g.published)
          )
            add("grade", "Điểm hoặc nhận xét được cập nhật: " + t);
        });
      if (events.length)
        stored.events = [...events, ...(data.events || [])].slice(0, 30);
      if (stored.snapshots?.length > data.snapshots.length)
        stored.snapshots = [
          ...data.snapshots,
          { ...stored.snapshots.at(-1), by: account!.name },
        ];
      setRecords((prev) => {
        const next = { ...prev };
        const scoped: any = {};
        if (
          role === 0 &&
          stored.versions &&
          holder !== owner &&
          holder !== demos[0].id &&
          !next[holder]?.designShared
        )
          next[holder] = {
            ...academicData("Nhóm"),
            ...recordOf(next, holder),
            ...designOf(next[owner]),
            designShared: true,
          };
        for (const [k, v] of Object.entries(stored)) {
          if (
            k === "snapshots" ||
            [
              "published",
              "review",
              "draft",
              "private",
              "appeal",
              "history",
              "aiLog",
            ].includes(k)
          ) {
            scoped[k] = v;
            continue;
          }
          const to = SHARED.includes(k)
            ? demos[0].id
            : SUB.includes(k) || (role === 0 && DESIGN.test(k))
              ? holder
              : owner;
          next[to] = {
            ...(next[to] || { ...academicData("Nhóm"), ...recordOf(next, to) }),
            [k]: v,
          };
        }
        if (Object.keys(scoped).length)
          next[holder] = writeTask(
            {
              ...(next[holder] ? {} : academicData("Nhóm")),
              ...recordOf(next, holder),
            },
            data.task,
            scoped,
          );
        return next;
      });
    },
    version = data.versions?.length ?? 0,
    save = (ok, graph?) => {
      if (ok && (!saved || title + " v" + version !== data.versions.at(-1)))
        update({
          versions: [...data.versions, title + " v" + (version + 1)],
          ["v" + (version + 1)]: graph,
          versionMeta: {
            ...data.versionMeta,
            [version]: { author: account?.name, at: new Date().toISOString() },
          },
          ...(data.projects
            ? {
                projects: data.projects.map((p) =>
                  p.id === data.activeProject
                    ? { ...p, name: title, updated: now() }
                    : p,
                ),
              }
            : {}),
        });
      V(ok);
    },
    notify = (s) => {
      N(s);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => N(""), 3000);
    },
    navigate = (next: string) => {
      M("");
      Q("");
      setRoute(next);
      window.location.hash = "/" + next;
      window.scrollTo(0, 0);
    },
    go = (id, run = 0) => {
      setFilter({});
      if (id === "run" || id === "compare") update({ run });
      if (page === "editor" && id === "run" && can("run")) {
        log(account, "Xem mô phỏng mẫu", "simulation", account.id);
        setSystem((prev) => ({
          ...prev,
          runs: prev.runs.map((r, i) =>
            i === prev.runs.length - 1 ? { ...r, count: r.count + 1 } : r,
          ),
        }));
      }
      navigate(publicPages.includes(id) ? id : scopes[role] + "/" + id);
    },
    signIn = (user: Account) => {
      if (!user.active) return;
      if (user.role === 0) {
        const saved = records[user.id];
        if (!saved)
          setRecords((prev) => ({
            ...prev,
            [user.id]: academicData(user.name),
          }));
        rename(
          saved?.versions.at(-1)?.replace(/ v\d+$/, "") ||
            "Three-Tier Architecture",
        );
        V(true);
      }
      const login = now(),
        session = system.settings.single
          ? crypto.randomUUID()
          : user.session || crypto.randomUUID();
      sessionStorage.setItem("architrial.user", user.id);
      sessionStorage.setItem("architrial.session", session);
      log(user, "Đăng nhập", "users", user.id);
      setAccounts((prev) =>
        prev.map((a) =>
          a.id === user.id
            ? {
                ...a,
                login,
                session,
                events: [
                  {
                    label: "Đăng nhập thành công",
                    time: login,
                    role: user.role,
                  },
                  ...(a.events || []),
                ].slice(0, 10),
              }
            : a,
        ),
      );
      setActiveId(user.id);
      navigate(scopes[user.role] + "/home");
    },
    register = (fields) => {
      const user = {
        ...fields,
        id: crypto.randomUUID(),
        created: new Date().toISOString(),
        role: 0,
        active: true,
      };
      setAccounts((prev) => [...prev, user]);
      log(user, "Tạo tài khoản", "users", user.id);
      signIn(user);
    },
    logout = () => {
      if (account) {
        log(account, "Đăng xuất", "users", account.id);
        setAccounts((prev) =>
          prev.map((a) =>
            a.id === activeId ? { ...a, session: undefined } : a,
          ),
        );
      }
      sessionStorage.removeItem("architrial.user");
      sessionStorage.removeItem("architrial.session");
      setActiveId(null);
      N("");
      navigate("landing");
    },
    changeAccount = (
      patch: Partial<Pick<Account, "name" | "email" | "password" | "prefs">>,
      label: string,
    ) => {
      if (!account) return;
      log(account, label, "users", account.id);
      if (patch.name && role === 0)
        update({ members: [patch.name, ...data.members.slice(1)] });
      if (
        patch.email &&
        localStorage.getItem("architrial.demo.email") === account.email
      )
        localStorage.setItem("architrial.demo.email", patch.email);
      setAccounts((prev) =>
        prev.map((a) =>
          a.id === activeId
            ? {
                ...a,
                ...patch,
                ...(patch.password ? { passwordAt: now() } : {}),
                events: [
                  { label, time: new Date().toISOString(), role },
                  ...(a.events || []),
                ].slice(0, 10),
              }
            : a,
        ),
      );
    },
    prefs = account?.prefs || {},
    setPrefs = (patch: Preferences, label: string) =>
      changeAccount({ prefs: { ...prefs, ...patch } }, label),
    theme = () => {
      if (account)
        setPrefs({ theme: dark ? "light" : "dark" }, "Đổi giao diện");
      else {
        document.documentElement.classList.toggle("dark", !dark);
        D(!dark);
      }
    };
  useEffect(() => {
    saveState({ accounts, records, system, assignedClasses }).catch(() =>
      notify(
        "Không lưu được dữ liệu. Kiểm tra kết nối hoặc dung lượng trình duyệt.",
      ),
    );
  }, [accounts, records, system, assignedClasses]);
  useEffect(() => {
    function sync(e: StorageEvent) {
      if (e.key === storageKey && e.newValue) location.reload();
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  useEffect(() => {
    if (!account) return;
    let timer;
    const reset = () => {
      clearTimeout(timer);
      timer = setTimeout(logout, 60000 * system.settings.session);
    };
    reset();
    window.addEventListener("pointerdown", reset);
    window.addEventListener("keydown", reset);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointerdown", reset);
      window.removeEventListener("keydown", reset);
    };
  }, [account, system.settings.session]);
  useEffect(() => {
    if (!account) return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const sync = () => {
      const on =
        prefs.theme === "system" ? media.matches : prefs.theme === "dark";
      document.documentElement.classList.toggle("dark", on);
      D(on);
    };
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, [activeId, prefs.theme]);
  useEffect(() => {
    const sync = () => {
      setRoute(readRoute());
      M("");
      Q("");
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  const notifications = (
    role === 2
      ? system.settings.notifications
        ? [
            [
              "system",
              "health",
              !system.simulation.engine
                ? "Máy mô phỏng đã dừng."
                : "Theo dõi dịch vụ và tài nguyên hệ thống.",
            ],
            ...system.reports
              .filter(
                (r) =>
                  !r.archived &&
                  ["Mới mở", "Đang điều tra", "Đang xử lý"].includes(r.status),
              )
              .slice(0, 3)
              .map((r) => ["reports", "reports", r.id + " · " + r.title]),
          ]
        : []
      : role === 1
        ? [
            ["submissions", "submit", "Nhóm A01 · Xem bài nộp"],
            ["tasks", "task", "Bài tập đã công bố · " + data.task],
          ]
        : [
            ["system", "run", "Đã có kết quả mẫu · RUN-2026-00124"],
            ...(data.allSnapshots?.length
              ? [["submissions", "submit", "Nhóm A01 đã nộp bài"]]
              : []),
            ...(Object.values<any>(data.grading || {}).some(
              (g) => g.published || g.private,
            )
              ? [["grades", "grade", "Có điểm hoặc phản hồi mới"]]
              : []),
          ]
  ).filter(([key, dest]) => prefs.alerts?.[key] !== false && can(dest));
  const noteState = data.noteState?.[account?.id ?? ""] || {
      read: [],
      gone: [],
    },
    inbox = account
      ? buildInbox(notifications, data, role, prefs, can).filter(
          (n) => !noteState.gone.includes(n.id),
        )
      : [];
  const editor = page === "editor",
    brief = data.meta?.[data.task] || {},
    personal = Object.hasOwn(accountPages, page),
    current = personal
      ? accountPages[page]
      : links.find((x) => x[0] === page)?.[1],
    cls = classes[data.class] || classes[0],
    props = {
      page,
      role,
      go,
      saved,
      pick: (id, task) => {
        setViewing(id);
        setGradeTask(task);
      },
      notify,
      data,
      update,
      cls,
      classes,
      all: assignedClasses,
      setClasses: (next) => {
        log(
          account,
          (next.length > classes.length
            ? "Tạo"
            : next.length < classes.length
              ? "Xóa"
              : "Sửa") + " lớp học",
          "class",
          next.at(-1)?.[0] || "—",
        );
        setClasses(next);
      },
      can,
      account,
      rate: system.simulation.rate,
      types: system.catalog
        .filter((c) => c.enabled && !c.archived)
        .map((c) => c.name),
      aiEnabled:
        system.ai.enabled &&
        system.ai.suggestions &&
        system.providers.some(
          (p) => p.id === system.primary && p.enabled && p.configured,
        ),
      trackAI: () => {
        const p = system.providers.find((p) => p.id === system.primary);
        const request = {
          name: p.name,
          model: p.model,
          action: "Gợi ý phản hồi",
          time: now(),
          result: "Thành công",
          tokens: Math.min(p.tokens, 420),
        };
        setSystem((prev) => ({
          ...prev,
          requests: [request, ...prev.requests],
        }));
      },
    },
    close = () => {
      M("");
      Q("");
    };
  const projectName =
    role === 0
      ? data.projects?.find((p) => p.id === data.activeProject)?.name
      : undefined;
  useEffect(() => {
    if (projectName) {
      rename(projectName);
      V(true);
    }
  }, [activeId, data?.activeProject, projectName]);
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (
        current &&
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === "k"
      ) {
        event.preventDefault();
        M("Tìm kiếm");
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [current]);
  if (!current) {
    if (page === "denied")
      return (
        <main className="min-h-screen grid place-items-center p-5">
          <div className="box max-w-md">
            <Logo />
            <ShieldAlert className="red" />
            <h1>Truy cập bị từ chối</h1>
            <p>
              {account
                ? "Tài khoản " +
                  roles[role] +
                  " không có quyền truy cập trang này."
                : "Bạn cần đăng nhập bằng tài khoản có quyền truy cập."}
            </p>
            <button
              className="primary"
              onClick={() => go(account ? "home" : "login")}
            >
              {account ? "Về trang tổng quan" : "Đăng nhập"}
            </button>
            <button onClick={() => go("landing")}>Trang chủ</button>
          </div>
        </main>
      );
    return (
      <Public
        key={page}
        {...{
          page,
          go,
          account,
          accounts,
          policy: system.settings,
          failed: (a) =>
            log(
              a || { name: "Khách", id: "—" },
              "Đăng nhập",
              "users",
              a?.id || "—",
              "Thông tin không hợp lệ",
              "Thất bại",
            ),
          register,
          signIn,
          dark,
          theme,
        }}
      />
    );
  }
  const action = (icon, label, fn, active = false) => {
    const I = icon;
    return (
      <button
        key={label}
        className={"nav " + (active ? "active" : "")}
        aria-label={label}
        aria-current={active ? "page" : undefined}
        title={label}
        onClick={fn}
      >
        <I />
        <span>{label}</span>
      </button>
    );
  };
  return (
    <>
      <header className="top row">
        <button
          className="flat"
          style={{ color: "var(--text)" }}
          onClick={() => go("landing")}
        >
          <Logo />
        </button>
        <span className="sep" />
        <button
          className="flat"
          onClick={() =>
            personal || role === 2
              ? go("home")
              : editor
                ? go("group")
                : M("Chọn lớp học")
          }
        >
          {personal
            ? "Tài khoản"
            : editor
              ? "Thiết kế kiến trúc"
              : role === 2
                ? "Hệ thống"
                : cls[0]}
        </button>
        <ChevronRight size={15} className="muted crumb" />
        <strong className="truncate text-sm">{editor ? title : current}</strong>
        {editor && (
          <>
            <Badge tone="brand">v{version}</Badge>
            <span className="saved row muted text-xs">
              {saved ? (
                <CloudCheck className="green" />
              ) : (
                <CloudOff className="amber" />
              )}
              {saved ? "Đã lưu" : "Chưa lưu"}
            </span>
          </>
        )}
        <div className="grow" />
        {!editor && (
          <span className="crumb">
            <Badge tone="brand">{roles[role]}</Badge>
          </span>
        )}
        <button className="topsearch" onClick={() => M("Tìm kiếm")}>
          <Search />
          Tìm kiếm…<kbd>{/Mac/.test(navigator.platform) ? "⌘" : "Ctrl"} K</kbd>
        </button>
        <IconBtn
          icon={Bell}
          label="Thông báo"
          className={
            inbox.some((n) => !noteState.read.includes(n.id))
              ? "icon bell"
              : "icon"
          }
          data-count={Math.min(
            99,
            inbox.filter((n) => !noteState.read.includes(n.id)).length,
          )}
          onClick={() => M("Thông báo")}
        />
        <span className="sep" />
        <AccountMenu account={account!} go={go} logout={logout} />
      </header>
      <div className="shell">
        <nav
          aria-label="Điều hướng chính"
          className={"rail " + (editor ? "slim" : "")}
        >
          {links.map(([id, label, I], i) => (
            <div key={id} className="contents">
              {id === "editor" && <hr />}
              {action(I, label, () => go(id), id === page)}
            </div>
          ))}
          <div className="grow" />
          <div className="railsearch">
            {action(Search, "Tìm kiếm", () => M("Tìm kiếm"))}
          </div>
          {action(
            dark ? Sun : Moon,
            dark ? "Giao diện sáng" : "Giao diện tối",
            theme,
          )}
          {action(CircleHelp, "Trợ giúp và tài liệu", () =>
            M("Trợ giúp và tài liệu"),
          )}
          {action(LogOut, "Đăng xuất", logout)}
        </nav>
        <main
          className="workspace"
          ref={(el) => {
            if (el && el.dataset.page !== page) {
              el.scrollTop = 0;
              el.dataset.page = page;
            }
          }}
        >
          {role === 0 && (
            <div className="h-full" hidden={!editor}>
              <Editor
                key={data.editorKey || 0}
                {...{
                  go,
                  notify,
                  save,
                  draftKey:
                    account!.id +
                    ":" +
                    (data.activeProject || "") +
                    ":" +
                    version,
                  title,
                  rename,
                  version,
                  initialGraph: data["v" + version],
                  scenario:
                    brief.rate || data.scenario || system.simulation.rate,
                  components: system.catalog,
                  onRun: (graph) => {
                    const rate = Number(
                      brief.rate || data.scenario || system.simulation.rate,
                    );
                    const design =
                      !saved || title + " v" + version !== data.versions.at(-1)
                        ? title + " v" + (version + 1)
                        : data.versions.at(-1);
                    update({
                      simRuns: [
                        {
                          id: "RUN-" + Date.now().toString(36).toUpperCase(),
                          at: now(),
                          design,
                          task: data.task,
                          rate,
                          ...simulate(graph, rate),
                          error:
                            graph.nodes.length && graph.edges.length
                              ? ""
                              : "Thiết kế chưa có thành phần được kết nối.",
                        },
                        ...(data.simRuns || []),
                      ],
                    });
                  },
                  issues: (graph) =>
                    ["required", "restricted"].flatMap((key) =>
                      String(brief[key] || "")
                        .split(/[,;·\n]+/)
                        .map((x) => x.trim().toLowerCase())
                        .filter(Boolean)
                        .filter(
                          (x) =>
                            graph.nodes.some(
                              (n) => String(n.name).toLowerCase() === x,
                            ) ===
                            (key === "restricted"),
                        )
                        .map(
                          (x) =>
                            (key === "required"
                              ? "Thiếu thành phần: "
                              : "Thành phần bị cấm: ") + x,
                        ),
                    ),
                  config: {
                    ...system.simulation,
                    ...(brief.duration
                      ? { duration: brief.duration, warm: brief.warmup }
                      : {}),
                  },
                  can,
                  cls: cls[0],
                }}
              />
            </div>
          )}
          {role === 1 && gradingPage && unit && (
            <div className="row flex-wrap px-6 pt-4">
              <label>
                Bài nộp của
                <select
                  value={unit.id}
                  onChange={(e) => setViewing(e.target.value)}
                >
                  {submitted.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Bài tập
                <select
                  value={data.task}
                  onChange={(e) => setGradeTask(e.target.value)}
                >
                  {sentTasks.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
            </div>
          )}
          {role === 0 && ["submit", "grade"].includes(page) && (
            <label className="row px-6 pt-4">
              Bài tập
              <select
                value={data.task}
                onChange={(e) => update({ task: e.target.value })}
              >
                {data.taskOptions.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
          )}
          {personal ? (
            <AccountPage
              key={account!.id + page}
              logins={system.logs
                .filter(
                  (l) => l.actorId === account!.id && l.action === "Đăng nhập",
                )
                .slice(0, 5)}
              account={account!}
              page={page}
              go={go}
              notify={notify}
              data={data}
              classes={classes}
              update={update}
              min={system.settings.minLength}
              changeAccount={changeAccount}
              setPrefs={setPrefs}
              logout={logout}
              emailTaken={(email) =>
                accounts.some((a) => a.id !== activeId && a.email === email)
              }
            />
          ) : role === 2 ? (
            <Suspense
              fallback={
                <p className="page" role="status">
                  Đang tải quản trị…
                </p>
              }
            >
              <Admin
                key={page}
                {...{
                  page,
                  account,
                  accounts,
                  setAccounts,
                  system,
                  setSystem,
                  notify,
                  filter,
                  can,
                  log,
                  assignedClasses,
                  records,
                  go: (target, filters = {}) => {
                    go(target);
                    setFilter(filters);
                  },
                }}
              />
            </Suspense>
          ) : (
            !editor && (
              <Pages
                key={
                  page +
                  role +
                  data.class +
                  owner +
                  (["submit", "grade", "assistant"].includes(page)
                    ? holder + data.task
                    : "")
                }
                {...props}
                reviewers={accounts
                  .filter((x) => x.role === 1)
                  .map((x) => x.name)}
              />
            )
          )}
        </main>
      </div>
      {modal && (
        <Modal title={modal} close={close}>
          {modal === "Chọn lớp học" ? (
            classes.map(([code, name], i) => (
              <button
                key={code}
                onClick={() => {
                  update({ class: i });
                  go("class");
                }}
              >
                {code} · {name}
              </button>
            ))
          ) : modal === "Tìm kiếm" ? (
            <>
              <input
                autoFocus
                placeholder={
                  role === 2
                    ? "Tìm trang quản trị…"
                    : "Tìm trang, lớp học, bài tập…"
                }
                value={query}
                onChange={(ev) => Q(ev.target.value)}
              />
              <div className="searchResults">
                {[
                  ...links,
                  ...Object.entries(accountPages),
                  ...(role === 2
                    ? []
                    : [
                        ["task", data.task],
                        ...(role === 0 ? [["run", "RUN-2026-00124"]] : []),
                        ...classes.map((c) => ["class", c.join(" · ")]),
                      ]),
                ]
                  .filter((x) =>
                    x[1].toLowerCase().includes(query.toLowerCase()),
                  )
                  .map(([id, t]) => (
                    <button
                      className="flat justify-start"
                      key={t}
                      onClick={() => {
                        if (id === "class" && t.includes("·"))
                          update({
                            class: classes.findIndex((c) => t.includes(c[0])),
                          });
                        go(id);
                      }}
                    >
                      {t}
                    </button>
                  ))}
              </div>
            </>
          ) : modal === "Thông báo" ? (
            <>
              <Inbox
                items={inbox}
                state={noteState}
                go={go}
                save={(v) =>
                  role === 2
                    ? setSystem((prev) => ({
                        ...prev,
                        noteState: {
                          ...prev.noteState,
                          [account?.id ?? ""]: v,
                        },
                      }))
                    : update({
                        noteState: {
                          ...data.noteState,
                          [account?.id ?? ""]: v,
                        },
                      })
                }
              />
            </>
          ) : modal === "Trợ giúp và tài liệu" ? (
            <>
              <p>
                {
                  [
                    "Kéo thành phần vào lưới, chọn nút nguồn rồi dùng công cụ liên kết để chọn đích.",
                    "Chọn lớp học, tạo bài tập và xét duyệt bài nộp. Phản hồi AI cần được giảng viên duyệt.",
                    "Quản lý tài khoản, phân quyền và theo dõi hoạt động hệ thống.",
                  ][role]
                }
              </p>
              <p>
                Đăng xuất để thử tài khoản khác. Dữ liệu minh họa được lưu trên
                trình duyệt này.
              </p>
              <button onClick={() => go("landing")}>
                Giới thiệu ArchiTrial
              </button>
            </>
          ) : null}
        </Modal>
      )}
      {toast && (
        <div role="status" className="toast">
          {toast}
        </div>
      )}
    </>
  );
}
