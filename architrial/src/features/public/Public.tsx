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
  CloudCheck,
  Play,
  CheckCircle2,
  MousePointer2,
  Hand,
  Link2,
  Undo2,
  Redo2,
  Minus,
  Plus,
  Maximize,
  Search,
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
  GripVertical,
} from "lucide-react";
import { Logo, IconBtn, Modal, Field, Badge } from "@/components/ui";
import { Verification } from "@/features/account/AccountPage";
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
        <div className="demoBar row">
          <Workflow className="brand" />
          <strong>Three-Tier Architecture</strong>
          <Badge tone="brand">v2</Badge>
          <span className="muted row">
            <CloudCheck />
            Đã lưu
          </span>
          <div className="grow" />
          <span className="demoValidate row">
            <CheckCircle2 />
            Kiểm tra
          </span>
          <a
            className="primary row"
            href="/login"
            onClick={(e) => {
              e.preventDefault();
              go("login");
            }}
          >
            <Play fill="currentColor" />
            Chạy mô phỏng
          </a>
        </div>
        <div className="demoLayout">
          <div className="demoSide">
            <h3>Thành phần</h3>
            <div className="demoSearch row">
              <Search />
              Tìm thành phần…
            </div>
            {[
              [0, 5],
              [1, 2],
              [3, 4],
            ].map((list, j) => (
              <div key={j}>
                <small>{["Máy khách", "Ứng dụng", "Dữ liệu"][j]}</small>
                {list.map((k) => (
                  <div key={k} className="row">
                    {tile(k)}
                    {components[k][0]}
                    <GripVertical />
                  </div>
                ))}
              </div>
            ))}
          </div>
          <div className="demoCanvas">
            <div className="demoTools row">
              <MousePointer2 />
              <Hand />
              <Link2 />
              <span className="sep" />
              <Undo2 />
              <Redo2 />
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
                "M137 196H201",
                "M309 196H373",
                "M481 196H505Q518 196 518 183V121Q518 108 531 108H554",
                "M481 196H505Q518 196 518 209V271Q518 284 531 284H554",
              ].map((d) => (
                <path key={d} d={d} markerEnd="url(#tip)" />
              ))}
            </svg>
            {components.slice(0, 5).map(([name], k) => (
              <button
                key={name}
                aria-pressed={selected === k}
                style={{
                  left: [12, 36.5, 61, 87, 87][k] + "%",
                  top: [49, 49, 49, 27, 71][k] + "%",
                }}
                className="demoNode"
                onClick={() => S(k)}
              >
                {tile(k)}
                {name}
                <i />
              </button>
            ))}
            <div className="demoZoom row">
              <Minus />
              100%
              <Plus />
              <span className="sep" />
              <Maximize />
            </div>
          </div>
          <div className="demoProps">
            <h3 className="row">
              <SlidersHorizontal />
              Thuộc tính
            </h3>
            <div className="row">
              {tile(selected)}
              <strong>{components[selected][0]}</strong>
            </div>
            {["Tên thành phần", "Công suất", "Số bản sao", "Thời gian xử lý"].map((label, j) => (
              <div key={j}>
                {label}
                <div className="demoInput">
                  {
                    [
                      components[selected][0],
                      [1000, 500, 200, 100, 300][selected] + " req/s",
                      selected === 2 ? 3 : 1,
                      [0, 2, 25, 15, 3][selected] + " ms",
                    ][j]
                  }
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="demoFoot row">
          <CheckCircle2 />
          Thiết kế hợp lệ
          <div className="grow" />
          <span className="muted">5 thành phần · 4 kết nối</span>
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
export default function Public({ page, go, accounts, policy,failed, signIn, register, dark, theme, account }) {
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
        <Auth {...{ page, go, accounts, policy,failed, signIn, register, P }} />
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
function Auth({ page, go, accounts, policy,failed, signIn, register, P }) {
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
    [sent, S] = useState(false);
  const timer = useRef<number>(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  async function submit(ev) {
    ev.preventDefault();
    const mail = email.trim().toLowerCase();
    if (busy) return;
    if (!mail || (!reset && !password) || (signup && (!name.trim() || !confirm)))
      return F("Vui lòng điền đầy đủ các trường bắt buộc.");
    if (reset && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) return F("Địa chỉ email không hợp lệ.");
    const user=accounts.find(a=>a.email===mail);
    if(signup&&!policy.registration)return F('Hệ thống đang tắt đăng ký.');
    if(!reset&&policy.maintenance&&user?.role!==2)return F(policy.message);
    if(signup&&id.trim()&&accounts.some(a=>a.studentId?.toLowerCase()===id.trim().toLowerCase()))return F('Mã sinh viên đã tồn tại.');
    const key='architrial.attempts.'+mail;let attempts=[0,0];try{const p=JSON.parse(localStorage.getItem(key)||'[0,0]');if(Array.isArray(p)&&p.length>=2)attempts=p}catch{}
    if(!signup&&!reset&&policy.lock&&attempts[0]>=policy.attempts&&Date.now()-attempts[1]<300000)return F('Tạm khóa đăng nhập trong 5 phút.');
    const issue=reset?'':signup?accountError(accounts,mail,password,true,policy.minLength):!(await matches(user,password))?'Email hoặc mật khẩu không đúng.':!user.active?'Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên.':'';
    if(!reset&&!signup){if(issue){failed(user);localStorage.setItem(key,JSON.stringify([Date.now()-attempts[1]<300000?attempts[0]+1:1,Date.now()]))}else localStorage.removeItem(key)}
    if (issue) return F(issue);
    if (signup && password !== confirm) return F("Mật khẩu xác nhận không khớp.");
    if (signup && !terms) return F("Vui lòng đồng ý với điều khoản sử dụng.");
    F("");
    B(true);
    timer.current = window.setTimeout(async () => {
      B(false);
      if (reset) {
        S(true);
        return;
      }
      if (signup) {
        register({ name: name.trim(), email: mail, studentId: id.trim(), password:await verifier(password) });
        return;
      }
      if (remember) localStorage.setItem("architrial.demo.email", mail);
      else localStorage.removeItem("architrial.demo.email");
      const user = accounts.find((a) => a.email === mail);
      if (policy.twoFactor||user.prefs?.twoFactor) setChallenge(true);
      else signIn(user);
    }, 450);
  }
  return (
    <main className="auth">
      {challenge && (
        <Verification
          title="Xác thực hai bước"
          description="Nhập mã xác minh để hoàn tất đăng nhập."
          close={() => setChallenge(false)}
          confirm={() => signIn(accounts.find((a) => a.email === email.trim().toLowerCase()))}
        />
      )}
      <div className={login ? "authPair" : "authSingle"}>
        <form noValidate onSubmit={submit} className="stack" onChange={() => F("")}>
          <h1>{login ? "Đăng nhập" : reset ? "Quên mật khẩu?" : "Tạo tài khoản"}</h1>
          <p>
            {login
              ? "Chào mừng bạn trở lại ArchiTrial."
              : reset
                ? "Nhập email đã đăng ký để nhận liên kết đặt lại mật khẩu."
                : "Đăng ký dành cho sinh viên. Tài khoản giảng viên và quản trị viên do quản trị viên cấp."}
          </p>
          {sent ? (
            <div role="status" className="box">
              <Badge>Đã mô phỏng gửi liên kết</Badge>
              <p>Bản mẫu không gửi email thực. Bạn có thể đăng nhập bằng tài khoản mẫu.</p>
            </div>
          ) : (
            <>
              <fieldset disabled={busy} className="stack">
                <small>Bản thử nghiệm · Không sử dụng thông tin thật.</small>
                {signup && (
                  <Field
                    label="Họ và tên"
                    required
                    value={name}
                    onChange={(e) => N(e.target.value)}
                  />
                )}
                <Field
                  label="Email"
                  placeholder="ban@example.com"
                  type="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(e) => E(e.target.value)}
                />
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
                        <small>Ít nhất 8 ký tự, gồm chữ hoa, chữ thường và số.</small>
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
                ) : (
                  "Gửi liên kết"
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
