import Inbox, { buildInbox } from "./features/classroom/Inbox";
import { saveState } from "@/lib/api";
import { storageKey, initialUsers, initialSystem, audit, allowed, now, uid } from "@/lib/model";
import { lazy, Suspense } from "react";
const Admin = lazy(() => import("./features/admin/Admin"));
import { useState, useRef, useEffect } from "react";
import {
  Bell,
  CircleHelp,
  Moon,
  Sun,
  Search,
  ChevronRight,
  CloudCheck,
  CloudOff,
  ShieldAlert,
} from "lucide-react";
import { Logo, IconBtn, Modal, Badge } from "@/components/ui";
import AccountPage, { AccountMenu } from "./features/account/AccountPage";
import { seed } from "./features/classroom/Groups";
import { simulate } from "@/lib/simulate";
import CohortReview from "./features/instructor/Cohort";
import SimRuns from "./features/classroom/SimRuns";
import Analytics from "./features/classroom/Analytics";
import Editor from "./features/editor/Editor";
import Pages, { classes as seedClasses, assignment } from "./features/classroom/Pages";
import Public from "./features/public/Public";
import {
  accountPages,
  type Preferences,
  menus,
  roles,
  demos,
  scopes,
  publicPages,
  parseRoute,
  resolvePage,
  type Account,
} from "@/lib/access";
import { parseJoinPayload } from "./features/classroom/ClassJoinModal";
const PENDING_JOIN_KEY = "architrial.pendingJoin";
const normalizePath = (raw: string) =>
  raw.replace(/^#?\/+/, "").replace(/\/+$/, "").replace(/\/{2,}/g, "/");
const readPendingJoin = () => {
  try {
    const params = new URLSearchParams(window.location.search);
    const otp = params.get("otp") || params.get("token") || "";
    const code = params.get("code") || "";
    if (otp || code) {
      const payload = parseJoinPayload(window.location.href);
      sessionStorage.setItem(PENDING_JOIN_KEY, JSON.stringify(payload));
      return payload;
    }
    const raw = sessionStorage.getItem(PENDING_JOIN_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};
const readRoute = () => {
  if (window.location.hash.startsWith("#/")) {
    const legacy = normalizePath(window.location.hash);
    const clean = "/" + (legacy === "landing" ? "" : legacy) + window.location.search;
    window.history.replaceState(null, "", clean || "/");
  }
  const clean = normalizePath(window.location.pathname);
  if (!clean || clean === "landing") return "landing";
  if (scopes.includes(clean)) return clean + "/home";
  return clean;
};
import { gradingOf, taskView, writeTask, recordOf, unitsOf } from "./features/classroom/records";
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
];
const swap = (value: any, from: string, to: string) =>
  value === undefined ? value : JSON.parse(JSON.stringify(value), (_, x) => (x === from ? to : x));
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
  ...Object.fromEntries(Object.entries(record || {}).filter(([k]) => SUB.includes(k))),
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
    [initialRoute] = useState(readRoute),
    [route, setRoute] = useState(initialRoute),
    [pendingJoin, setPendingJoin] = useState<any>(() => readPendingJoin()),
    [openedClass, setOpenedClassState] = useState(() => {
      const parsed = parseRoute(initialRoute);
      return parsed.page === "class" && parsed.param ? parsed.param.toUpperCase() : "";
    }),
    [gradeOpened, setGradeOpened] = useState(false),
    [taskDetail, setTaskDetail] = useState(""),
    [peerFocus, setPeerFocus] = useState<{ groupId: string; target: string; nonce: number } | null>(null),
    [accounts, setAccounts] = useState<Account[]>(() => stored?.accounts || initialUsers()),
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
    [system, setSystem] = useState<any>(() => stored?.system || initialSystem()),
    [assignedClasses, setClasses] = useState(stored?.assignedClasses || seedClasses);
  const log = (actor, action, module, target, details = "", result = "Thành công") => {
    const entry = audit(actor, action, module, target, details, result);
    setSystem((prev) => ({ ...prev, logs: [entry, ...prev.logs] }));
  };
  const can = (id, action = 0) => allowed(system, role, id, action);
  const role = account?.role ?? -1,
    links = menus[role]?.filter(([id]) => can(id) && (id !== "create" || can(id, 1))) || [],
    requested = resolvePage(route, role),
    page = can(requested) && (requested !== "create" || can(requested, 1)) ? requested : "denied";
  const owner = role === 0 ? account!.id : demos[0].id,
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
    ownerOfClass = (code: string) => shared.classMeta?.[code]?.ownerId || demos[1].id,
    classes =
      role === 1
        ? assignedClasses.filter(([c]) => ownerOfClass(c) === account!.id)
        : [
            ...new Set<string>([
              // TODO(BE): Replace demo auto-enrollment with real class_enrollments lookup from API.
              ...(activeId === demos[0].id ? ["SE1845"] : []),
              ...(records[activeId!]?.joinedCodes || []),
            ]),
          ]
            .map((code) => assignedClasses.find(([c]) => c === code))
            .filter(Boolean),
    myGroup =
      role === 0
        ? Object.keys(groupsNow).find((id) => {
            const g = groupsNow[id];
            return (
              (g.classCode || "SE1845") ===
                classes[records[owner].class < classes.length ? records[owner].class : 0]?.[0] &&
              g.status !== "Đã giải thể" &&
              g.members?.includes(account!.name)
            );
          })
        : undefined,
    myClassCodes = new Set<string>(classes.map(([c]) => c)),
    rawGroups: string[] = shared.groups || records[demos[0].id]?.groups || [],
    classOfGroup = (gid: string) => groupsNow[gid]?.classCode || "SE1845",
    isMyGroup = (gid: string) => myClassCodes.has(classOfGroup(gid)),
    isMyAssignment = (t: string, metaMap = shared.meta) => {
      const m = metaMap?.[t] || {};
      if (m.classCode && m.classCode !== "Tất cả lớp") return myClassCodes.has(m.classCode);
      return (m.ownerId || demos[1].id) === account?.id;
    },
    rawUnits = unitsOf(records, rawGroups, groupsNow, accounts, demoName),
    units =
      role === 1
        ? rawUnits.filter((u) =>
            u.gid
              ? isMyGroup(u.gid)
              : (u.record.snapshots || []).some((s) => isMyAssignment(s.task)),
          )
        : rawUnits,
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
    record: any = role === 2 || (role === 1 && !unit) ? {} : recordOf(records, holder),
    sentTasks: string[] = [...new Set<string>((record.snapshots || []).map((s) => s.task))],
    grading: any = gradingOf(record),
    gradingPage = ["grade", "assistant"].includes(page),
    forStudent = () => {
      const mine = { ...records[owner], ...shared };
      if (mine.class >= classes.length) mine.class = 0;
      const activeProj = mine.projects?.find((p) => p.id === mine.activeProject);
      const currentClass =
        (page === "editor" &&
        activeProj?.classCode &&
        classes.some(([c]) => c === activeProj.classCode)
          ? activeProj.classCode
          : undefined) || classes[mine.class]?.[0];
      const open = mine.assignments.filter((t) => {
        const m = mine.meta?.[t] || {};
        const inClass = !currentClass
          ? false
          : m.classCode && m.classCode !== "Tất cả lớp"
            ? m.classCode === currentClass
            : (m.ownerId || demos[1].id) === ownerOfClass(currentClass);
        return (!m.status || ["Đã công bố", "Đã đóng"].includes(m.status)) && inClass;
      });
      if (
        page === "editor" &&
        activeProj?.task &&
        (open.includes(activeProj.task) || sentTasks.includes(activeProj.task))
      ) {
        mine.task = activeProj.task;
      } else if (
        !open.includes(mine.task) &&
        !(["submit", "grade"].includes(page) && sentTasks.includes(mine.task))
      ) {
        mine.task = open[0] || "";
      }
      return { ...mine, open };
    },
    instructorView = () => {
      const base: any = { ...records[demos[0].id], ...shared };
      const ownGroups = (base.groups || []).filter(isMyGroup);
      const ownAssignments = (base.assignments || []).filter((t) => isMyAssignment(t, base.meta));
      const ownEnrollments = base.enrollments
        ? base.enrollments.filter((e) => myClassCodes.has(e.code))
        : account?.id === demos[1].id
          ? undefined
          : [];
      const ownNotices = (base.notices || []).filter((n) => myClassCodes.has(n.code));
      const ownTask = ownAssignments.includes(base.task) ? base.task : ownAssignments[0] || "";
      const scoped = gradingPage
        ? unit
          ? taskView(
              record,
              sentTasks.includes(gradeTask) ? gradeTask : record.snapshots?.at(-1)?.task || ownTask,
            )
          : {
              snapshots: [],
              published: null,
              review: null,
              draft: null,
              private: null,
              appeal: null,
              history: [],
              aiLog: [],
              gradeVersions: [],
              task: ownTask,
            }
        : {
            history: units.flatMap((u) =>
              Object.values<any>(gradingOf(u.record)).flatMap((g) => g.history || []),
            ),
          };
      return {
        ...base,
        groups: ownGroups,
        assignments: ownAssignments,
        ...(ownEnrollments !== undefined ? { enrollments: ownEnrollments } : {}),
        notices: ownNotices,
        task: ownTask,
        class: base.class < classes.length ? base.class : 0,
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
            ...(role === 0
              ? studentView()
              : role === 1
                ? instructorView()
                : { ...records[demos[0].id], ...shared, allSnapshots: [] }),
            units,
            myGroup: role === 0 ? myGroup : gradingPage ? unit?.gid : undefined,
            students: accounts
              .filter(
                (a) =>
                  a.role === 0 && (a.status || (a.active ? "Hoạt động" : "Tạm khóa")) !== "Đã xóa",
              )
              .map((a) => a.name),
            ...(role === 1
              ? {
                  studentDirectory: accounts
                    .filter(
                      (a) =>
                        a.role === 0 &&
                        (a.status || (a.active ? "Hoạt động" : "Tạm khóa")) !== "Đã xóa",
                    )
                    .map(({ id, name, email, studentId, active, status }) => ({
                      id,
                      name,
                      email,
                      studentId,
                      active,
                      status: status || (active ? "Hoạt động" : "Tạm khóa"),
                    })),
                }
              : {}),
          }),
    update = (patch) => {
      if (role === 2) return;
      if (patch.assignments) {
        const added = patch.assignments.find((t) => !data.assignments.includes(t));
        const removed = data.assignments.find((t) => !patch.assignments.includes(t));
        const verb =
          patch.assignments.length > data.assignments.length
            ? "Tạo bài tập"
            : patch.assignments.length < data.assignments.length
              ? "Xóa bài tập"
              : "Sửa bài tập";
        log(account, verb, "task", added || removed || data.task || "—");
      } else if (patch.meta) {
        Object.entries<any>(patch.meta).forEach(([t, m]) => {
          const prev = data.meta?.[t];
          if (JSON.stringify(m) !== JSON.stringify(prev)) {
            log(
              account,
              prev?.status !== m.status
                ? `Cập nhật trạng thái bài tập (${m.status})`
                : "Sửa bài tập",
              "task",
              t,
            );
          }
        });
      } else if (patch.rubric || patch.scenario) {
        log(account, "Sửa bài tập", "task", data.task || "—");
      }
      if (patch.rubrics) {
        const prevLen = (data.rubrics || []).length;
        const verb =
          patch.rubrics.length > prevLen
            ? "Tạo rubric"
            : patch.rubrics.length < prevLen
              ? "Xóa rubric"
              : "Cập nhật rubric";
        log(account, verb, "grade", patch.rubrics.at(-1)?.name || "Rubric");
      }
      if (patch.groups) {
        const added = patch.groups.find((g) => !(data.groups || []).includes(g));
        const removed = (data.groups || []).find((g) => !patch.groups.includes(g));
        log(
          account,
          added ? "Tạo nhóm" : removed ? "Xóa nhóm" : "Cập nhật nhóm",
          "groups",
          added || removed || "—",
        );
      } else if (patch.groupMeta) {
        Object.entries<any>(patch.groupMeta).forEach(([gid, g]) => {
          if (JSON.stringify(g) !== JSON.stringify(data.groupMeta?.[gid]))
            log(
              account,
              g.status === "Đã giải thể" ? "Giải thể nhóm" : "Cập nhật nhóm",
              "groups",
              gid,
            );
        });
      }
      if (patch.enrollments) {
        const prevLen = (data.enrollments || []).length;
        const verb =
          patch.enrollments.length > prevLen
            ? "Thêm sinh viên lớp"
            : patch.enrollments.length < prevLen
              ? "Xóa sinh viên lớp"
              : "Cập nhật ghi danh";
        log(account, verb, "class", `${patch.enrollments.length} ghi danh`);
      }
      if (patch.ranking) {
        const prevPub = !!data.ranking?.published;
        if (prevPub !== !!patch.ranking.published) {
          log(
            account,
            patch.ranking.published ? "Công bố bảng xếp hạng" : "Ẩn bảng xếp hạng",
            "analytics",
            patch.ranking.task || "—",
          );
        } else if (
          patch.ranking.publishedSnapshot?.publishedAt !==
          data.ranking?.publishedSnapshot?.publishedAt
        ) {
          log(account, "Cập nhật bảng xếp hạng công bố", "analytics", patch.ranking.task || "—");
        }
      }
      if (patch.snapshots?.length > data.snapshots.length) {
        log(
          account,
          data.snapshots.length ? "Nộp lại bài" : "Nộp bài",
          "submit",
          data.task || "—",
          patch.snapshots.at(-1)?.batchId || "",
        );
      }
      if (patch.published && JSON.stringify(patch.published) !== JSON.stringify(data.published)) {
        const gv = patch.gradeVersions?.[0];
        log(
          account,
          gv?.reason && gv.reason !== "Công bố lần đầu" ? "Điều chỉnh điểm" : "Công bố điểm",
          "grade",
          `${unit?.name || data.myGroup || "—"} · ${data.task}`,
          gv ? `${gv.total}/100` : "",
        );
      } else if (patch.published === null && data.published) {
        log(account, "Thu hồi điểm", "grade", `${unit?.name || "—"} · ${data.task}`);
      } else if (patch.private && patch.private !== data.private) {
        log(account, "Gửi phản hồi riêng", "grade", `${unit?.name || "—"} · ${data.task}`);
      }
      if (patch.versions) log(account, "Lưu thiết kế", "editor", account.id);
      const stored: any = { ...patch };
      if (role === 1) {
        const rawBase = records[demos[0].id] || {};
        if (stored.assignments) {
          const foreign = (rawBase.assignments || []).filter(
            (t) => !isMyAssignment(t, rawBase.meta),
          );
          stored.assignments = [...new Set([...foreign, ...stored.assignments])];
        }
        if (stored.groups) {
          const foreign = (rawBase.groups || []).filter((gid) => !isMyGroup(gid));
          stored.groups = [...new Set([...foreign, ...stored.groups])];
        }
        if (stored.enrollments) {
          const foreign = (rawBase.enrollments || []).filter((e) => !myClassCodes.has(e.code));
          stored.enrollments = [...foreign, ...stored.enrollments];
        }
        if (stored.notices) {
          const foreign = (rawBase.notices || []).filter((n) => !myClassCodes.has(n.code));
          stored.notices = [...foreign, ...stored.notices];
        }
      }
      for (const k of ["groupMeta", "groupRequests"])
        if (stored[k]) stored[k] = swap(stored[k], "@me", data.members[0]);
      const events: any[] = [],
        add = (dest, label) => events.push({ dest, label, at: Date.now() });
      Object.entries<any>(patch.groupMeta || {}).forEach(([id, g]) => {
        const was = !!(data.groupMeta?.[id]?.members ?? seed[id]?.members)?.includes("@me"),
          is = !!g.members?.includes("@me");
        if (g.members && was !== is)
          add(
            "groups",
            (is ? "Bạn được thêm vào nhóm " : "Bạn đã rời hoặc bị xóa khỏi nhóm ") + id,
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
          if (old && g.published && JSON.stringify(old) !== JSON.stringify(g.published))
            add("grade", "Điểm hoặc nhận xét được cập nhật: " + t);
        });
      if (events.length) stored.events = [...events, ...(data.events || [])].slice(0, 30);
      if (stored.snapshots?.length > data.snapshots.length)
        stored.snapshots = [...data.snapshots, { ...stored.snapshots.at(-1), by: account!.name }];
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
              "gradeVersions",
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
    save = (ok, graph?, nextSheets?) => {
      if (ok && (!saved || title + " v" + version !== data.versions.at(-1)))
        update({
          versions: [...data.versions, title + " v" + (version + 1)],
          ["v" + (version + 1)]: graph,
          versionMeta: {
            ...data.versionMeta,
            [version]: {
              author: account?.name,
              at: new Date().toISOString(),
              ...(nextSheets ? { sheets: nextSheets } : {}),
            },
          },
          ...(data.projects
            ? {
                projects: data.projects.map((p) =>
                  p.id === data.activeProject
                    ? {
                        ...p,
                        name: title,
                        updated: now(),
                        ...(nextSheets ? { sheets: nextSheets } : {}),
                      }
                    : p,
                ),
              }
            : {}),
        });
      else if (ok && nextSheets && data.projects)
        update({
          projects: data.projects.map((p) =>
            p.id === data.activeProject
              ? { ...p, name: title, updated: now(), sheets: nextSheets }
              : p,
          ),
        });
      V(ok);
    },
    notify = (s) => {
      N(s);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => N(""), 3000);
    },
    clearPendingJoin = () => {
      sessionStorage.removeItem(PENDING_JOIN_KEY);
      setPendingJoin(null);
    },
    navigate = (next: string, replace = false) => {
      M("");
      Q("");
      setRoute(next);
      const urlPath = !next || next === "landing" ? "/" : "/" + normalizePath(next);
      if (replace) window.history.replaceState(null, "", urlPath);
      else if (window.location.pathname + window.location.search !== urlPath) {
        window.history.pushState(null, "", urlPath);
      }
      window.dispatchEvent(new Event("routechange"));
      window.scrollTo(0, 0);
    },
    setOpenedClass = (code: string) => {
      const clean = code ? code.trim().toUpperCase() : "";
      setOpenedClassState(clean);
      if (role === 0 || role === 1) {
        navigate(clean ? `${scopes[role]}/class/${encodeURIComponent(clean)}` : `${scopes[role]}/class`);
      }
    },
    go = (id, run = 0) => {
      setFilter({});
      if (id === "class") setOpenedClassState("");
      if (id === "grade" && page === "assistant") setGradeOpened(true);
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
        rename(saved?.versions.at(-1)?.replace(/ v\d+$/, "") || "Three-Tier Architecture");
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
      const hasPendingJoin =
        user.role === 0 && (pendingJoin?.otp || pendingJoin?.code || sessionStorage.getItem(PENDING_JOIN_KEY));
      navigate(hasPendingJoin ? "student/class" : scopes[user.role] + "/home", true);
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
    resetPassword = (mail: string, hashed: string) => {
      const target = accounts.find((a) => a.email?.toLowerCase() === mail.toLowerCase());
      if (!target) return;
      const stamp = now();
      setAccounts((prev) =>
        prev.map((a) =>
          a.id === target.id
            ? {
                ...a,
                password: hashed,
                passwordAt: stamp,
                session: undefined,
                events: [
                  { label: "Đặt lại mật khẩu qua OTP", time: stamp, role: a.role },
                  ...(a.events || []),
                ].slice(0, 10),
              }
            : a,
        ),
      );
      log(target, "Đặt lại mật khẩu", "users", target.id, "Xác thực OTP qua email (mô phỏng)");
    },
    logout = () => {
      if (account) {
        log(account, "Đăng xuất", "users", account.id);
        setAccounts((prev) =>
          prev.map((a) => (a.id === activeId ? { ...a, session: undefined } : a)),
        );
      }
      sessionStorage.removeItem("architrial.user");
      sessionStorage.removeItem("architrial.session");
      setOpenedClassState("");
      setGradeOpened(false);
      setTaskDetail("");
      setActiveId(null);
      N("");
      navigate("login");
    },
    changeAccount = (
      patch: Partial<Pick<Account, "name" | "email" | "password" | "prefs">>,
      label: string,
    ) => {
      if (!account) return;
      log(account, label, "users", account.id);
      if (patch.name) {
        if (role === 0) update({ members: [patch.name, ...data.members.slice(1)] });
        onUserSync([{ ...account, ...patch }], accounts);
      }
      if (patch.email && localStorage.getItem("architrial.demo.email") === account.email)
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
      if (account) setPrefs({ theme: dark ? "light" : "dark" }, "Đổi giao diện");
      else {
        document.documentElement.classList.toggle("dark", !dark);
        D(!dark);
      }
    };
  useEffect(() => {
    saveState({ accounts, records, system, assignedClasses }).catch(() =>
      notify("Không lưu được dữ liệu. Kiểm tra kết nối hoặc dung lượng trình duyệt."),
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
    document.title = system.settings.platform || "ArchiTrial Platform";
  }, [system.settings.platform]);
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
      const on = prefs.theme === "system" ? media.matches : prefs.theme === "dark";
      document.documentElement.classList.toggle("dark", on);
      D(on);
    };
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, [activeId, prefs.theme]);
  useEffect(() => {
    if (window.location.search && (pendingJoin?.otp || pendingJoin?.code)) {
      window.history.replaceState(null, "", window.location.pathname || "/");
    }
    if (!account && (pendingJoin?.otp || pendingJoin?.code) && route.startsWith("student/class")) {
      navigate("login", true);
    }
  }, [account, pendingJoin, route]);
  useEffect(() => {
    const sync = () => {
      const next = readRoute();
      const parsed = parseRoute(next);
      setRoute(next);
      if (parsed.page === "class") {
        setOpenedClassState(parsed.param ? parsed.param.toUpperCase() : "");
      } else {
        setOpenedClassState("");
      }
      M("");
      Q("");
      window.scrollTo(0, 0);
    };
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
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
                (r) => !r.archived && ["Mới mở", "Đang điều tra", "Đang xử lý"].includes(r.status),
              )
              .slice(0, 3)
              .map((r) => ["reports", "reports", r.id + " · " + r.title]),
          ]
        : []
      : role === 1
        ? [
            ...(submitted.length
              ? [["submissions", "submit", `${submitted[0].name} · Xem bài nộp`]]
              : []),
            ...(data.task ? [["tasks", "task", "Bài tập đã công bố · " + data.task]] : []),
          ]
        : [
            ["system", "run", "Đã có kết quả mẫu · RUN-2026-00124"],
            ...(data.allSnapshots?.length
              ? [["submissions", "submit", "Nhóm A01 đã nộp bài"]]
              : []),
            ...(Object.values<any>(data.grading || {}).some((g) => g.published || g.private)
              ? [["grades", "grade", "Có điểm hoặc phản hồi mới"]]
              : []),
          ]
  ).filter(([key, dest]) => prefs.alerts?.[key] !== false && can(dest));
  const noteState = data.noteState?.[account?.id ?? ""] || {
      read: [],
      gone: [],
    },
    inbox = account
      ? buildInbox(notifications, data, role, prefs, can, classes).filter(
          (n) => !noteState.gone.includes(n.id),
        )
      : [];
  const editor = page === "editor",
    brief = data.meta?.[data.task] || {},
    personal = Object.hasOwn(accountPages, page),
    current = personal ? accountPages[page] : links.find((x) => x[0] === page)?.[1],
    cls = classes[data.class] || classes[0] || ["", "Chưa có lớp"],
    props = {
      page,
      role,
      go,
      saved,
      pick: (id, task) => {
        setViewing(id);
        setGradeTask(task);
        setGradeOpened(true);
      },
      notify,
      data,
      update,
      cls,
      classes,
      openedClass,
      setOpenedClass,
      pendingJoin,
      clearPendingJoin,
      gradeOpened,
      setGradeOpened,
      taskDetail,
      setTaskDetail,
      peerFocus,
      clearPeerFocus: () => setPeerFocus(null),
      submitFilter: filter,
      setSubmitFilter: setFilter,
      onRenameClassCode: (oldCode: string, newCode: string) => {
        setRecords((prev) => {
          const next = { ...prev };
          Object.keys(next).forEach((k) => {
            if (next[k]?.joinedCodes?.includes(oldCode)) {
              next[k] = {
                ...next[k],
                joinedCodes: next[k].joinedCodes.map((c) => (c === oldCode ? newCode : c)),
              };
            }
          });
          return next;
        });
      },
      onRenameTask: (oldName: string, newName: string) => {
        setRecords((prev) => {
          const next = { ...prev };
          Object.keys(next).forEach((k) => {
            if (next[k]?.projects?.some((p) => p.task === oldName)) {
              next[k] = {
                ...next[k],
                projects: next[k].projects.map((p) =>
                  p.task === oldName ? { ...p, task: newName } : p,
                ),
              };
            }
          });
          return next;
        });
      },
      all: assignedClasses,
      setClasses: (next) => {
        const merged =
          role === 1
            ? [...assignedClasses.filter(([c]) => ownerOfClass(c) !== account!.id), ...next]
            : next;
        const added = next.find(([c]) => !classes.some(([x]) => x === c));
        const removed = classes.find(([c]) => !next.some(([x]) => x === c));
        const renamed = next.find(([c, n]) => classes.some(([x, m]) => x === c && m !== n));
        log(
          account,
          added ? "Tạo lớp học" : removed ? "Xóa lớp học" : "Sửa lớp học",
          "class",
          added?.[0] || removed?.[0] || renamed?.[0] || next[0]?.[0] || "—",
        );
        setClasses(merged);
      },
      can,
      account,
      rate: system.simulation.rate,
      resourceBudget: system.settings.maxCpu || 32,
      maxDuration: system.settings.maxDuration || 3600,
      maxFileMb: system.settings.file || 10,
      scenarios: system.scenarios || [],
      aiTemplates: system.templates || [],
      aiConfig: system.ai,
      components: system.catalog,
      types: system.catalog.filter((c) => c.enabled && !c.archived).map((c) => c.name),
      aiEnabled:
        system.ai.enabled &&
        system.ai.suggestions &&
        system.providers.some((p) => p.id === system.primary && p.enabled && p.configured),
      trackAI: () => {
        const p = system.providers.find((x) => x.id === system.primary);
        if (!p) return;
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
    role === 0 ? data.projects?.find((p) => p.id === data.activeProject)?.name : undefined;
  useEffect(() => {
    if (projectName) {
      rename(projectName);
      V(true);
    }
  }, [activeId, data?.activeProject, projectName]);
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (current && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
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
                ? "Tài khoản " + roles[role] + " không có quyền truy cập trang này."
                : "Bạn cần đăng nhập bằng tài khoản có quyền truy cập."}
            </p>
            <button className="primary" onClick={() => go(account ? "home" : "login")}>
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
          resetPassword,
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
  const brandLogo = system.settings.logo || system.settings.platform || "ArchiTrial";
  const onUserSync = (
    updated: Account[],
    oldAccounts: Account[],
    transferMap?: Record<string, string>,
  ) => {
    const nameChanges = new Map<string, string>();
    updated.forEach((u) => {
      const old = oldAccounts.find((x) => x.id === u.id);
      if (old && old.name !== u.name) nameChanges.set(old.name, u.name);
    });
    if (!nameChanges.size && !transferMap) return;
    setRecords((prev) => {
      const base = prev[demos[0].id];
      if (!base) return prev;
      let nextBase: any = { ...base };
      if (base.classMeta) {
        const cm = { ...base.classMeta };
        Object.keys(cm).forEach((code) => {
          const cur = cm[code] || {};
          const ownerId = cur.ownerId || demos[1].id;
          if (transferMap?.[ownerId]) {
            const target = accounts.find((a) => a.id === transferMap[ownerId]);
            cm[code] = {
              ...cur,
              ownerId: transferMap[ownerId],
              ownerName: target?.name || cur.ownerName,
            };
          } else {
            const hit = updated.find((u) => u.id === ownerId);
            if (hit && cur.ownerName !== hit.name) cm[code] = { ...cur, ownerName: hit.name };
          }
        });
        nextBase.classMeta = cm;
      }
      if (transferMap && base.meta) {
        const mm = { ...base.meta };
        Object.keys(mm).forEach((t) => {
          const oid = mm[t]?.ownerId || demos[1].id;
          if (transferMap[oid]) mm[t] = { ...mm[t], ownerId: transferMap[oid] };
        });
        nextBase.meta = mm;
      }
      if (nameChanges.size) {
        const renameVal = (s: string) => nameChanges.get(s) || s;
        if (base.members) nextBase.members = base.members.map(renameVal);
        if (base.enrollments)
          nextBase.enrollments = base.enrollments.map((e) => ({ ...e, name: renameVal(e.name) }));
        if (base.groupMeta) {
          const gm = { ...base.groupMeta };
          Object.keys(gm).forEach((gid) => {
            const g = gm[gid];
            gm[gid] = {
              ...g,
              ...(g.members ? { members: g.members.map(renameVal) } : {}),
              ...(g.leader ? { leader: renameVal(g.leader) } : {}),
            };
          });
          nextBase.groupMeta = gm;
        }
      }
      return { ...prev, [demos[0].id]: nextBase };
    });
  };
  if (account && role !== 2 && system.settings.maintenance) {
    return (
      <main className="min-h-screen grid place-items-center p-5">
        <div className="box max-w-md stack">
          <Logo label={brandLogo} />
          <ShieldAlert className="amber" />
          <h1>Hệ thống đang bảo trì</h1>
          <p>{system.settings.message || "Hệ thống tạm dừng để bảo trì."}</p>
          {system.settings.schedule && (
            <small className="muted">
              Lịch dự kiến: {new Date(system.settings.schedule).toLocaleString("vi-VN")}
            </small>
          )}
          <div className="row">
            <button className="primary" onClick={logout}>
              Đăng xuất
            </button>
          </div>
        </div>
      </main>
    );
  }
  return (
    <>
      <header className="top row">
        <button className="flat" style={{ color: "var(--text)" }} onClick={() => go("landing")}>
          <Logo label={brandLogo} />
        </button>
        <span className="sep" />
        <button
          className="flat"
          onClick={() =>
            personal || role === 2 ? go("home") : editor ? go("group") : M("Chọn lớp học")
          }
        >
          {personal
            ? "Tài khoản"
            : editor
              ? "Thiết kế kiến trúc"
              : role === 2
                ? "Hệ thống"
                : cls[0] || "Lớp học"}
        </button>
        <ChevronRight size={15} className="muted crumb" />
        <strong className="truncate text-sm">{editor ? title : current}</strong>
        {editor && (
          <>
            <Badge tone="brand">v{version}</Badge>
            <span className="saved row muted text-xs">
              {saved ? <CloudCheck className="green" /> : <CloudOff className="amber" />}
              {saved ? "Đã lưu" : "Chưa lưu"}
            </span>
          </>
        )}
        <div className="grow" />
        {!editor && (
          <span className="crumb">
            <Badge tone={`ad-roleBadge-${role}`}>{roles[role]}</Badge>
          </span>
        )}
        <button className="topsearch" onClick={() => M("Tìm kiếm")}>
          <Search />
          Tìm kiếm…<kbd>{/Mac/.test(navigator.platform) ? "⌘" : "Ctrl"} K</kbd>
        </button>
        <IconBtn
          icon={Bell}
          label="Thông báo"
          className={inbox.some((n) => !noteState.read.includes(n.id)) ? "icon bell" : "icon"}
          data-count={Math.min(99, inbox.filter((n) => !noteState.read.includes(n.id)).length)}
          onClick={() => M("Thông báo")}
        />
        <IconBtn
          icon={dark ? Sun : Moon}
          label={dark ? "Giao diện sáng" : "Giao diện tối"}
          onClick={theme}
        />
        <span className="sep" />
        <AccountMenu account={account!} go={go} logout={logout} />
      </header>
      <div className="shell">
        <nav aria-label="Điều hướng chính" className={"rail " + (editor ? "slim" : "")}>
          {links
            .filter(
              ([id]) =>
                !(role === 0 && (id === "compare" || id === "submit")) &&
                !(role === 1 && id === "create"),
            )
            .map(([id, label, I], i) => (
              <div key={id} className="contents">
                {id === "editor" && <hr />}
                {action(
                  I,
                  label,
                  () => {
                    if (id === "grade") setGradeOpened(false);
                    if (id === "task") setTaskDetail("");
                    go(id);
                  },
                  id === page,
                )}
              </div>
            ))}
          <div className="grow" />
          {action(CircleHelp, "Trợ giúp và tài liệu", () => M("Trợ giúp và tài liệu"))}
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
          {role !== 2 &&
            system.settings.schedule &&
            new Date(system.settings.schedule) > new Date() && (
              <div className="notice amber mx-6 mt-4" role="status">
                Thông báo bảo trì sắp tới (
                {new Date(system.settings.schedule).toLocaleString("vi-VN")}):{" "}
                {system.settings.message || "Hệ thống sẽ tạm ngừng trong thời gian bảo trì."}
              </div>
            )}
          {role === 0 && (
            <div className="h-full" hidden={!editor}>
              <Editor
                key={data.editorKey || 0}
                {...{
                  go,
                  notify,
                  save,
                  saved,
                  draftKey: account!.id + ":" + (data.activeProject || "") + ":" + version,
                  title,
                  rename,
                  version,
                  initialGraph: data["v" + version],
                  scenario: brief.rate || data.scenario || system.simulation.rate,
                  components: system.catalog,
                  onRun: (graph, detailed) => {
                    const rate = Number(
                      detailed?.rate || brief.rate || data.scenario || system.simulation.rate,
                    );
                    const design =
                      !saved || title + " v" + version !== data.versions.at(-1)
                        ? title + " v" + (version + 1)
                        : data.versions.at(-1);
                    const fallback = simulate(graph, rate);
                    const worstNode = detailed?.nodeStats?.[0];
                    const errMsg =
                      graph.nodes.length && graph.edges.length
                        ? ""
                        : "Thiết kế chưa có thành phần được kết nối.";
                    log(
                      account,
                      "Chạy mô phỏng",
                      "simulation",
                      design,
                      `${rate} req/s${errMsg ? " · Lỗi" : ""}`,
                      errMsg ? "Thất bại" : "Thành công",
                    );
                    setSystem((prev) => ({
                      ...prev,
                      runs: prev.runs.map((r, i) =>
                        i === prev.runs.length - 1
                          ? { ...r, count: r.count + 1, failed: r.failed + (errMsg ? 1 : 0) }
                          : r,
                      ),
                    }));
                    update({
                      simRuns: [
                        {
                          ...(detailed || {}),
                          id: detailed?.id || "RUN-" + Date.now().toString(36).toUpperCase(),
                          at: detailed?.at || now(),
                          design,
                          projectId: data.activeProject,
                          task: data.task,
                          rate,
                          duration: Number(
                            detailed?.duration ||
                              Math.min(
                                120,
                                Number(brief.duration || system.simulation.duration || 60),
                              ),
                          ),
                          warmup: Number(brief.warmup || system.simulation.warm || 30),
                          modelVersion: "des-web-1.0",
                          avg: detailed?.avg ?? fallback.avg,
                          p95: detailed?.p95 ?? fallback.p95,
                          p99: detailed ? Math.round(detailed.p95 * 1.18) : fallback.p99,
                          tput: detailed?.tput ?? fallback.tput,
                          completion: detailed?.completion ?? fallback.completion,
                          queue: worstNode?.maxQueue ?? fallback.queue,
                          cpu: worstNode?.util ?? fallback.cpu,
                          ram: fallback.ram,
                          bottleneck: worstNode?.name || fallback.bottleneck,
                          error: errMsg,
                        },
                        ...(data.simRuns || []),
                      ],
                    });
                  },
                  resourceBudget: system.settings.maxCpu || 32,
                  targetP95:
                    Number(String(brief.targets || "").match(/p95[^0-9]*(\d+)/i)?.[1]) || 320,
                  targetComp:
                    Number(
                      String(brief.targets || "")
                        .match(/hoàn tất[^0-9]*(\d+(?:[.,]\d+)?)/i)?.[1]
                        ?.replace(",", "."),
                    ) || 99,
                  rateFixed: brief.ratePolicy === "Cố định",
                  onReportIssue: (reason, sim) => {
                    const incId = uid("INC");
                    const time = now();
                    const entry = {
                      id: incId,
                      title: `[Mô phỏng] ${reason}`,
                      description: `Báo cáo từ sinh viên ${account!.name} · Lượt chạy ${sim?.id || "—"} · Thiết kế ${title} v${version} (${sim?.rate || "—"} req/s, p95 ${sim?.p95 ?? "—"} ms).`,
                      severity: "Trung bình",
                      status: "Mới mở",
                      reporter: account!.name,
                      assignee: "Chưa phân công",
                      created: time,
                      updated: time,
                      resolution: "",
                      timeline: [{ actor: account!.name, time, action: "Tạo sự cố", note: reason }],
                      evidence: sim?.id || "",
                      archived: false,
                    };
                    setSystem((prev) => ({
                      ...prev,
                      reports: [entry, ...prev.reports],
                      logs: [
                        audit(account, "Báo cáo sự cố mô phỏng", "reports", incId, reason),
                        ...prev.logs,
                      ],
                    }));
                    notify(`Đã gửi báo cáo sự cố ${incId} cho Quản trị viên`);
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
                              (n) =>
                                String(system.catalog[n.k]?.name || n.name).toLowerCase() === x,
                            ) ===
                            (key === "restricted"),
                        )
                        .map(
                          (x) =>
                            (key === "required" ? "Thiếu thành phần: " : "Thành phần bị cấm: ") + x,
                        ),
                    ),
                  config: {
                    ...system.simulation,
                    ...(brief.duration ? { duration: brief.duration, warm: brief.warmup } : {}),
                  },
                  can,
                  cls: data.projects?.find((p) => p.id === data.activeProject)?.classCode || cls[0],
                  groupLabel: data.myGroup
                    ? data.groupMeta?.[data.myGroup]?.name || data.myGroup
                    : "Cá nhân",
                  projects: data.projects || [
                    {
                      id: "PRJ-1",
                      name: (data.versions?.at(-1) || "Three-Tier Architecture").replace(
                        / v\d+$/,
                        "",
                      ),
                      task: data.task,
                      classCode: cls[0],
                      status: "Đang làm",
                      created: data.versionMeta?.[0]?.at || "",
                      updated: "",
                      report: "",
                    },
                  ],
                  activeProject: data.activeProject || (data.projects?.[0]?.id ?? "PRJ-1"),
                  versions: data.versions || [],
                  simRuns: data.simRuns || [],
                  allSnapshots: data.allSnapshots || data.snapshots || [],
                  onOpenProject: (p, current) => {
                    const existing = data.projects || [
                      {
                        id: "PRJ-1",
                        name: (data.versions?.at(-1) || "Three-Tier Architecture").replace(
                          / v\d+$/,
                          "",
                        ),
                        task: data.task,
                        classCode: cls[0],
                        status: "Đang làm",
                        created: data.versionMeta?.[0]?.at || "",
                        updated: "",
                        report: "",
                      },
                    ];
                    const activeId = data.activeProject || existing[0].id;
                    if (p.id === activeId) return;
                    const curVersions = current?.dirty
                      ? [...data.versions, title + " v" + (version + 1)]
                      : data.versions;
                    const curMeta = current?.dirty
                      ? {
                          ...data.versionMeta,
                          [version]: { author: account?.name, at: now(), sheets: current.sheets },
                        }
                      : data.versionMeta || {};
                    const snap = {
                      versions: curVersions,
                      versionMeta: curMeta,
                      ...Object.fromEntries(
                        (data.versions || []).map((_, i) => ["v" + (i + 1), data["v" + (i + 1)]]),
                      ),
                      ...(current?.dirty ? { ["v" + (version + 1)]: current.graph } : {}),
                    };
                    const next = p.design || {
                      versions: [p.name + " v1"],
                      versionMeta: {},
                      v1: data["v" + version],
                    };
                    const change: any = {
                      task: p.task || data.task,
                      versions: next.versions,
                      versionMeta: next.versionMeta || {},
                      activeProject: p.id,
                      editorKey: Date.now(),
                      projects: existing.map((x) =>
                        x.id === activeId
                          ? {
                              ...x,
                              design: snap,
                              ...(current?.sheets ? { sheets: current.sheets } : {}),
                              updated: now(),
                            }
                          : x.id === p.id
                            ? { ...x, design: undefined }
                            : x,
                      ),
                    };
                    for (let i = 1; i <= Math.max(curVersions.length, next.versions.length); i++)
                      change["v" + i] = next["v" + i];
                    update(change);
                    V(true);
                  },
                  onSaveReport: (projectId, reportText) => {
                    const existing = data.projects || [
                      {
                        id: "PRJ-1",
                        name: (data.versions?.at(-1) || "Three-Tier Architecture").replace(
                          / v\d+$/,
                          "",
                        ),
                        task: data.task,
                        classCode: cls[0],
                        status: "Đang làm",
                        created: data.versionMeta?.[0]?.at || "",
                        updated: "",
                        report: "",
                      },
                    ];
                    update({
                      projects: existing.map((x) =>
                        x.id === projectId ? { ...x, report: reportText, updated: now() } : x,
                      ),
                    });
                    notify("Đã lưu báo cáo của nhóm");
                  },
                  onSaveSheets: (projectId, nextSheets) => {
                    const existing = data.projects || [
                      {
                        id: "PRJ-1",
                        name: (data.versions?.at(-1) || "Three-Tier Architecture").replace(
                          / v\d+$/,
                          "",
                        ),
                        task: data.task,
                        classCode: cls[0],
                        status: "Đang làm",
                        created: data.versionMeta?.[0]?.at || "",
                        updated: "",
                        report: "",
                      },
                    ];
                    update({
                      projects: existing.map((x) =>
                        x.id === projectId ? { ...x, sheets: nextSheets, updated: now() } : x,
                      ),
                    });
                  },
                  renderSubmit: (close) => (
                    <CohortReview
                      {...props}
                      page="submit"
                      go={(dest, run) => {
                        close();
                        go(dest, run);
                      }}
                    />
                  ),
                  renderCompare: (close) => (
                    <>
                      <SimRuns
                        list={data.simRuns}
                        compare={true}
                        save={(simRuns) => update({ simRuns })}
                      />
                      <h2>Dữ liệu mẫu</h2>
                      <Analytics
                        key={data.run || 0}
                        compare={true}
                        go={(dest, run) => {
                          close();
                          go(dest, run);
                        }}
                        initial={data.run || 0}
                        role={role}
                      />
                    </>
                  ),
                }}
              />
            </div>
          )}
          {role === 1 && gradingPage && unit && page === "assistant" && (
            <div className="row flex-wrap px-6 pt-4">
              <label>
                Bài nộp của
                <select
                  value={unit.id}
                  onChange={(e) => {
                    setViewing(e.target.value);
                    setGradeTask("");
                  }}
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
                <select value={data.task} onChange={(e) => setGradeTask(e.target.value)}>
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
              <select value={data.task} onChange={(e) => update({ task: e.target.value })}>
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
                .filter((l) => l.actorId === account!.id && l.action === "Đăng nhập")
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
              emailTaken={(email) => accounts.some((a) => a.id !== activeId && a.email === email)}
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
                  onUserSync,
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
                  (["submit", "grade", "assistant"].includes(page) ? holder + data.task : "")
                }
                {...props}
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
                placeholder={role === 2 ? "Tìm trang quản trị…" : "Tìm trang, lớp học, bài tập…"}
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
                  .filter((x) => x[1].toLowerCase().includes(query.toLowerCase()))
                  .map(([id, t]) => (
                    <button
                      className="flat justify-start"
                      key={t}
                      onClick={() => {
                        if (id === "class" && t.includes("·"))
                          update({
                            class: classes.findIndex((c) => t.includes(c[0])),
                          });
                        if (id === "grade") setGradeOpened(false);
                        if (id === "task") setTaskDetail(t === data.task ? t : "");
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
                onFocusPeerReview={(meta) => {
                  const targetClass =
                    data.groupMeta?.[meta.groupId]?.classCode ||
                    seed[meta.groupId]?.classCode ||
                    "SE1845";
                  const idx = classes.findIndex((c) => c[0] === targetClass);
                  if (idx >= 0) update({ class: idx });
                  setPeerFocus({ groupId: meta.groupId, target: meta.target, nonce: Date.now() });
                  go("group");
                }}
                onAnswerInvite={
                  role === 0
                    ? (req, status) => {
                        const nextReqs = (data.groupRequests || []).map((x) =>
                          x.id === req.id ? { ...x, status } : x,
                        );
                        if (status === "Đã chấp nhận") {
                          const g = {
                            members: [],
                            leader: "",
                            max: 5,
                            status: "Đang mở",
                            ...seed[req.group],
                            ...data.groupMeta?.[req.group],
                          };
                          if (g.status !== "Đang mở" || g.members.length >= g.max) {
                            notify("Nhóm đã đầy hoặc không nhận thành viên");
                            return;
                          }
                          const reqClass = g.classCode || "SE1845";
                          const alreadyInReqClass = Object.keys(groupsNow).some((id) => {
                            const og = groupsNow[id];
                            return (
                              (og.classCode || "SE1845") === reqClass &&
                              og.status !== "Đã giải thể" &&
                              og.members?.includes(account!.name)
                            );
                          });
                          if (alreadyInReqClass) {
                            notify(`Bạn đã thuộc một nhóm trong lớp ${reqClass}`);
                            return;
                          }
                          update({
                            groupMeta: {
                              ...data.groupMeta,
                              [req.group]: { ...g, members: [...g.members, "@me"] },
                            },
                            groupRequests: nextReqs,
                          });
                        } else {
                          update({ groupRequests: nextReqs });
                        }
                        notify("Đã cập nhật lời mời: " + status);
                      }
                    : undefined
                }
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
                Đăng xuất để thử tài khoản khác. Dữ liệu minh họa được lưu trên trình duyệt này.
              </p>
              <button onClick={() => go("landing")}>Giới thiệu ArchiTrial</button>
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
