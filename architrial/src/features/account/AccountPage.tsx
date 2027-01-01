import { statusOf } from "@/features/classroom/SubmissionFlow";
import { submissionsOf, total } from "@/features/classroom/records";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Activity,
  ArrowRight,
  Bell,
  BookOpen,
  CalendarDays,
  Camera,
  Check,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  ClipboardCheck,
  Clock3,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  LockKeyhole,
  LogOut,
  Mail,
  Monitor,
  Moon,
  Pencil,
  Settings,
  ShieldCheck,
  Smartphone,
  Sun,
  Upload,
  UserRound,
  Users,
} from "lucide-react";
import { accountPages, roles, type Account, type Preferences, matches,verifier, accountError } from "@/lib/access";
import { Badge, Field, IconBtn, Modal, Table, Tabs } from "@/components/ui";
import "./account.css";

function Avatar({ account }: { account: Account }) {
  return (
    <span className="avatar accountAvatar" aria-hidden="true">
      {account.prefs?.avatar ? (
        <img src={account.prefs.avatar} alt="" />
      ) : (
        account.name
          .trim()
          .split(/\s+/)
          .slice(-2)
          .map((w) => w[0])
          .join("")
          .toUpperCase()
      )}
    </span>
  );
}
export function AccountMenu({ account, go, logout }) {
  const [open, set] = useState(false),
    root = useRef<HTMLDivElement>(null),
    trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    function outside(e: Event) {
      if (!(e.target instanceof Node) || !root.current?.contains(e.target)) set(false);
    }
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") {
        set(false);
        trigger.current?.focus();
      }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", key);
    window.addEventListener("popstate", outside);
    window.addEventListener("routechange", outside);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", key);
      window.removeEventListener("popstate", outside);
      window.removeEventListener("routechange", outside);
    };
  }, [open]);
  return (
    <div className="accountAnchor" ref={root}>
      <button
        type="button"
        ref={trigger}
        aria-expanded={open}
        aria-label="Menu tài khoản"
        className="accountTrigger"
        onClick={() => set(!open)}
      >
        <Avatar account={account} />
        <ChevronDown />
      </button>
      {open && (
        <div className="accountDrop">
          <div className="identityLine">
            <strong>{account.name}</strong>
            <small>{account.email}</small>
            <Badge tone={`ad-roleBadge-${account.role}`}>{roles[account.role]}</Badge>
          </div>
          <hr />
          <button
            onClick={() => {
              set(false);
              go("profile");
            }}
          >
            <UserRound />
            {accountPages.profile}
          </button>
          <button
            onClick={() => {
              set(false);
              go("settings");
            }}
          >
            <Settings />
            {accountPages.settings}
          </button>
          <hr />
          <button className="danger" onClick={logout}>
            <LogOut />
            Đăng xuất
          </button>
        </div>
      )}
    </div>
  );
}
const zones = [
  "Asia/Ho_Chi_Minh",
  "Asia/Bangkok",
  "Asia/Tokyo",
  "UTC",
  "Europe/Paris",
  "America/New_York",
];
const zoneLabels = [
  "TP. Hồ Chí Minh (UTC+7)",
  "Băng Cốc (UTC+7)",
  "Tokyo (UTC+9)",
  "Giờ quốc tế (UTC)",
  "Paris",
  "New York",
];
function format(value: string, p: Preferences, time = false) {
  if (!value) return "Chưa cập nhật";
  const zone = zones[zoneLabels.indexOf(p.zone || "")] || zones[0];
  const date = new Date(value);
  const parts = new Intl.DateTimeFormat("vi-VN", {
    timeZone: value.length === 10 ? "UTC" : zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const part = (k) => parts.find((t) => t.type === k)?.value;
  const y = part("year"),
    m = part("month"),
    d = part("day");
  const stamp = p.date === "Năm-tháng-ngày" ? `${y}-${m}-${d}` : `${d}/${m}/${y}`;
  return time
    ? date.toLocaleTimeString("vi-VN", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: p.clock === "12 giờ",
        timeZone: zone,
      }) +
        " · " +
        stamp
    : stamp;
}
function Details({
  title,
  icon: Icon,
  rows,
}: {
  title: string;
  icon: typeof UserRound;
  rows: [string, ReactNode][];
}) {
  return (
    <section className="box">
      <h3 className="row">
        <Icon />
        {title}
      </h3>
      <dl>
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v || "Chưa cập nhật"}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
function Summary({ account: a, classes, data, go, update }) {
  const role = a.role,
    p = a.prefs || {},
    student = role === 0,
    teacher = role === 1,
    demo = ["student", "instructor", "admin"][role] === a.id;
  const stats = student
    ? [
        [GraduationCap, "Lớp đang học", classes.length],
        [ClipboardCheck, "Bài tập hoàn thành", new Set((data.allSnapshots || data.snapshots).map((s) => s.task)).size],
        [Activity, "Lượt mô phỏng", demo ? 12 : 0],
      ]
    : teacher
      ? [
          [BookOpen, "Lớp phụ trách", classes.length],
          [Users, "Sinh viên", data.members.length],
          [ClipboardCheck, "Bài tập đang mở", data.assignments.length],
          [Clock3, "Bài nộp chờ chấm", data.units.reduce((n, u) => n + submissionsOf(u.record).filter((s) => ["Đã nộp", "Đã nộp lại", "Đang chấm"].includes(statusOf(s))).length, 0)],
        ]
      : [];
  const activities = student
    ? [
        ...(data.snapshots.length ? ["Đã nộp bài · " + data.snapshots.at(-1).task] : []),
        "Thiết kế · " + data.versions.at(-1),
        ...(demo ? ["Hoàn tất mô phỏng · RUN-2026-00124"] : []),
      ]
    : teacher
      ? [
          ...data.history
            .slice(-2)
            .reverse()
            .map((h) => h[1] + " · Nhóm A01"),
          "Công bố bài tập · " + data.assignments.at(-1),
        ]
      : [
          ...(a.events || [])
            .filter((e) => e.role === 2 && e.label.startsWith("Quản trị:"))
            .map((e) => e.label.slice(10)),
          ...(demo ? ["Kiểm tra tình trạng hệ thống", "Rà soát cấu hình mô phỏng"] : []),
        ].slice(0, 4);
  const details: [string, ReactNode][] = student
    ? [
        ["Mã sinh viên", a.studentId || (demo ? "SE184501" : "Chưa cấp")],
        ["Trường", demo ? "Đại học FPT" : ""],
        ["Chuyên ngành", a.department||""],
        ["Niên khóa", demo ? "2023 – 2027" : ""],
      ]
    : teacher
      ? [
          ["Mã giảng viên", a.studentId||"Chưa cấp"],
          ["Khoa", a.department||""],
          ["Học vị", demo ? "Thạc sĩ" : ""],
          ["Chuyên môn", demo ? "Kiến trúc phần mềm" : ""],
          ["Kinh nghiệm giảng dạy", demo ? "8 năm" : ""],
        ]
      : [
          ["Mã quản trị viên", a.studentId||"Chưa cấp"],
          ["Bộ phận", a.department||""],
          ["Chức vụ", "Quản trị viên hệ thống"],
          ["Liên hệ công việc", a.email],
          ["Ngày tạo tài khoản", format(a.created, p)],
          ["Trạng thái", a.active ? "Đang hoạt động" : "Tạm khóa"],
        ];
  return (
    <>
      {stats.length > 0 && (
        <div className="accountStats">
          {stats.map(([Icon, label, value]) => (
            <div key={label} className="row">
              <span className="tile">
                <Icon />
              </span>
              <div>
                <small>{label}</small>
                <strong>{value}</strong>
              </div>
            </div>
          ))}
        </div>
      )}
      <div className="pair">
        <Details
          icon={UserRound}
          title="Thông tin cá nhân"
          rows={[
            ["Họ và tên", a.name],
            ["Email", a.email],
            ["Số điện thoại", p.phone],
            ["Ngày sinh", format(p.dob, p)],
            ["Giới tính", p.gender],
            [teacher ? "Giới thiệu chuyên môn" : "Giới thiệu", p.bio],
          ]}
        />
        <Details
          icon={student ? GraduationCap : teacher ? BookOpen : ShieldCheck}
          title={
            student ? "Thông tin học tập" : teacher ? "Thông tin giảng dạy" : "Thông tin quản trị"
          }
          rows={details}
        />
      </div>
      {role !== 2 ? (
        <>
          <div className="row justify-between">
            <h2>{student ? "Lớp đang học" : "Lớp phụ trách"}</h2>
            <button className="link" onClick={() => go("class")}>
              Mở lớp học
              <ArrowRight />
            </button>
          </div>
          <Table
            heads={student ? "Mã lớp|Tên lớp|Nhóm hiện tại" : "Mã lớp|Tên lớp|Học kỳ"}
            rows={classes.map((c, i) => [
              ...c,
              student ? ["A01", "B03", "Chưa có nhóm"][i] : "Hè 2026",
            ])}
            open={(i) => {
              update({ class: i });
              go("class");
            }}
          />
          {student && (
            <section className="box">
              <div className="row justify-between">
                <h3>Kết quả học tập</h3>
                <button className="link" onClick={() => go("grade")}>
                  Điểm và phản hồi
                  <ChevronRight />
                </button>
              </div>
              <p>
                {Object.entries<any>(data.grading || {}).filter(([, g]) => g.published).map(([t, g]) => `${t}: ${total(g)}/100`).join(" · ") || "Chưa có điểm được công bố."}
              </p>
            </section>
          )}
        </>
      ) : (
        <Details
          icon={LockKeyhole}
          title="Bảo mật"
          rows={[
            ["Đăng nhập gần nhất", format(a.login, p, true)],
            ["Xác thực hai bước", p.twoFactor ? "Đã bật" : "Chưa bật"],
          ]}
        />
      )}
      <section className="box">
        <h3 className="row">
          <Activity />
          {
            [
              "Hoạt động học tập gần đây",
              "Hoạt động giảng dạy gần đây",
              "Hoạt động quản trị gần đây",
            ][role]
          }
        </h3>
        {activities.length === 0 && <p>Chưa có hoạt động.</p>}
        {activities.map((text, i) => (
          <div key={i} className="row">
            <CircleCheck className="green" />
            {text}
          </div>
        ))}
        {role === 2 && (
          <>
            <hr />
            <h3>Hoạt động tài khoản</h3>
            {a.events
              ?.filter((e) => e.role === role && !e.label.startsWith("Quản trị:"))
              .map((e, i) => (
                <div className="row justify-between" key={i}>
                  {e.label}
                  <small>{format(e.time, p, true)}</small>
                </div>
              ))}
          </>
        )}
      </section>
    </>
  );
}
export function Verification({ title, description, close, confirm }) {
  const [code, C] = useState(""),
    [error, F] = useState(false);
  return (
    <Modal title={title} close={close}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (code !== "482516") {
            F(true);
            return;
          }
          confirm();
        }}
      >
        <p>{description}</p>
        <div className="notice amber">Mã minh họa: 482516 · Không gửi mã thật.</div>
        <Field
          label="Mã xác minh gồm 6 chữ số"
          autoFocus
          inputMode="numeric"
          maxLength={6}
          value={code}
          onChange={(e) => {
            C(e.target.value);
            F(false);
          }}
        />
        {error && (
          <p className="red" role="alert">
            Mã xác minh không đúng. Vui lòng thử lại.
          </p>
        )}
        <Actions close={close} label="Xác nhận" />
      </form>
    </Modal>
  );
}
function Actions({ close, label = "Lưu thay đổi", disabled = false }) {
  return (
    <div className="row justify-end">
      <button type="button" onClick={close}>
        Hủy
      </button>
      <button className="primary" disabled={disabled}>
        {label}
      </button>
    </div>
  );
}
function EditProfile({ account, changeAccount, emailTaken, close, notify }) {
  const [name, N] = useState(account.name),
    [email, E] = useState(account.email),
    [p, P] = useState<Preferences>(account.prefs || {}),
    [verify, V] = useState(false),
    [error, F] = useState(""),
    [reading, B] = useState(false),
    file = useRef<HTMLInputElement>(null);
  const mail = email.trim().toLowerCase(),
    bind = (key: string) => ({
      value: p[key] || "",
      onChange: (e) => P((prev) => ({ ...prev, [key]: e.target.value })),
    });
  function save() {
    changeAccount({ name: name.trim(), email: mail, prefs: p }, "Cập nhật hồ sơ");
    close();
    notify("Đã lưu thay đổi hồ sơ");
  }
  function upload(image?: File) {
    if (!image) return;
    F("");
    if (!["image/jpeg", "image/png", "image/webp"].includes(image.type) || image.size > 2097152)
      return F("Chọn ảnh JPG, PNG hoặc WebP tối đa 2 MB.");
    B(true);
    const reader = new FileReader();
    const fail = () => {
      B(false);
      F("Không thể mở ảnh. Hãy chọn ảnh khác.");
    };
    reader.onerror = fail;
    reader.onload = () => {
      const img = new Image();
      img.onerror = fail;
      img.onload = () => {
        P((prev) => ({ ...prev, avatar: img.src }));
        B(false);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(image);
  }
  return (
    <Modal title="Chỉnh sửa hồ sơ" close={close}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return F("Vui lòng nhập họ và tên.");
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) return F("Địa chỉ email không hợp lệ.");
          if (emailTaken(mail)) return F("Email này đã được sử dụng.");
          if (mail !== account.email) V(true);
          else save();
        }}
      >
        <div className="row">
          <Avatar account={{ ...account, prefs: p }} />
          <input
            ref={file}
            type="file"
            hidden
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => {
              upload(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <button type="button" disabled={reading} onClick={() => file.current?.click()}>
            <Upload />
            Thay ảnh
          </button>
          {p.avatar && (
            <button type="button" className="flat" onClick={() => P({ ...p, avatar: "" })}>
              Xóa ảnh
            </button>
          )}
        </div>
        <small>JPG, PNG hoặc WebP · Tối đa 2 MB · Chỉ dùng dữ liệu mẫu.</small>
        <Field
          label="Họ và tên"
          required
          maxLength={80}
          value={name}
          onChange={(e) => N(e.target.value)}
        />
        <Field
          label="Email"
          type="email"
          required
          value={email}
          onChange={(e) => E(e.target.value)}
        />
        <small>Địa chỉ mới cần được xác minh trước khi lưu.</small>
        <Field
          label="Số điện thoại"
          type="tel"
          pattern="[0-9+ ]{8,18}"
          title="Nhập 8 đến 18 ký tự gồm số, dấu cộng hoặc khoảng trắng"
          {...bind("phone")}
        />
        <div className="pair">
          <Field
            label="Ngày sinh"
            type="date"
            max={new Date().toISOString().slice(0, 10)}
            {...bind("dob")}
          />
          <Field
            label="Giới tính"
            options={["Chưa cập nhật", "Nam", "Nữ", "Khác", "Không muốn chia sẻ"]}
            {...bind("gender")}
          />
        </div>
        <label>
          {account.role === 1 ? "Giới thiệu chuyên môn" : "Giới thiệu"}
          <textarea maxLength={280} {...bind("bio")} />
        </label>
        {error && (
          <p role="alert" className="red">
            {error}
          </p>
        )}
        <Actions close={close} disabled={reading} />
      </form>
      {verify && (
        <Verification
          title="Xác minh email mới"
          description={"Xác nhận thay đổi địa chỉ đăng nhập thành " + mail}
          close={() => V(false)}
          confirm={save}
        />
      )}
    </Modal>
  );
}
function Password({ min,account, changeAccount, notify, close }) {
  const [values, V] = useState(["", "", ""]),
    [show, H] = useState([false, false, false]),
    [error, F] = useState("");
  const [old, next, again] = values;
  const requirements = accountError([], account.email, next, true,min);
  const strength = !next
    ? 0
    : requirements
      ? 1
      : next.length >= 12 && /[^a-zA-Z0-9]/.test(next)
        ? 3
        : 2;
  return (
    <Modal title="Đổi mật khẩu" close={close}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!(await matches(account,old))) return F("Mật khẩu hiện tại không đúng.");
          if (requirements) return F(requirements);
          if (old === next) return F("Hãy chọn mật khẩu khác mật khẩu hiện tại.");
          if (next !== again) return F("Mật khẩu xác nhận không khớp.");
          changeAccount({ password: await verifier(next) }, "Đổi mật khẩu");
          close();
          notify("Đã đổi mật khẩu. Dùng mật khẩu mới cho lần đăng nhập tiếp theo.");
        }}
      >
        <p>Bản mẫu · Không sử dụng mật khẩu thật.</p>
        {["Mật khẩu hiện tại", "Mật khẩu mới", "Xác nhận mật khẩu mới"].map((label, i) => (
          <div className="relative secretField" key={label}>
            <Field
              label={label}
              required
              autoComplete={i ? "new-password" : "current-password"}
              type={show[i] ? "text" : "password"}
              value={values[i]}
              onChange={(e) => {
                V(values.map((x, j) => (i === j ? e.target.value : x)));
                F("");
              }}
            />
            <IconBtn
              icon={show[i] ? EyeOff : Eye}
              label={(show[i] ? "Ẩn " : "Hiện ") + label.toLowerCase()}
              onClick={() => H(show.map((x, j) => (i === j ? !x : x)))}
            />
          </div>
        ))}
        <div>
          <div className={"strength level" + strength}>
            {[1, 2, 3].map((i) => (
              <i key={i} className={i <= strength ? "filled" : ""} />
            ))}
          </div>
          <small aria-live="polite">
            {strength ? "Độ mạnh: " + ["", "Yếu", "Khá", "Mạnh"][strength] + " · " : ""}Ít nhất 8 ký
            tự, gồm chữ hoa, chữ thường và số.
          </small>
        </div>
        {error && (
          <p className="red" role="alert">
            {error}
          </p>
        )}
        <Actions close={close} />
      </form>
    </Modal>
  );
}
function General({ account, edit, setPrefs, notify, logins = [] }: any) {
  const p = account.prefs || {},
    [draft, D] = useState<Preferences>({});
  const preference = (key, label, options) => (
    <Field
      label={label}
      options={options}
      value={draft[key] || p[key] || options[0]}
      onChange={(e) => D({ ...draft, [key]: e.target.value })}
    />
  );
  return (
    <>
      <section className="box">
        <h3>Thông tin cá nhân</h3>
        <div className="row">
          <Avatar account={account} />
          <div className="grow min-w-0">
            <strong>{account.name}</strong>
            <small>{account.email}</small>
          </div>
          <button onClick={edit}>
            <Pencil />
            Chỉnh sửa hồ sơ
          </button>
        </div>
      </section>
      <form
        className="box"
        onSubmit={(e) => {
          e.preventDefault();
          setPrefs(draft, "Cập nhật tùy chọn tài khoản");
          D({});
          notify("Đã lưu tùy chọn");
        }}
      >
        <h3>Lịch sử đăng nhập</h3>
        <ul>{logins.map((l) => <li key={l.id}>{new Date(l.time).toLocaleString("vi-VN")} · {l.result}</li>)}</ul>
        <h3>Ngôn ngữ và thời gian</h3>
        <div className="pair">
          {preference("language", "Ngôn ngữ", ["Tiếng Việt", "Theo trình duyệt (Tiếng Việt)"])}
          {preference("zone", "Múi giờ", zoneLabels)}
          {preference("date", "Định dạng ngày", ["Ngày/tháng/năm", "Năm-tháng-ngày"])}
          {preference("clock", "Định dạng giờ", ["24 giờ", "12 giờ"])}
        </div>
        <div className="row justify-between">
          <small>Xem trước: {format(new Date().toISOString(), { ...p, ...draft }, true)}</small>
          <button disabled={!Object.keys(draft).length} className="primary">
            Lưu thay đổi
          </button>
        </div>
      </form>
    </>
  );
}
function Toggle({ checked, label, change }) {
  return (
    <button
      className="prefSwitch"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={change}
    >
      <span />
    </button>
  );
}
const alerts = [
  ["email", "Thông báo qua email", "Nhận bản tin tại địa chỉ email đã xác minh."],
  ["tasks", "Bài tập", "Bài tập mới và lịch nhắc hạn nộp."],
  ["submissions", "Bài nộp", "Cập nhật khi có bài nộp hoặc nộp lại."],
  ["grades", "Điểm và phản hồi", "Thông báo khi điểm hoặc nhận xét được công bố."],
  ["system", "Hệ thống", "Thông báo bảo trì và thay đổi dịch vụ."],
];
function SettingsContent({ account: a, edit, setPrefs, notify, logout, open, logins }: any) {
  const p = a.prefs || {},
    themes = [
      ["light", "Sáng", Sun],
      ["dark", "Tối", Moon],
      ["system", "Theo hệ thống", Monitor],
    ] as const;
  return (
    <Tabs items={["Chung", "Bảo mật", "Thông báo", "Giao diện"]}>
      <General logins={logins} {...{ account: a, edit, setPrefs, notify }} />
      <>
        <section className="box">
          <h3 className="row">
            <ShieldCheck />
            Bảo mật đăng nhập
          </h3>
          <div className="prefRow">
            <KeyRound />
            <div>
              <strong>Mật khẩu</strong>
              <p>Chọn mật khẩu riêng cho tài khoản ArchiTrial.</p>
            </div>
            <button onClick={() => open("password")}>Đổi mật khẩu</button>
          </div>
          <div className="prefRow">
            <Smartphone />
            <div>
              <strong>Xác thực hai bước</strong>
              <p>{p.twoFactor ? "Đã bật" : "Chưa bật"} · Yêu cầu mã xác minh mẫu khi đăng nhập.</p>
            </div>
            <Toggle
              label="Xác thực hai bước"
              checked={!!p.twoFactor}
              change={() => open("twoFactor")}
            />
          </div>
        </section>
        <section className="box">
          <h3>Phiên đang hoạt động</h3>
          <div className="prefRow">
            <Monitor />
            <div>
              <strong>Trình duyệt hiện tại</strong>
              <p>Đăng nhập gần nhất: {format(a.login, p, true)}</p>
            </div>
            <button onClick={logout}>
              <LogOut />
              Đăng xuất
            </button>
          </div>
        </section>
      </>
      <section className="box">
        <h3 className="row">
          <Bell />
          Tùy chọn thông báo
        </h3>
        <p>Thay đổi được lưu ngay trong phiên này. Bản mẫu không gửi email thật.</p>
        {alerts
          .filter(([key]) => a.role !== 2 || ["email", "system"].includes(key))
          .map(([key, title, text]) => {
            const checked = p.alerts?.[key] ?? true;
            return (
              <div className="prefRow" key={key}>
                <div>
                  <strong>{title}</strong>
                  <p>{text}</p>
                </div>
                <Toggle
                  label={title}
                  checked={checked}
                  change={() =>
                    setPrefs({ alerts: { ...p.alerts, [key]: !checked } }, "Đổi tùy chọn thông báo")
                  }
                />
              </div>
            );
          })}
      </section>
      <section className="box">
        <h3>Chế độ hiển thị</h3>
        <p>Áp dụng ngay trên toàn bộ giao diện của bạn.</p>
        <div className="themeGrid">
          {themes.map(([mode, label, I]) => (
            <button
              aria-pressed={(p.theme || "light") === mode}
              key={mode}
              onClick={() => setPrefs({ theme: mode }, "Đổi giao diện")}
            >
              <span className={"swatch " + mode}>
                <i />
                <i />
                <i />
              </span>
              <span className="row">
                <I />
                {label}
                {(p.theme || "light") === mode && <Check className="brand ml-auto" />}
              </span>
            </button>
          ))}
        </div>
      </section>
    </Tabs>
  );
}
export default function AccountPage(props) {
  const [modal, open] = useState(""),
    { page, account: a, go, setPrefs, notify } = props,
    p = a.prefs || {},
    profile = page === "profile",
    edit = () => open("edit"),
    close = () => open("");
  return (
    <div className="page accountPage">
      <div className="row justify-between">
        <h1>{accountPages[page]}</h1>
        <button onClick={() => go(profile ? "settings" : "profile")}>
          {profile ? <Settings /> : <UserRound />}
          {profile ? accountPages.settings : accountPages.profile}
        </button>
      </div>
      {profile ? (
        <>
          <section className="box profileHead">
            <button className="avatarEdit" aria-label="Thay ảnh đại diện" onClick={edit}>
              <Avatar account={a} />
              <span>
                <Camera />
              </span>
            </button>
            <div className="identityLine grow">
              <div className="row">
                <h2>{a.name}</h2>
                <Badge tone={`ad-roleBadge-${a.role}`}>{roles[a.role]}</Badge>
                <Badge tone={a.active ? "green" : "amber"}>
                  <CircleCheck />
                  {a.active ? "Đang hoạt động" : "Tạm khóa"}
                </Badge>
              </div>
              <div className="row muted">
                <span className="row">
                  <Mail />
                  {a.email}
                </span>
                <span className="row">
                  <CalendarDays />
                  Tham gia từ {format(a.created, p)}
                </span>
              </div>
            </div>
            <button className="primary" onClick={edit}>
              <Pencil />
              Chỉnh sửa hồ sơ
            </button>
          </section>
          <Summary {...props} />
        </>
      ) : (
        <SettingsContent logins={props.logins} {...props} edit={edit} open={open} />
      )}
      {modal === "edit" && <EditProfile {...props} close={close} />}
      {modal === "password" && <Password {...props} close={close} />}
      {modal === "twoFactor" && (
        <Verification
          title={(p.twoFactor ? "Tắt" : "Bật") + " xác thực hai bước"}
          description={"Xác nhận thay đổi bảo mật cho " + a.email}
          close={close}
          confirm={() => {
            setPrefs({ twoFactor: !p.twoFactor }, "Cập nhật xác thực hai bước");
            close();
            notify("Đã cập nhật bảo mật");
          }}
        />
      )}
    </div>
  );
}
