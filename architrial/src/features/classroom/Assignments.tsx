import { useState } from "react";
import { Plus, Sparkles, ArrowLeft, Play } from "lucide-react";
import { Modal, Table, Tabs } from "@/components/ui";
import { Grid, Fields, Confirm, Detail, Flag, date } from "@/components/DataGrid";
import "@/features/admin/admin.css";
import { rubricFor, rubricList, RubricEditorModal } from "@/features/instructor/Rubrics";

import { names } from "@/lib/model";
const DRAFT = "Nháp",
  REVIEW = "Chờ duyệt",
  LIVE = "Đã công bố",
  CLOSED = "Đã đóng",
  ARCHIVED = "Lưu trữ";
const DEF = "Rubric mặc định";
const ALL = "Tất cả lớp";
const INSTRUCTOR = "ThS. Trần Đức Huy";
const toLocalInput = (dObj: Date) =>
  new Date(dObj.getTime() - dObj.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
const computeRange = (days: number) => {
  const startObj = new Date();
  const dueObj = new Date(startObj.getTime() + Math.max(1, Math.round(days)) * 86400000);
  return { start: toLocalInput(startObj), due: toLocalInput(dueObj) };
};
const formatDue = (r: any) =>
  r.due
    ? date(r.due)
    : r.dueMode === "days"
      ? `Chưa bắt đầu (${r.durationDays || 7} ngày)`
      : "Chưa đặt";
export const ASSIGNMENT_DEFAULTS = {
  classCode: ALL,
  desc: "",
  instructions: "",
  objectives: "",
  topologyPolicy: "Tự do (FREE)",
  dueMode: "manual",
  durationDays: 7,
  start: "",
  attempts: "3",
  late: "Cho phép",
  resubmit: true,
  grace: 0,
  allowed: "",
  required: "",
  restricted: "",
  links: "",
  minimum: "",
  distribution: "Poisson",
  rate: 100,
  ratePolicy: "Cho phép chỉnh",
  duration: 600,
  warmup: 60,
  service: 20,
  resources: "",
  queue: "",
  targets: "P95 ≤ 300 ms, hoàn tất ≥ 95%",
  qualification: "Đúng hạn, cùng kịch bản và đạt đủ chỉ tiêu hiệu năng",
  diagram: true,
  result: true,
  explanation: true,
  proposal: true,
  pass: 50,
  publishAt: "",
  groups: [],
  files: [],
  reviewedBy: "",
  reviewedAt: "",
  sourceAssignmentId: "",
};
const BLANK = ASSIGNMENT_DEFAULTS;
const text = (key, label, kind = "area") => [key, label, kind, 0, 0, true];
const basicSchema = [
  ["", "Thông tin cơ bản"],
  ["title", "Tên bài tập"],
  ["desc", "Mô tả", "area"],
  text("instructions", "Hướng dẫn"),
  text("objectives", "Mục tiêu học tập"),
];
const deadlineExtraSchema = [
  ["attempts", "Số lần nộp tối đa", ["1", "2", "3", "5", "10"]],
  ["late", "Nộp muộn", ["Cho phép", "Không cho phép"]],
  ["resubmit", "Cho nộp lại", "check"],
  ["grace", "Gia hạn thêm (giờ)", "number", 0, 168],
];
const restSchema = [
  ["", "Yêu cầu kiến trúc"],
  ["topologyPolicy", "Chính sách kiến trúc", ["Tự do (FREE)", "Có hướng dẫn (GUIDED)"]],
  text("allowed", "Kiểu kiến trúc được phép"),
  text("required", "Thành phần bắt buộc"),
  text("restricted", "Thành phần bị cấm"),
  text("links", "Kết nối bắt buộc"),
  text("minimum", "Yêu cầu tối thiểu"),
  ["", "Cấu hình mô phỏng"],
  ["distribution", "Phân phối đến", ["Poisson", "Đều", "Cố định"]],
  ["rate", "Tốc độ đến (req/s)", "number", 1],
  ["ratePolicy", "Chính sách lưu lượng", ["Cho phép chỉnh", "Cố định"]],
  ["duration", "Thời lượng (giây)", "number", 1],
  ["warmup", "Khởi động (giây)", "number", 0],
  ["service", "Thời gian phục vụ (ms)", "number", 1],
  text("resources", "Giới hạn tài nguyên"),
  text("queue", "Tham số hàng đợi"),
  text("targets", "Mục tiêu hiệu năng"),
  text("qualification", "Điều kiện xếp hạng (hiển thị cho SV)"),
  ["", "Yêu cầu bài nộp"],
  ["diagram", "Sơ đồ kiến trúc", "check"],
  ["result", "Kết quả mô phỏng", "check"],
  ["explanation", "Giải thích", "check"],
  ["proposal", "Đề xuất cải tiến", "check"],
  ["", "Chấm điểm và công bố"],
  ["pass", "Điểm đạt", "number", 0, 100],
  text("publishAt", "Ngày công bố", "datetime-local"),
  ["status", "Trạng thái", [DRAFT, REVIEW, LIVE, CLOSED, ARCHIVED]],
];
const schema = [
  ...basicSchema,
  ["", "Thời hạn"],
  text("start", "Bắt đầu", "datetime-local"),
  ["due", "Hạn nộp", "datetime-local"],
  ...deadlineExtraSchema,
  ...restSchema,
];

function AssignmentForm({
  title,
  initial,
  classes,
  scenarios = [],
  validate,
  close,
  save,
  children,
  confirm = "",
  label = "Lưu thay đổi",
}: any) {
  const [v, set] = useState(initial);
  const [error, fail] = useState("");
  const [ask, setAsk] = useState(false);
  const activeScenarios = scenarios.filter((s) => !s.archived);
  const topSchema = [
    ...basicSchema.slice(0, 2),
    ["classCode", "Lớp nhận bài", [ALL, ...classes.map((c) => c[0])]],
    ...basicSchema.slice(2),
  ];
  const requiredList = [...topSchema, ...deadlineExtraSchema, ...restSchema];
  function submit(e) {
    e.preventDefault();
    const missing = requiredList.find(
      ([key, , kind, , , opt]: any) =>
        key && !opt && kind !== "check" && !String(v[key] ?? "").trim(),
    );
    if (missing) return fail("Vui lòng điền đầy đủ thông tin.");
    const issue = validate(v);
    if (issue) return fail(issue);
    if (confirm) return setAsk(true);
    save(v);
  }
  const mode = v.dueMode || "manual";
  const days = Math.max(1, Math.round(+v.durationDays || 7));
  return (
    <Modal title={title} close={close}>
      <form className="grid gap-4" onSubmit={submit}>
        <Fields schema={topSchema} data={v} set={set} />
        <div className="ad-fields">
          <h3>Thời hạn</h3>
          <label className="ad-wide">
            Cách đặt thời hạn
            <select
              value={mode}
              onChange={(e) => {
                const next = e.target.value;
                set({
                  ...v,
                  dueMode: next,
                  ...(next === "days" ? { durationDays: v.durationDays || 7 } : {}),
                });
              }}
            >
              <option value="days">Theo số ngày (bấm “Bắt đầu” bên ngoài để đếm từ hôm nay)</option>
              <option value="manual">Tự chọn ngày bắt đầu và hạn nộp</option>
            </select>
          </label>
          {mode === "days" ? (
            <>
              <label>
                Số ngày làm bài *
                <input
                  type="number"
                  min={1}
                  max={365}
                  required
                  value={v.durationDays ?? ""}
                  onChange={(e) =>
                    set({ ...v, durationDays: e.target.value === "" ? "" : Number(e.target.value) })
                  }
                />
              </label>
              <p className="muted ad-wide" style={{ margin: 0, fontSize: 13 }}>
                {v.start && v.due
                  ? `Đang áp dụng: ${date(v.start)} → ${date(v.due)}. Nhấn “Bắt đầu lại” bên ngoài để tính lại từ hôm nay.`
                  : `Sau khi lưu, nhấn nút “Bắt đầu” ở gần trạng thái bài tập để tự động lấy hôm nay + ${days} ngày.`}
              </p>
            </>
          ) : (
            <>
              <label>
                Bắt đầu
                <input
                  type="datetime-local"
                  value={v.start || ""}
                  onChange={(e) => set({ ...v, start: e.target.value })}
                />
              </label>
              <label>
                Hạn nộp *
                <input
                  type="datetime-local"
                  required
                  value={v.due || ""}
                  onChange={(e) => set({ ...v, due: e.target.value })}
                />
              </label>
            </>
          )}
        </div>
        {activeScenarios.length > 0 && (
          <div className="ad-fields">
            <h3>Kịch bản mẫu từ quản trị viên</h3>
            <label className="ad-wide">
              Áp dụng kịch bản có sẵn (tự điền lưu lượng, thời lượng, khởi động, xử lý, hàng đợi)
              <select
                value=""
                onChange={(e) => {
                  const sc = activeScenarios.find((s) => s.id === e.target.value);
                  if (!sc) return;
                  set({
                    ...v,
                    rate: sc.rate,
                    duration: sc.duration,
                    warmup: sc.warm,
                    service: sc.time,
                    queue: `Sức chứa ${sc.queue} yêu cầu (${sc.name})`,
                  });
                }}
              >
                <option value="">Chọn kịch bản mẫu…</option>
                {activeScenarios.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.rate} req/s · {s.duration}s)
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
        <Fields schema={[...deadlineExtraSchema, ...restSchema]} data={v} set={set} />
        {children?.(v, set)}
        {error && (
          <p role="alert" className="red">
            {error}
          </p>
        )}
        <div className="row justify-end">
          <button type="button" onClick={close}>
            Hủy
          </button>
          <button className="primary">{label}</button>
        </div>
      </form>
      {ask && (
        <Confirm title={title} close={() => setAsk(false)} ok={() => save(v)}>
          {confirm}
        </Confirm>
      )}
    </Modal>
  );
}

export default function Assignments({
  d,
  role,
  update,
  go,
  can,
  creating = false,
  cls = null,
  classes = [],
  onStart,
  detailTitle = "",
  onOpenDetail,
  onRenameTask,
  onViewSubmissions,
  components,
  resourceBudget = 32,
  maxDuration = 3600,
  maxFileMb = 10,
  scenarios = [],
  aiEnabled,
  aiConfig,
  aiTemplates = [],
  trackAI,
  account,
  notify,
}: any) {
  const newBlank = () => ({
    ...BLANK,
    dueMode: "days",
    durationDays: 7,
    title: "",
    start: "",
    due: "",
    status: DRAFT,
    rubric: DEF,
  });
  const [mode, setMode] = useState(creating ? "create" : ""),
    [item, setItem] = useState<any>(creating ? newBlank() : null),
    [editingRubric, setEditingRubric] = useState<any>(null);
  const meta = d.meta || {};
  const allowedCodes = cls
    ? [ALL, cls[0]]
    : classes.length
      ? [ALL, ...classes.map((c) => c[0])]
      : [];
  const rows = d.assignments
    .map((title) => {
      const m = { ...BLANK, due: "2026-06-24T23:59", status: LIVE, ...meta[title] };
      const count = (d.allSnapshots || d.snapshots).filter((s) => s.task === title).length;
      return {
        ...m,
        title,
        count,
        mine: count ? "Đã nộp" : m.due && new Date(m.due) < new Date() ? "Quá hạn" : "Chưa nộp",
      };
    })
    .filter((r) => role === 1 || allowedCodes.includes(r.classCode))
    .filter(
      (r) =>
        role === 1 ||
        (r.status === LIVE && (!r.publishAt || new Date(r.publishAt) <= new Date())) ||
        r.status === CLOSED,
    );
  const close = () => {
    setMode("");
    if (creating) go("task");
  };
  const show = (next, row) => {
    setItem(row);
    setMode(next);
  };

  const rubrics = d.rubrics || [];
  const allRubrics = rubricList(d);
  const rubricName = (title) =>
    rubrics.find((r) => r.task === title && r.id !== "default")?.name || DEF;
  const openRubric = (name: string, taskTitle = "") => {
    const found =
      allRubrics.find((r) => r.name === name) ||
      (taskTitle ? rubricFor(d, taskTitle) : allRubrics[0]);
    setEditingRubric(structuredClone(found));
  };
  const openNewTaskRubric = (taskTitle: string) => {
    const base = rubricFor(d, taskTitle);
    setEditingRubric({
      ...structuredClone(base),
      id: "",
      name: `Rubric · ${taskTitle}`,
      task: taskTitle,
    });
  };
  const details = (x) => [
    ["Lớp", x.classCode],
    ...(x.sourceAssignmentId ? [["Sao chép từ", x.sourceAssignmentId]] : []),
    ...(x.reviewedBy ? [["Người duyệt", `${x.reviewedBy} · ${date(x.reviewedAt)}`]] : []),
    ...schema
      .filter(([k]) => k && k !== "title" && k !== "status")
      .map(([k, label, kind]: any) => [
        label,
        kind === "check" ? !!x[k] : kind === "datetime-local" ? date(x[k]) : x[k],
      ]),
    ["Rubric", rubricName(x.title)],
    ["Nhóm nhận bài", x.groups.join(", ") || "Tất cả"],
    ["Tệp đính kèm", x.files.join(", ")],
    ["Trạng thái", x[role === 1 ? "status" : "mine"]],
    ["Lượt nộp", role === 1 ? x.count : x.count + "/" + x.attempts],
  ];
  function save({ title, count, mine, rubric, ...rest }, old?, deepCopyRubricFrom?: string) {
    const name = title.trim();
    const nextMeta = { ...meta };
    const prevOwner = old ? meta[old]?.ownerId : undefined;
    if (old) delete nextMeta[old];
    const validGroups =
      rest.classCode === ALL
        ? rest.groups || []
        : (rest.groups || []).filter(
            (g) => (d.groupMeta?.[g]?.classCode || "SE1845") === rest.classCode,
          );
    nextMeta[name] = {
      ...rest,
      groups: validGroups,
      ownerId: prevOwner || account?.id || "instructor",
    };
    let linked = rubrics.map((r) => {
      if (rubric !== undefined && r.id !== "default" && r.name === rubric)
        return { ...r, task: name };
      if (old && r.task === old) return { ...r, task: rubric === undefined ? name : "Chưa gắn" };
      return r;
    });
    if (deepCopyRubricFrom) {
      const src = rubrics.find((r) => r.task === deepCopyRubricFrom && r.id !== "default");
      if (src) {
        linked = [
          ...linked,
          {
            ...structuredClone(src),
            id: "RB" + Date.now(),
            name: src.name + " (" + name + ")",
            task: name,
          },
        ];
      }
    }
    let nextRanking = d.ranking;
    if (old && old !== name && d.ranking?.snapshots) {
      const snaps: Record<string, any> = {};
      Object.entries<any>(d.ranking.snapshots).forEach(([k, s]) => {
        const nk = s?.task === old ? `${s.code || "ALL"}|${name}|${s.type}` : k;
        snaps[nk] = s?.task === old ? { ...s, task: name } : s;
      });
      nextRanking = {
        ...d.ranking,
        ...(d.ranking.task === old ? { task: name } : {}),
        snapshots: snaps,
      };
    }
    update({
      meta: nextMeta,
      ...(old && old !== name && d.ranking?.snapshots ? { ranking: nextRanking } : {}),
      ...(d.rubrics || deepCopyRubricFrom ? { rubrics: linked } : {}),
      assignments: old
        ? d.assignments.map((t) => (t === old ? name : t))
        : [...d.assignments, name],
      ...(!old || d.task === old ? { task: name } : {}),
    });
    if (old && old !== name) onRenameTask?.(old, name);
    if (onOpenDetail && detailTitle && (old === detailTitle || mode === "copy")) onOpenDetail(name);
    close();
  }
  const extra = (v, set) => (
    <div className="stack">
      {aiEnabled && mode !== "copy" && (
        <div className="box" style={{ background: "var(--tint)" }}>
          <div className="row justify-between flex-wrap">
            <strong className="row brand">
              <Sparkles size={15} /> Gợi ý AI cho bài tập (Nháp)
            </strong>
            <button
              type="button"
              onClick={() => {
                trackAI?.();
                set({
                  ...v,
                  desc:
                    v.desc ||
                    "Thiết kế và mô phỏng hệ thống bán vé sự kiện giờ cao điểm với yêu cầu chịu tải lớn, tối ưu độ trễ và tránh nghẽn cổ chai tại tầng xử lý và cơ sở dữ liệu.",
                  objectives:
                    v.objectives ||
                    "So sánh tối thiểu 2 phương án kiến trúc (Monolith vs Scale/Cache), phân tích P95/tỷ lệ hoàn tất và giải thích đánh đổi tài nguyên.",
                  targets: v.targets || "P95 ≤ 300 ms, hoàn tất ≥ 95%",
                  qualification:
                    v.qualification ||
                    "Đúng hạn, cùng kịch bản, hoàn tất ≥ 95% và đã được giảng viên xác minh.",
                });
              }}
            >
              Tạo gợi ý nháp
            </button>
          </div>
          <small className="muted">
            Nội dung do AI đề xuất chỉ là bản nháp, giảng viên cần rà soát trước khi duyệt và công
            bố.{aiConfig?.safety ? ` Quy tắc an toàn: ${aiConfig.safety}` : ""}
          </small>
        </div>
      )}
      <label>
        Rubric
        <select value={v.rubric} onChange={(e) => set({ ...v, rubric: e.target.value })}>
          {[DEF, ...rubrics.filter((r) => r.id !== "default").map((r) => r.name)].map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      </label>
      {can("grade", 3) && (
        <div className="row flex-wrap">
          <button
            type="button"
            onClick={() => openRubric(v.rubric, mode === "edit" ? item?.title : "")}
          >
            Chỉnh sửa tiêu chí rubric
          </button>
          <button
            type="button"
            onClick={() => {
              close();
              go("rubrics");
            }}
          >
            Quản lý tất cả rubric
          </button>
        </div>
      )}
      <p>Nhóm nhận bài (không chọn nghĩa là tất cả)</p>
      <div className="row flex-wrap">
        {d.groups
          .filter(
            (g) => v.classCode === ALL || (d.groupMeta?.[g]?.classCode || "SE1845") === v.classCode,
          )
          .map((g) => (
            <label className="ad-toggle" key={g}>
              {g}
              <input
                type="checkbox"
                checked={v.groups.includes(g)}
                onChange={() =>
                  set({
                    ...v,
                    groups: v.groups.includes(g)
                      ? v.groups.filter((x) => x !== g)
                      : [...v.groups, g],
                  })
                }
              />
            </label>
          ))}
        {!d.groups.some(
          (g) => v.classCode === ALL || (d.groupMeta?.[g]?.classCode || "SE1845") === v.classCode,
        ) && <small className="muted">Lớp này chưa có nhóm nào.</small>}
      </div>
      <label>
        Tệp đính kèm (tối đa {maxFileMb} MB · bản demo chỉ lưu tên tệp)
        <input
          type="file"
          multiple
          onChange={(e) => {
            const files = Array.from(e.target.files || []);
            const ok = files.filter((f) => f.size <= maxFileMb * 1048576);
            if (ok.length < files.length)
              notify?.(`Một số tệp vượt quá giới hạn ${maxFileMb} MB đã bị bỏ qua.`);
            if (ok.length)
              set({ ...v, files: [...new Set([...v.files, ...ok.map((f) => f.name)])] });
            e.target.value = "";
          }}
        />
      </label>
      {v.files.map((n) => (
        <button
          type="button"
          key={n}
          onClick={() => set({ ...v, files: v.files.filter((x) => x !== n) })}
        >
          Gỡ {n}
        </button>
      ))}
    </div>
  );
  const startCountdown = (target: any) => {
    const days = Math.max(1, Math.round(+target.durationDays || 7));
    const { start, due } = computeRange(days);
    const { title, count, mine, rubric, ...rest } = target;
    save({ ...rest, title, dueMode: "days", durationDays: days, start, due }, title);
    notify?.(`Đã bắt đầu “${title}” (${days} ngày · hạn nộp ${date(due)})`);
  };
  const canStartTimer = (r: any) =>
    role === 1 && can("task", 3) && r.dueMode === "days" && ![CLOSED, ARCHIVED].includes(r.status);
  const startTimerBtn = (r: any) =>
    canStartTimer(r) ? (
      <button
        type="button"
        title={`Lấy hôm nay + ${r.durationDays || 7} ngày`}
        onClick={(e) => {
          e.stopPropagation();
          if (r.start) show("restart", r);
          else startCountdown(r);
        }}
      >
        <Play size={13} /> {r.start ? "Bắt đầu lại" : "Bắt đầu"}
      </button>
    ) : null;
  const catalogNames: string[] = components?.length
    ? components.filter((c) => !c.archived).map((c) => c.name)
    : names;
  const validate = (v) => {
    const name = v.title.trim();
    const unknown = (v.required + "," + v.restricted)
      .split(/[,;·\n]+/)
      .map((x) => x.trim())
      .filter((x) => x && !catalogNames.some((n) => n.toLowerCase() === x.toLowerCase()));
    if (unknown.length)
      return (
        "Không có thành phần: " + unknown.join(", ") + ". Tên hợp lệ: " + catalogNames.join(", ")
      );
    if ((v.dueMode || "manual") === "days") {
      if (!Number.isInteger(+v.durationDays) || +v.durationDays < 1 || +v.durationDays > 365)
        return "Số ngày làm bài phải là số nguyên từ 1 đến 365.";
    } else {
      if (!v.due) return "Vui lòng chọn hạn nộp.";
      if (v.start && v.due <= v.start) return "Hạn nộp phải sau thời điểm bắt đầu.";
      if (v.publishAt && v.publishAt > v.due) return "Ngày công bố phải trước hạn nộp.";
    }
    if (+v.duration > maxDuration)
      return `Thời lượng mô phỏng không được vượt giới hạn nền tảng (${maxDuration} giây).`;
    if (+v.warmup >= +v.duration) return "Thời gian khởi động phải ngắn hơn thời lượng mô phỏng.";
    if (v.status === LIVE && item?.status !== LIVE && !v.reviewedBy)
      return "Cần qua bước “Đánh dấu đã rà soát (Chờ duyệt)” trước khi công bố.";
    if (mode === "edit" && item.count && [DRAFT, REVIEW].includes(v.status))
      return "Bài đã có bài nộp nên không thể đưa về Nháp / Chờ duyệt.";
    if (
      mode !== "copy" &&
      rubrics.some(
        (r) =>
          r.name === v.rubric &&
          r.id !== "default" &&
          d.assignments.includes(r.task) &&
          (mode !== "edit" || r.task !== item.title),
      )
    )
      return "Rubric này đang gắn với bài khác, hãy nhân bản rubric.";
    if (d.assignments.some((t) => t === name && (mode !== "edit" || t !== item.title)))
      return "Tên bài tập đã tồn tại.";
    if (mode === "edit" && item.count && name !== item.title)
      return "Bài đã có bài nộp nên không thể đổi tên.";
    return "";
  };
  function remove() {
    const nextMeta = { ...meta };
    delete nextMeta[item.title];
    const left = d.assignments.filter((t) => t !== item.title);
    update({
      assignments: left,
      meta: nextMeta,
      ...(d.task === item.title ? { task: left[0] || "" } : {}),
    });
    if (onOpenDetail && detailTitle === item.title) onOpenDetail("");
    close();
  }
  const status = role === 1 ? "status" : "mine";
  const detailRow = detailTitle && onOpenDetail ? rows.find((r) => r.title === detailTitle) : null;
  const instructorOf = (r: any) => {
    if (r.classCode && r.classCode !== ALL && d.classMeta?.[r.classCode]?.ownerName)
      return d.classMeta[r.classCode].ownerName;
    if (r.ownerId) {
      const hit: any = Object.values(d.classMeta || {}).find(
        (cm: any) => cm?.ownerId === r.ownerId && cm?.ownerName,
      );
      if (hit) return hit.ownerName;
    }
    return INSTRUCTOR;
  };
  const startBlockedReason = (r: any) => {
    if (r.status === CLOSED || r.status === ARCHIVED) return "Bài tập đã đóng";
    if (r.dueMode === "days" && !r.start) return "Bài tập chưa bắt đầu";
    const isLate =
      r.due && new Date(r.due).getTime() + (Number(r.grace) || 0) * 3600000 < Date.now();
    if (isLate && r.late === "Không cho phép") return "Đã quá hạn nộp";
    return "";
  };
  const renderActions = (target: any) => (
    <div className="row flex-wrap">
      {role === 0 && onStart && (
        <button
          className="primary"
          disabled={!!startBlockedReason(target)}
          title={startBlockedReason(target) || undefined}
          onClick={() => {
            close();
            onStart(target.title, target.classCode);
          }}
        >
          Làm bài
        </button>
      )}
      {role === 1 && (
        <>
          <button
            onClick={() => {
              update({ task: target.title });
              close();
              if (onViewSubmissions) onViewSubmissions(target.title);
              else go("submit");
            }}
          >
            Xem bài nộp
          </button>
          {can("task", 3) && (
            <>
              <button
                className="primary"
                onClick={() => show("edit", { ...target, rubric: rubricName(target.title) })}
              >
                Chỉnh sửa
              </button>
              {target.status === LIVE && (
                <button
                  onClick={() =>
                    show("copy", {
                      ...target,
                      title: target.title + " (bản sao)",
                      status: DRAFT,
                      rubric: DEF,
                      ...(target.dueMode === "days" ? { start: "", due: "" } : {}),
                      reviewedBy: "",
                      reviewedAt: "",
                      groups: [],
                      sourceAssignmentId: target.title,
                    })
                  }
                >
                  Sao chép sang lớp khác
                </button>
              )}
              {target.status === DRAFT && (
                <button
                  onClick={() =>
                    save(
                      {
                        ...target,
                        status: REVIEW,
                        reviewedBy: account?.name || "Giảng viên",
                        reviewedAt: new Date().toISOString(),
                      },
                      target.title,
                    )
                  }
                >
                  Đánh dấu đã rà soát
                </button>
              )}
              {target.status === REVIEW && (
                <button
                  className="primary"
                  onClick={() => save({ ...target, status: LIVE }, target.title)}
                >
                  Công bố
                </button>
              )}
              {target.status === LIVE && !target.count && (
                <button
                  onClick={() =>
                    save({ ...target, status: DRAFT, reviewedBy: "", reviewedAt: "" }, target.title)
                  }
                >
                  Hủy công bố
                </button>
              )}
              {target.status === LIVE && (
                <button onClick={() => save({ ...target, status: CLOSED }, target.title)}>
                  Đóng bài
                </button>
              )}
              {target.status !== ARCHIVED && (
                <button onClick={() => save({ ...target, status: ARCHIVED }, target.title)}>
                  Lưu trữ
                </button>
              )}
              {target.status === DRAFT && !target.count && (
                <button
                  className="danger"
                  onClick={() => {
                    setItem(target);
                    setMode("delete");
                  }}
                >
                  Xóa
                </button>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
  const modals = (
    <>
      {["create", "edit", "copy"].includes(mode) && (
        <AssignmentForm
          title={
            mode === "edit"
              ? "Chỉnh sửa bài tập"
              : mode === "copy"
                ? "Sao chép bài tập sang lớp khác"
                : "Tạo bài tập"
          }
          label={
            mode === "edit" ? "Lưu thay đổi" : mode === "copy" ? "Sao chép bài tập" : "Tạo bài tập"
          }
          initial={item}
          classes={classes}
          scenarios={scenarios}
          validate={validate}
          close={close}
          save={(v) =>
            save(
              v,
              mode === "edit" ? item.title : undefined,
              mode === "copy" ? item.sourceAssignmentId : undefined,
            )
          }
          children={extra}
          confirm={
            mode === "edit" && item.count
              ? "Bài tập đã có bài nộp. Thay đổi có thể ảnh hưởng đến nhóm đã nộp."
              : ""
          }
        />
      )}
      {mode === "restart" && item && (
        <Confirm title="Bắt đầu lại thời hạn" close={close} ok={() => startCountdown(item)}>
          Đặt lại thời gian bắt đầu thành hôm nay và cộng {item.durationDays || 7} ngày cho “
          {item.title}”? (Hạn hiện tại: {date(item.due)})
        </Confirm>
      )}
      {mode === "delete" && (
        <Confirm title="Xóa bài nháp" close={close} ok={remove}>
          Xóa vĩnh viễn “{item.title}”?
        </Confirm>
      )}
      {editingRubric && (
        <RubricEditorModal
          data={d}
          initial={editingRubric}
          close={() => setEditingRubric(null)}
          onSave={(next) => {
            update({ rubrics: next });
            setEditingRubric(null);
          }}
        />
      )}
    </>
  );

  if (detailRow) {
    const r = detailRow;
    const rubric = rubricFor(d, r.title);
    const val = (x: any) => (x === "" || x === undefined || x === null ? "Chưa cập nhật" : x);
    return (
      <div className="ad ad-grid stack">
        <div className="row justify-between flex-wrap">
          <button onClick={() => onOpenDetail("")}>
            <ArrowLeft size={15} />
            Quay lại danh sách bài tập
          </button>
          {renderActions(r)}
        </div>
        <div className="row flex-wrap">
          <Flag value={r[status]} />
          {startTimerBtn(r)}
          <span className="muted">
            Lượt nộp: {role === 1 ? r.count : `${r.count}/${r.attempts}`}
          </span>
        </div>
        <h1>{r.title}</h1>
        <p>
          {r.classCode} · {instructorOf(r)} · Hạn nộp {formatDue(r)}
        </p>
        {role === 1 && r.status === DRAFT && (
          <small className="muted">
            Quy trình: Nháp → Đánh dấu đã rà soát (Chờ duyệt) → Công bố. Chỉ bài Đã công bố mới được
            sao chép sang lớp khác.
          </small>
        )}
        <Tabs items={["Thông tin", "Yêu cầu kiến trúc", "Kịch bản mô phỏng", "Đánh giá"]}>
          <div className="stack">
            <div className="box stack">
              <h2>Mô tả</h2>
              <p>{val(r.desc)}</p>
              <h3>Hướng dẫn</h3>
              <p>{val(r.instructions)}</p>
              <h3>Mục tiêu học tập</h3>
              <p>{val(r.objectives)}</p>
            </div>
            <div className="box">
              <h2>Thời hạn & nộp bài</h2>
              <Detail
                rows={[
                  ["Lớp nhận bài", r.classCode],
                  [
                    "Cách đặt thời hạn",
                    r.dueMode === "days"
                      ? `Theo số ngày (${r.durationDays || 7} ngày)`
                      : "Tự chọn ngày giờ",
                  ],
                  [
                    "Bắt đầu",
                    r.start
                      ? date(r.start)
                      : r.dueMode === "days"
                        ? "Chưa bắt đầu"
                        : "Không giới hạn",
                  ],
                  ["Hạn nộp", formatDue(r)],
                  ["Số lần nộp tối đa", r.attempts],
                  ["Nộp muộn", r.late],
                  ["Cho nộp lại", !!r.resubmit],
                  ["Gia hạn thêm (giờ)", r.grace],
                  ["Ngày công bố", r.publishAt ? date(r.publishAt) : "Ngay khi công bố"],
                  ["Nhóm nhận bài", r.groups.join(", ") || "Tất cả"],
                  ["Tệp đính kèm", r.files.join(", ") || "Không có"],
                  ...(r.sourceAssignmentId ? [["Sao chép từ", r.sourceAssignmentId]] : []),
                  ...(r.reviewedBy
                    ? [["Người duyệt", `${r.reviewedBy} · ${date(r.reviewedAt)}`]]
                    : []),
                ]}
              />
            </div>
            <div className="box">
              <h2>Yêu cầu bài nộp</h2>
              <Detail
                rows={[
                  ["Sơ đồ kiến trúc", !!r.diagram],
                  ["Kết quả mô phỏng", !!r.result],
                  ["Giải thích", !!r.explanation],
                  ["Đề xuất cải tiến", !!r.proposal],
                ]}
              />
            </div>
          </div>
          <div className="box">
            <Detail
              rows={[
                ["Chính sách kiến trúc", r.topologyPolicy],
                ["Kiểu kiến trúc được phép", r.allowed || "Không giới hạn"],
                ["Thành phần bắt buộc", r.required || "Không yêu cầu"],
                ["Thành phần bị cấm", r.restricted || "Không có"],
                ["Kết nối bắt buộc", r.links || "Không yêu cầu"],
                ["Yêu cầu tối thiểu", r.minimum || "Không yêu cầu"],
                ["Giới hạn tài nguyên", r.resources || `Tối đa ${resourceBudget} vCPU`],
              ]}
            />
          </div>
          <div className="box">
            <Detail
              rows={[
                ["Phân phối đến", r.distribution],
                ["Tốc độ đến (req/s)", r.rate],
                ["Chính sách lưu lượng", r.ratePolicy],
                ["Thời lượng (giây)", r.duration],
                ["Khởi động (giây)", r.warmup],
                ["Thời gian phục vụ (ms)", r.service],
                ["Tham số hàng đợi", r.queue || "Mặc định"],
                ["Mục tiêu hiệu năng", r.targets || "Không yêu cầu"],
                [
                  "Điều kiện xếp hạng",
                  r.qualification || "Đúng hạn, cùng kịch bản và đạt đủ chỉ tiêu hiệu năng",
                ],
              ]}
            />
          </div>
          <div className="stack">
            <div className="box stack">
              <Detail
                rows={[
                  ["Rubric áp dụng", rubricName(r.title)],
                  ["Điểm đạt", `${r.pass}/100`],
                ]}
              />
              {role === 1 && can("grade", 3) && (
                <div className="row flex-wrap">
                  <button
                    className="primary"
                    onClick={() => openRubric(rubricName(r.title), r.title)}
                  >
                    Chỉnh sửa rubric
                  </button>
                  {rubric.id === "default" && (
                    <button onClick={() => openNewTaskRubric(r.title)}>
                      Tạo rubric riêng cho bài này
                    </button>
                  )}
                  <button onClick={() => go("rubrics")}>Quản lý tất cả rubric</button>
                </div>
              )}
            </div>
            <Table
              heads="Tiêu chí|Chiều đánh giá|Mô tả|Trọng số"
              rows={rubric.items.map((c) => [
                c.name,
                c.dimension || "OTHER",
                c.desc,
                c.weight + "%",
              ])}
            />
            <p className="muted">
              {r.qualification ||
                "Chỉ xếp hạng bản nộp đúng hạn, cùng kịch bản và đạt cả hai mục tiêu hiệu suất."}
            </p>
          </div>
        </Tabs>
        {modals}
      </div>
    );
  }

  return (
    <div className="ad ad-grid">
      {role === 1 && can("task", 1) && (
        <div className="row justify-end">
          <button className="primary" onClick={() => show("create", newBlank())}>
            <Plus /> Tạo bài tập
          </button>
        </div>
      )}
      <Grid
        rows={rows}
        heads={
          role === 0 && onStart
            ? "Bài tập|Lớp|Hạn nộp|Lượt nộp|Trạng thái|Thao tác"
            : "Bài tập|Lớp|Hạn nộp|Lượt nộp|Trạng thái"
        }
        search={(r) => r.title + " " + r.desc}
        filters={{
          [status]: [
            "Trạng thái",
            role === 1
              ? [DRAFT, REVIEW, LIVE, CLOSED, ARCHIVED]
              : ["Chưa nộp", "Đã nộp", "Quá hạn"],
          ],
        }}
        sort={{ due: "Hạn nộp", title: "Tên bài tập" }}
        cells={(r) =>
          role === 0 && onStart
            ? [
                r.title,
                r.classCode,
                formatDue(r),
                r.count,
                <Flag value={r[status]} />,
                <div className="row" onClick={(e) => e.stopPropagation()}>
                  <button
                    onClick={() => {
                      update({ task: r.title });
                      if (onOpenDetail) onOpenDetail(r.title);
                      else show("view", r);
                    }}
                  >
                    Mở chi tiết
                  </button>
                  <button
                    className="primary"
                    disabled={!!startBlockedReason(r)}
                    title={startBlockedReason(r) || undefined}
                    onClick={() => onStart(r.title, r.classCode)}
                  >
                    Làm bài
                  </button>
                </div>,
              ]
            : [
                r.title,
                r.classCode,
                formatDue(r),
                r.count,
                <div className="row flex-wrap" onClick={(e) => e.stopPropagation()}>
                  <Flag value={r[status]} />
                  {startTimerBtn(r)}
                </div>,
              ]
        }
        open={(r) => {
          update({ task: r.title });
          if (onOpenDetail) onOpenDetail(r.title);
          else show("view", r);
        }}
      />
      {mode === "view" && (
        <Modal title={item.title} close={close}>
          <Detail rows={details(item)} />
          <div className="row flex-wrap">
            <button
              className="primary"
              onClick={() => {
                update({ task: item.title });
                close();
                if (onOpenDetail) onOpenDetail(item.title);
                else go("task");
              }}
            >
              Mở chi tiết
            </button>
            {renderActions(item)}
          </div>
          {role === 1 && item.status === DRAFT && (
            <small className="muted">
              Quy trình: Nháp → Đánh dấu đã rà soát (Chờ duyệt) → Công bố. Chỉ bài Đã công bố mới
              được sao chép sang lớp khác.
            </small>
          )}
        </Modal>
      )}
      {modals}
    </div>
  );
}
