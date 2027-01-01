import { useEffect, useState, useRef } from "react";
import {
  ArrowRight,
  Workflow,
  Activity,
  ChartNoAxesCombined,
  Sparkles,
  GraduationCap,
  Presentation,
  ShieldCheck,
  Monitor,
  Smartphone,
  Network,
  Server,
  Database,
  Zap,
  Play,
  Link2,
  Undo2,
  Redo2,
  Minus,
  Plus,
  Maximize,
  Menu,
  Eye,
  EyeOff,
  LoaderCircle,
  Sun,
  Moon,
  CodeXml,
  Cloud,
  SlidersHorizontal,
  Compass,
  FolderClosed,
  PanelLeftClose,
  PanelRightClose,
  Save,
  Send,
  ChevronDown,
  ChevronRight,
  FileText,
  ClipboardCheck,
  FlaskConical,
  LayoutGrid,
  Maximize2,
} from "lucide-react";
import { Logo, IconBtn, Modal, Field, Badge } from "@/components/ui";
import { Verification } from "@/features/account/AccountPage";
import { generateOtp, formatOtp, normalizeOtp } from "@/features/classroom/ClassJoinModal";
import { roles, demos, accountError, verifier,matches } from "@/lib/access";
import "./public.css";
const features = [
  [
    "Thiết kế trực quan",
    "Kéo thả thành phần, kết nối các tầng và kiểm tra cấu trúc ngay trên sơ đồ.",
    Workflow,
  ],
  [
    "Mô phỏng sự kiện rời rạc",
    "Điều chỉnh tải, thời gian xử lý và tài nguyên để thử nhiều kịch bản.",
    Activity,
  ],
  [
    "Phân tích hiệu năng",
    "Theo dõi độ trễ, thông lượng và hàng đợi để xác định nút thắt.",
    ChartNoAxesCombined,
  ],
  [
    "AI hỗ trợ đánh giá",
    "Gợi ý câu hỏi và phản hồi dựa trên kết quả. Giảng viên quyết định nội dung công bố.",
    Sparkles,
  ],
] as const;
const people = [GraduationCap, Presentation, ShieldCheck];
const components = [
  ["Web Client", Monitor, "#2876de"],
  ["Load Balancer", Network, "#8052dd"],
  ["Application Server", Server, "#5548e8"],
  ["Database", Database, "#079276"],
  ["Cache", Zap, "#db8808"],
  ["Mobile Client", Smartphone, "#2876de"],
] as const;
function Preview({ go }: { go: (page: string) => void }) {
  const [selected, S] = useState(2);
  const tile = (k: number) => {
    const [, I, c] = components[k];
    return (
      <span
        className="tile"
        style={{ color: c, background: `color-mix(in srgb, ${c} 11%, var(--surface))` }}
      >
        <I />
      </span>
    );
  };
  return (
    <div className="previewFrame">
      <div className="demoEditor">
        <div className="demoBar">
          <div className="demoBarProject">
            <span className="demoBarIcon"><PanelLeftClose /></span>
            <FolderClosed />
            <div className="demoBarTitle">
              <strong>Three-Tier Architecture</strong>
              <small>Nhóm của tôi · SE1845 <Badge tone="brand">v2</Badge></small>
            </div>
          </div>
          <div className="demoBarActions">
            <button className="demoIconBtn" aria-label="Lưu thiết kế">
              <Save />
            </button>
            <a
              className="demoRunBtn row"
              href="/login"
              onClick={(e) => {
                e.preventDefault();
                go("login");
              }}
            >
              <Play fill="currentColor" />
              Chạy mô phỏng
            </a>
            <button className="demoSubmitBtn">
              <Send /> Nộp bài
            </button>
            <span className="demoBarIcon"><PanelRightClose /></span>
          </div>
        </div>
        <div className="demoWorkspace">
          <aside className="demoProjectTree">
            <div className="demoTreeHeading"><FolderClosed /> <strong>Dự án</strong></div>
            <button className="demoFolder active"><ChevronDown /> <FolderClosed /> <span>Three-Tier Architecture</span></button>
            <div className="demoTreeChildren">
              <button className="demoTreeItem active"><ChevronDown /> <FolderClosed /> <span>Sơ đồ</span><small>3</small></button>
              <div className="demoTreeLeaves">
                <button className="selected"><Workflow /> Thiết kế chính</button>
                <button><Workflow /> Luồng dự phòng</button>
                <button><Workflow /> Cache phân tầng</button>
              </div>
              <button className="demoTreeItem"><ChevronRight /> <FolderClosed /> <span>Báo cáo</span></button>
              <button className="demoTreeItem"><ChevronRight /> <FolderClosed /> <span>Lần chạy</span><small>4</small></button>
              <button className="demoTreeItem"><ChevronRight /> <FolderClosed /> <span>Bài đã nộp</span><small>1</small></button>
            </div>
          </aside>
          <div className="demoCenter">
            <div className="demoCanvas">
              <div className="demoDock" aria-label="Thành phần kiến trúc">
                {components.slice(0, 6).map(([name], k) => (
                  <button key={name} title={name}>{tile(k)}</button>
                ))}
              </div>
              <div className="demoTools">
                <Undo2 />
                <Redo2 />
                <span className="sep" />
                <Link2 />
                <LayoutGrid />
                <span className="sep" />
                <Minus />
                <Plus />
                <Maximize />
                <Maximize2 />
              </div>
              <svg
                className="demoLines"
                viewBox="0 0 700 400"
                preserveAspectRatio="none"
                fill="none"
                stroke="var(--edge)"
                strokeWidth="1.6"
              >
                <defs>
                  <marker id="tip" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
                    <path d="M0 0L7 3.5L0 7Z" fill="var(--edge)" stroke="none" />
                  </marker>
                </defs>
                {[
                  "M173 196H240",
                  "M348 196H415",
                  "M523 196H535Q548 196 548 183V121Q548 108 561 108H576",
                  "M523 196H535Q548 196 548 209V271Q548 284 561 284H576",
                ].map((d) => (
                  <path key={d} d={d} markerEnd="url(#tip)" />
                ))}
              </svg>
              {components.slice(0, 5).map(([name], k) => (
                <button
                  key={name}
                  aria-pressed={selected === k}
                  style={{
                    left: [17, 42, 67, 90, 90][k] + "%",
                    top: [49, 49, 49, 27, 71][k] + "%",
                  }}
                  className="demoNode"
                  onClick={() => S(k)}
                >
                  <span className="demoNodeHead">
                    {tile(k)}
                    <span><strong>{name}</strong><small>{k === 0 ? "Điểm bắt đầu" : "3 máy · 200 req/s"}</small></span>
                  </span>
                  {k !== 0 && <span className="demoNodeLoad"><i><b style={{ width: `${[0, 48, 72, 34, 21][k]}%` }} /></i><small>Dự tính {[0, 48, 72, 34, 21][k]}% <em>{[130, 130, 200, 100, 130][k]} req/s</em></small></span>}
                </button>
              ))}
              <div className="demoTraffic">
                <strong>Thử lưu lượng</strong>
                <span className="demoRange"><i /></span>
                <strong>130 req/s</strong>
                <span className="demoResource">18/40 TN</span>
              </div>
            </div>
            <div className="demoSheets">
              <button className="active"><small>1</small> Thiết kế chính</button>
              <button><small>2</small> Luồng dự phòng</button>
              <span>+ Sheet mới</span>
            </div>
          </div>
          <aside className="demoInspector">
            <div className="demoInspectorTabs" role="tablist" aria-label="Bảng bên phải">
              <button className="active" role="tab" aria-selected="true">
                <SlidersHorizontal /><span>Thuộc tính</span>
              </button>
              <button role="tab" aria-selected="false">
                <ClipboardCheck /><span>Kiểm tra</span>
              </button>
              <button role="tab" aria-selected="false">
                <FlaskConical /><span>Kết quả</span>
              </button>
              <button role="tab" aria-selected="false">
                <FileText /><span>Báo cáo</span>
              </button>
            </div>
            <div className="demoInspectorBody">
              <div className="demoResourceHead"><strong>Điểm tài nguyên</strong><strong>18 / 40</strong><span><i /></span></div>
              <div className="demoSelectedNode">
                {tile(selected)}
                <div>
                  <strong>{components[selected][0]}</strong>
                  <small>
                    {selected === 0 || selected === 5
                      ? "Máy khách"
                      : selected < 3
                        ? "Ứng dụng"
                        : "Dữ liệu"}
                  </small>
                </div>
              </div>
              <p>{selected === 2 ? "Máy chủ xử lý yêu cầu và phân phối tải đến các dịch vụ." : "Thành phần trong kiến trúc hệ thống."}</p>
              <label>Tên hiển thị<div className="demoInput">{components[selected][0]}</div></label>
              <div className="demoStepper"><strong>Số replica (máy)</strong><span>− <b>{selected === 2 ? "3" : "1"}</b> +</span></div>
              {[["Worker mỗi máy (req/s)", "200"], ["Thời gian xử lý TB", "25 ms"], ["Sức chứa hàng đợi", "300"]].map(([label, value], index) => (
                <label className="demoRangeLabel" key={label}><span>{label}<strong>{value}</strong></span><i><b style={{ width: ["58%", "32%", "44%"][index] }} /></i></label>
              ))}
              <div className="demoEstimate"><small>Ước tính lý thuyết (Erlang C)</small><div><span>Đến<strong>200/s</strong></span><span>Tải ρ<strong>72%</strong></span><span>Phải chờ<strong>25 ms</strong></span></div>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
function Circuit({ right = false }) {
  return (
    <div className={"circuit " + (right ? "right" : "")} aria-hidden="true">
      <svg viewBox="0 0 350 340" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path d="M0 60H150Q170 60 170 80V142Q170 162 190 162H350M0 162H105Q125 162 125 182V248Q125 268 145 268H270M0 268H65Q85 268 85 288V340" />
        {[
          [90, 60],
          [224, 162],
          [62, 162],
          [194, 268],
        ].map(([x, y]) => (
          <circle key={x} cx={x} cy={y} r="4" fill="var(--surface)" />
        ))}
      </svg>
      {(right ? [Database, Cloud] : [CodeXml, Server]).map((I, j) => (
        <span key={j}>
          <I />
        </span>
      ))}
    </div>
  );
}
export default function Public({ page, go, accounts, policy, failed, signIn, register, resetPassword, dark, theme, account }: any) {
  const [popup, P] = useState(""),
    [menu, U] = useState(false),
    home = page === "landing";
  function section(id) {
    U(false);
    if (!home) go("landing");
    requestAnimationFrame(() =>
      document.getElementById(id)?.scrollIntoView({ behavior: "smooth" }),
    );
  }
  const start = () => go(account ? "home" : "login");
  return (
    <div className="publicSite" id="start">
      <header>
        <div className="bound row">
          <button className="wordmark" onClick={() => section("start")}>
            <Logo />
          </button>
          <nav className={menu ? "expanded" : ""}>
            {["Trang chủ", "Tính năng", "Cách hoạt động", "Giới thiệu"].map((t, i) => (
              <button
                className="flat"
                key={t}
                onClick={() => section(["start", "features", "how", "about"][i])}
              >
                {t}
              </button>
            ))}
          </nav>
          <div className="row">
            <IconBtn
              label={dark ? "Giao diện sáng" : "Giao diện tối"}
              icon={dark ? Sun : Moon}
              onClick={theme}
            />
            {!account && (
              <button className="flat sign" onClick={() => go("login")}>
                Đăng nhập
              </button>
            )}
            <button className="primary" onClick={start}>
              {account ? "Tổng quan" : "Đăng Ký"}
              <ArrowRight />
            </button>
            <span className="navMenu">
              <IconBtn icon={Menu} label="Điều hướng" onClick={() => U(!menu)} />
            </span>
          </div>
        </div>
      </header>
      {home ? (
        <main>
          <div className="intro">
            <Circuit />
            <Circuit right />
            <div className="bound">
              <div className="headline">
                <h1>
                  Thiết kế kiến trúc.
                  <br />
                  <span>Mô phỏng hiệu năng.</span>
                </h1>
                <p>
                  ArchiTrial giúp bạn thiết kế kiến trúc phần mềm trực quan, mô phỏng tải và phân
                  tích hiệu năng trước khi viết mã.
                </p>
                <div className="row justify-center">
                  <button className="primary" onClick={start}>
                    Bắt đầu ngay <ArrowRight />
                  </button>
                  <button onClick={() => section("features")}>
                    <Compass />
                    Khám phá tính năng
                  </button>
                </div>
              </div>
              <Preview go={go} />
            </div>
          </div>
          <section className="bound marketing" id="features">
            <small>Tính năng</small>
            <h2>Từ sơ đồ đến số liệu</h2>
            <div className="featureGrid">
              {features.map(([t, d, I]) => (
                <article key={t}>
                  <I />
                  <h3>{t}</h3>
                  <p>{d}</p>
                </article>
              ))}
            </div>
          </section>
          <section className="bound marketing" id="how">
            <small>Cách hoạt động</small>
            <h2>Bốn bước thực hành</h2>
            <div className="featureGrid">
              {[
                "Thiết kế kiến trúc",
                "Cấu hình mô phỏng",
                "Phân tích hiệu năng",
                "Nộp bài đánh giá",
              ].map((t, i) => (
                <article key={t}>
                  <strong>0{i + 1}</strong>
                  <h3>{t}</h3>
                  <p>
                    {
                      [
                        "Chọn thành phần và thiết lập luồng yêu cầu.",
                        "Xác định kịch bản, tài nguyên và thời lượng.",
                        "Đối chiếu các phiên bản trong cùng điều kiện.",
                        "Gửi thiết kế, kết quả và giải thích của nhóm.",
                      ][i]
                    }
                  </p>
                </article>
              ))}
            </div>
          </section>
          <section className="bound marketing" id="about">
            <small>Giới thiệu ArchiTrial</small>
            <h2>Một nền tảng, ba vai trò</h2>
            <div className="featureGrid">
              {people.map((I, i) => (
                <article key={i}>
                  <I />
                  <h3>{roles[i]}</h3>
                  <p>
                    {
                      [
                        "Cộng tác cùng nhóm, thử nghiệm thiết kế và nhận phản hồi.",
                        "Tổ chức lớp, xây dựng kịch bản và đánh giá theo tiêu chí.",
                        "Quản lý tài khoản, cấu hình và theo dõi hoạt động hệ thống.",
                      ][i]
                    }
                  </p>
                </article>
              ))}
            </div>
          </section>
        </main>
      ) : (
        <Auth {...{ page, go, accounts, policy, failed, signIn, register, resetPassword, P }} />
      )}
      <footer className="bound row">
        <Logo />
        <p>© 2026 ArchiTrial</p>
        <div className="grow" />
        <button className="flat" onClick={() => P("Tài liệu")}>
          Tài liệu
        </button>
        <a href="mailto:contact@architrial.com">Liên hệ</a>
      </footer>
      {popup && (
        <Modal title={popup} close={() => P("")}>
          {popup === "Tài liệu" ? (
            <>
              <p>
                Chọn Đăng nhập, chọn một tài khoản mẫu rồi xác nhận đăng nhập. Đăng xuất từ ảnh đại
                diện để thử vai trò khác.
              </p>
              <p>
                Trong trình thiết kế, kéo thành phần vào lưới, chọn nguồn rồi dùng công cụ liên kết
                để nối đến đích. Chọn Kiểm tra trước khi xem kết quả mẫu.
              </p>
            </>
          ) : (
            <p>
              Chỉ sử dụng dữ liệu giả trong bản thử nghiệm. Không nhập thông tin cá nhân hoặc mật
              khẩu thật. Dữ liệu đăng ký chỉ tồn tại trong phiên này.
            </p>
          )}
        </Modal>
      )}
    </div>
  );
}
function Auth({ page, go, accounts, policy, failed, signIn, register, resetPassword, P }) {
  const login = page === "login",
    reset = page === "reset",
    signup = page === "register";
  const [challenge, setChallenge] = useState(false);
  const [email, E] = useState(login ? localStorage.getItem("architrial.demo.email") || "" : ""),
    [password, W] = useState(""),
    [confirm, C] = useState(""),
    [name, N] = useState(""),
    [id, I] = useState(""),
    [terms, T] = useState(false),
    [remember, R] = useState(!!email),
    [show, H] = useState(false),
    [error, F] = useState(""),
    [busy, B] = useState(false),
    [resetStep, setResetStep] = useState<"email" | "otp" | "password" | "done">("email"),
    [otpInput, setOtpInput] = useState(""),
    [otpMeta, setOtpMeta] = useState<{ email: string; otp: string; expiresAt: number; attempts: number } | null>(null),
    [tick, setTick] = useState(0);
  const timer = useRef<number>(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (!reset || resetStep !== "otp" || !otpMeta) return;
    const iv = window.setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(iv);
  }, [reset, resetStep, otpMeta]);
  void tick;
  const otpLeftSec = otpMeta ? Math.max(0, Math.ceil((otpMeta.expiresAt - Date.now()) / 1000)) : 0;
  const issueResetOtp = (mail: string) => {
    const nextOtp = generateOtp();
    setOtpMeta({ email: mail, otp: nextOtp, expiresAt: Date.now() + 5 * 60000, attempts: 0 });
    setOtpInput("");
    setResetStep("otp");
    F("");
  };
  async function submit(ev) {
    ev.preventDefault();
    const mail = email.trim().toLowerCase();
    if (busy) return;
    if (reset) {
      if (resetStep === "email") {
        if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(mail))
          return F("Địa chỉ email không hợp lệ.");
        const target = accounts.find((a) => a.email?.toLowerCase() === mail && a.status !== "Đã xóa");
        if (!target) return F("Không tìm thấy tài khoản nào với email này.");
        if (!target.active) return F("Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên.");
        F("");
        B(true);
        timer.current = window.setTimeout(() => {
          B(false);
          issueResetOtp(mail);
        }, 350);
        return;
      }
      if (resetStep === "otp") {
        if (!otpMeta) return setResetStep("email");
        if (Date.now() > otpMeta.expiresAt) return F("Mã OTP đã hết hạn. Vui lòng gửi lại mã mới.");
        if (otpMeta.attempts >= 5) return F("Bạn đã nhập sai quá 5 lần. Vui lòng gửi lại mã OTP mới.");
        if (normalizeOtp(otpInput) !== otpMeta.otp) {
          setOtpMeta({ ...otpMeta, attempts: otpMeta.attempts + 1 });
          return F(`Mã OTP không đúng (còn ${Math.max(0, 4 - otpMeta.attempts)} lần thử).`);
        }
        F("");
        setPassword("");
        setConfirm("");
        setResetStep("password");
        return;
      }
      if (resetStep === "password") {
        if (!otpMeta) return setResetStep("email");
        if (!password || !confirm) return F("Vui lòng nhập đầy đủ mật khẩu mới.");
        const issue = accountError([], otpMeta.email, password, true, policy.minLength || 8);
        if (issue) return F(issue);
        if (password !== confirm) return F("Mật khẩu xác nhận không khớp.");
        F("");
        B(true);
        const hashed = await verifier(password);
        timer.current = window.setTimeout(() => {
          B(false);
          localStorage.removeItem("architrial.attempts." + otpMeta.email);
          resetPassword?.(otpMeta.email, hashed);
          setResetStep("done");
        }, 350);
        return;
      }
      return;
    }
    if (!mail || !password || (signup && (!name.trim() || !confirm)))
      return F("Vui lòng điền đầy đủ các trường bắt buộc.");
    const user = accounts.find((a) => a.email?.toLowerCase() === mail);
    if (signup && !policy.registration) return F("Hệ thống đang tắt đăng ký.");
    if (policy.maintenance && user?.role !== 2) return F(policy.message);
    if (signup && id.trim() && accounts.some((a) => a.studentId?.toLowerCase() === id.trim().toLowerCase()))
      return F("Mã sinh viên đã tồn tại.");
    const key = "architrial.attempts." + mail;
    let attempts = [0, 0];
    try {
      const p = JSON.parse(localStorage.getItem(key) || "[0,0]");
      if (Array.isArray(p) && p.length >= 2) attempts = p;
    } catch {}
    if (!signup && policy.lock && attempts[0] >= policy.attempts && Date.now() - attempts[1] < 300000)
      return F("Tạm khóa đăng nhập trong 5 phút.");
    const issue = signup
      ? accountError(accounts, mail, password, true, policy.minLength)
      : !(await matches(user, password))
        ? "Email hoặc mật khẩu không đúng."
        : !user.active
          ? "Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên."
          : "";
    if (!signup) {
      if (issue) {
        failed(user);
        localStorage.setItem(
          key,
          JSON.stringify([Date.now() - attempts[1] < 300000 ? attempts[0] + 1 : 1, Date.now()]),
        );
      } else localStorage.removeItem(key);
    }
    if (issue) return F(issue);
    if (signup && password !== confirm) return F("Mật khẩu xác nhận không khớp.");
    if (signup && !terms) return F("Vui lòng đồng ý với điều khoản sử dụng.");
    F("");
    B(true);
    timer.current = window.setTimeout(async () => {
      B(false);
      if (signup) {
        register({ name: name.trim(), email: mail, studentId: id.trim(), password: await verifier(password) });
        return;
      }
      if (remember) localStorage.setItem("architrial.demo.email", mail);
      else localStorage.removeItem("architrial.demo.email");
      const targetUser = accounts.find((a) => a.email?.toLowerCase() === mail);
      if (policy.twoFactor || targetUser.prefs?.twoFactor) setChallenge(true);
      else signIn(targetUser);
    }, 450);
  }
  const setPassword = W;
  const setConfirm = C;
  return (
    <main className="auth">
      {challenge && (
        <Verification
          title="Xác thực hai bước"
          description="Nhập mã xác minh để hoàn tất đăng nhập."
          close={() => setChallenge(false)}
          confirm={() => signIn(accounts.find((a) => a.email?.toLowerCase() === email.trim().toLowerCase()))}
        />
      )}
      <div className={login ? "authPair" : "authSingle"}>
        <form noValidate onSubmit={submit} className="stack" onChange={() => F("")}>
          <h1>
            {login
              ? "Đăng nhập"
              : reset
                ? resetStep === "otp"
                  ? "Nhập mã OTP"
                  : resetStep === "password"
                    ? "Đặt mật khẩu mới"
                    : resetStep === "done"
                      ? "Đổi mật khẩu thành công"
                      : "Quên mật khẩu?"
                : "Tạo tài khoản"}
          </h1>
          <p>
            {login
              ? "Chào mừng bạn trở lại ArchiTrial."
              : reset
                ? resetStep === "email"
                  ? "Nhập email đã đăng ký để nhận mã OTP 6 số xác thực."
                  : resetStep === "otp"
                    ? `Nhập mã OTP 6 số đã gửi tới ${otpMeta?.email || email}.`
                    : resetStep === "password"
                      ? `Tạo mật khẩu mới cho tài khoản ${otpMeta?.email || email}.`
                      : "Bạn có thể đăng nhập lại ngay bằng mật khẩu mới."
                : "Đăng ký dành cho sinh viên. Tài khoản giảng viên và quản trị viên do quản trị viên cấp."}
          </p>
          {reset && resetStep === "done" ? (
            <div role="status" className="box stack">
              <Badge tone="green">Hoàn tất</Badge>
              <p>Mật khẩu đã được cập nhật. Các lần nhập sai trước đó cũng đã được xóa.</p>
              <button type="button" className="primary" onClick={() => go("login")}>
                Đăng nhập ngay
              </button>
            </div>
          ) : (
            <>
              <fieldset disabled={busy} className="stack">
                <small>Bản thử nghiệm · Không sử dụng thông tin thật.</small>
                {reset && resetStep === "otp" && otpMeta && (
                  <>
                    {/* TODO(BE): Remove mock OTP preview card once real email/SMTP OTP API exists. */}
                    <div role="status" className="box stack" style={{ background: "var(--tint)" }}>
                      <div className="row justify-between flex-wrap">
                        <Badge tone="blue">Hộp thư mô phỏng</Badge>
                        <small className={otpLeftSec ? "muted" : "red"}>
                          {otpLeftSec
                            ? `Còn ${String(Math.floor(otpLeftSec / 60)).padStart(2, "0")}:${String(otpLeftSec % 60).padStart(2, "0")}`
                            : "Đã hết hạn"}
                        </small>
                      </div>
                      <small>
                        Mã OTP đặt lại mật khẩu gửi tới <strong>{otpMeta.email}</strong>:{" "}
                        <strong style={{ fontSize: 16, letterSpacing: "0.1em", color: "var(--accent)" }}>
                          {formatOtp(otpMeta.otp)}
                        </strong>
                      </small>
                    </div>
                    <Field
                      label="Mã OTP 6 số"
                      placeholder="VD: 482 915"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      required
                      value={otpInput}
                      onChange={(e) => setOtpInput(e.target.value)}
                    />
                    <div className="row justify-between flex-wrap">
                      <button
                        type="button"
                        className="link"
                        onClick={() => {
                          setResetStep("email");
                          F("");
                        }}
                      >
                        Đổi email
                      </button>
                      <button
                        type="button"
                        className="link"
                        onClick={() => issueResetOtp(otpMeta.email)}
                      >
                        Gửi lại mã OTP
                      </button>
                    </div>
                  </>
                )}
                {reset && resetStep === "password" && (
                  <>
                    <div className="relative password">
                      <Field
                        label="Mật khẩu mới"
                        placeholder="Nhập mật khẩu mới"
                        type={show ? "text" : "password"}
                        autoComplete="new-password"
                        required
                        value={password}
                        onChange={(e) => W(e.target.value)}
                      />
                      <IconBtn
                        icon={show ? EyeOff : Eye}
                        label={show ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                        onClick={() => H(!show)}
                      />
                    </div>
                    <small>
                      Ít nhất {policy.minLength || 8} ký tự, gồm chữ hoa, chữ thường và số.
                    </small>
                    <Field
                      label="Xác nhận mật khẩu mới"
                      type={show ? "text" : "password"}
                      autoComplete="new-password"
                      required
                      value={confirm}
                      onChange={(e) => C(e.target.value)}
                    />
                  </>
                )}
                {signup && (
                  <Field
                    label="Họ và tên"
                    required
                    value={name}
                    onChange={(e) => N(e.target.value)}
                  />
                )}
                {(!reset || resetStep === "email") && (
                  <Field
                    label="Email"
                    placeholder="ban@example.com"
                    type="email"
                    autoComplete="username"
                    required
                    value={email}
                    onChange={(e) => E(e.target.value)}
                  />
                )}
                {signup && (
                  <Field
                    label="Mã sinh viên (không bắt buộc)"
                    value={id}
                    onChange={(e) => I(e.target.value)}
                  />
                )}
                {!reset && (
                  <>
                    <div className="relative password">
                      <Field
                        label="Mật khẩu"
                        placeholder="Nhập mật khẩu"
                        type={show ? "text" : "password"}
                        autoComplete={signup ? "new-password" : "current-password"}
                        required
                        value={password}
                        onChange={(e) => W(e.target.value)}
                      />
                      <IconBtn
                        icon={show ? EyeOff : Eye}
                        label={show ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                        onClick={() => H(!show)}
                      />
                    </div>
                    {login ? (
                      <div className="row justify-between">
                        <label className="row">
                          <input
                            type="checkbox"
                            checked={remember}
                            onChange={(e) => R(e.target.checked)}
                          />
                          Ghi nhớ email
                        </label>
                        <button className="link" type="button" onClick={() => go("reset")}>
                          Quên mật khẩu?
                        </button>
                      </div>
                    ) : (
                      <>
                        <small>
                          Ít nhất {policy.minLength || 8} ký tự, gồm chữ hoa, chữ thường và số.
                        </small>
                        <Field
                          label="Xác nhận mật khẩu"
                          type={show ? "text" : "password"}
                          required
                          value={confirm}
                          onChange={(e) => C(e.target.value)}
                        />
                        <div className="row">
                          <input
                            aria-label="Đồng ý với điều khoản sử dụng"
                            type="checkbox"
                            checked={terms}
                            onChange={(e) => T(e.target.checked)}
                          />
                          Tôi đồng ý với{" "}
                          <button
                            className="link"
                            type="button"
                            onClick={() => P("Điều khoản sử dụng")}
                          >
                            điều khoản sử dụng
                          </button>
                        </div>
                      </>
                    )}
                  </>
                )}
              </fieldset>
              {error && (
                <div className="red" role="alert">
                  {error}
                </div>
              )}
              <button className="primary" disabled={busy}>
                {busy ? (
                  <>
                    <LoaderCircle className="animate-spin" />
                    Đang xử lý…
                  </>
                ) : login ? (
                  "Đăng nhập"
                ) : signup ? (
                  "Tạo tài khoản"
                ) : resetStep === "email" ? (
                  "Gửi mã OTP"
                ) : resetStep === "otp" ? (
                  "Xác nhận OTP"
                ) : (
                  "Đổi mật khẩu"
                )}
              </button>
            </>
          )}
          <div className="row justify-center">
            {login ? "Chưa có tài khoản?" : signup ? "Đã có tài khoản?" : ""}
            <button className="link" type="button" onClick={() => go(login ? "register" : "login")}>
              {login ? "Đăng ký" : reset ? "Quay lại đăng nhập" : "Đăng nhập"}
            </button>
          </div>
        </form>
        {login && (
          <aside className="stack">
            <h2>Tài khoản mẫu</h2>
            <p>Chọn vai trò để điền thông tin, sau đó nhấn Đăng nhập.</p>
            {demos.map((a, j) => {
              const user = accounts.find((x) => x.id === a.id);
              const changed = !user || user.email !== a.email || user.password !== a.password || !user.active;
              const Icon = people[user?.role ?? a.role];
              return (
                <button
                  key={a.email}
                  disabled={busy || changed}
                  aria-pressed={!changed && email === a.email}
                  onClick={() => {
                    E(a.email);
                    W(a.password);
                    F("");
                  }}
                >
                  <Icon />
                  <span>
                    Đăng nhập với vai trò {roles[user?.role ?? a.role]}
                    {changed ? (
                      <small>{!user || !user.active ? "Tài khoản mẫu đang bị khóa hoặc đã xóa." : "Thông tin đã thay đổi. Hãy đăng nhập thủ công."}</small>
                    ) : (
                      <>
                        <small>{a.email}</small>
                        <small>Mật khẩu: {a.password}</small>
                      </>
                    )}
                  </span>
                  <ArrowRight />
                </button>
              );
            })}
          </aside>
        )}
      </div>
    </main>
  );
}
