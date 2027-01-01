import { BarChart3 } from "lucide-react";
import {
  Settings,
  type LucideIcon,
  LayoutDashboard,
  GraduationCap,
  Users,
  ClipboardList,
  Workflow,
  Activity,
  GitCompareArrows,
  Send,
  MessageSquareText,
  Trophy,
  UserCog,
  UsersRound,
  Boxes,
  SlidersHorizontal,
  Sparkles,
  FileClock,
  TriangleAlert,
  FilePlus2,
  BookOpenCheck,
  ListChecks,
} from "lucide-react";
const nav = [
  ["home", "Tổng quan", LayoutDashboard],
  ["class", "Lớp học của tôi", GraduationCap],
  ["group", "Nhóm của tôi", Users],
  ["task", "Bài tập", ClipboardList],
  ["editor", "Thiết kế kiến trúc", Workflow],
  ["projects", "Dự án của tôi", Boxes],
  ["run", "Lượt mô phỏng", Activity],
  ["compare", "So sánh", GitCompareArrows],
  ["submit", "Bài nộp", Send],
  ["grade", "Điểm và phản hồi", MessageSquareText],
  ["rank", "Xếp hạng", Trophy],
] as const;
const instructorNav = [
  ["home", "Tổng quan", LayoutDashboard],
  ["class", "Lớp học của tôi", GraduationCap],
  ["members", "Thành viên lớp", Users],
  ["groups", "Quản lý nhóm", UsersRound],
  ["task", "Quản lý bài tập", ClipboardList],
  ["rubrics", "Quản lý Rubric", ListChecks],
  ["create", "Tạo bài tập", FilePlus2],
  ["submit", "Xét duyệt bài nộp", Send],
  ["grade", "Chấm điểm", BookOpenCheck],
  ["assistant", "Trợ lý phản hồi AI", Sparkles],
  ["rank", "Quản lý xếp hạng", Trophy],
  ["reports", "Báo cáo", BarChart3],
] as const;
const adminNav = [
  ["home", "Tổng quan", LayoutDashboard],
  ["users", "Quản lý người dùng", Users],
  ["roles", "Quản lý vai trò", UserCog],
  ["catalog", "Danh mục thành phần", Boxes],
  ["simulation", "Cấu hình mô phỏng", SlidersHorizontal],
  ["ai", "Cấu hình AI", Sparkles],
  ["health", "Tình trạng hệ thống", Activity],
  ["reports", "Báo cáo sự cố", TriangleAlert],
  ["logs", "Nhật ký kiểm toán", FileClock],
  ["system", "Cài đặt hệ thống", Settings],
] as const;
export const menus: ReadonlyArray<ReadonlyArray<readonly [string, string, LucideIcon]>> = [
  nav,
  instructorNav,
  adminNav,
];
export const roles = ["Sinh viên", "Giảng viên", "Quản trị viên"];
export const scopes = ["student", "instructor", "admin"];
export const accountPages = { profile: "Hồ sơ của tôi", settings: "Cài đặt tài khoản" };
export type Preferences = {
  avatar?: string;
  phone?: string;
  dob?: string;
  gender?: string;
  bio?: string;
  language?: string;
  zone?: string;
  date?: string;
  clock?: string;
  theme?: "light" | "dark" | "system";
  alerts?: Record<string, boolean>;
  twoFactor?: boolean;
};
export type Account = {
  id: string;
  created: string;
  login?: string;
  prefs?: Preferences;
  events?: { label: string; time: string; role: number }[];
  name: string;
  email: string;
  password: string;
  role: number;
  active: boolean;
  studentId?: string;
  department?: string;
  status?: string;
  invited?: boolean;
  passwordAt?: string;
  session?: string;
  updated?: string;
  by?: string;
};
export const demos: Account[] = scopes.map((scope, role) => ({
  id: scope,
  created: ["2023-09-05", "2022-08-20", "2021-07-06"][role],
  prefs: {
    dob: ["2004-03-12", "1988-06-21", "1991-09-15"][role],
    gender: role ? "Nam" : "Không muốn chia sẻ",
    bio: [
      "Quan tâm đến kiến trúc phân tán và tối ưu hiệu năng ứng dụng web.",
      "Giảng dạy kiến trúc phần mềm và mô hình hóa hệ thống phân tán.",
      "Phụ trách vận hành và hỗ trợ người dùng ArchiTrial.",
    ][role],
  },
  name: ["Nguyễn Minh Anh", "Trần Đức Huy", "Lê Hải Nam"][role],
  email: `${scope}@architrial.com`,
  password: scope[0].toUpperCase() + scope.slice(1) + "@123",
  role,
  active: true,
}));
export const publicPages = ["landing", "login", "register", "reset"];
export function parseRoute(route: string) {
  const [scope = "", page = "", param = "", ...extra] = route.split("/");
  return { scope, page, param, extra };
}
export function resolvePage(route: string, role: number) {
  if (publicPages.includes(route)) return route;
  const { scope, page, param, extra } = parseRoute(route);
  const validClassParam =
    page === "class" &&
    (role === 0 || role === 1) &&
    !!param &&
    !extra.length &&
    /^[A-Za-z0-9_-]{2,20}$/.test(param);
  return role >= 0 &&
    scope === scopes[role] &&
    ((!param && !extra.length) || validClassParam) &&
    menus[role] &&
    (Object.hasOwn(accountPages, page) || menus[role].some(([id]) => id === page))
    ? page
    : "denied";
}
export function accountError(
  accounts: Account[],
  email: string,
  password: string,
  registration: boolean,
  min = 8,
) {
  const mail = String(email || "")
    .trim()
    .toLowerCase();
  if (
    !/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(mail) ||
    mail !== String(email || "").toLowerCase()
  )
    return "Địa chỉ email không hợp lệ.";
  const account = accounts.find((a) => a.email?.toLowerCase() === mail);
  if (registration) {
    if (account) return "Email này đã được sử dụng. Vui lòng đăng nhập.";
    if (
      password.length < min ||
      !/[A-Z]/.test(password) ||
      !/[a-z]/.test(password) ||
      !/[0-9]/.test(password)
    )
      return `Mật khẩu cần ít nhất ${min} ký tự, gồm chữ hoa, chữ thường và số.`;
  } else if (!account || account.password !== password) return "Email hoặc mật khẩu không đúng.";
  else if (!account.active) return "Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên.";
  return "";
}
// Demo credentials stay in the fixture. Persist only salted verifiers for user-entered passwords.
export async function verifier(password: string, salt: string = crypto.randomUUID()) {
  const bytes = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", bytes.encode(password), "PBKDF2", false, [
    "deriveBits",
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: bytes.encode(salt), iterations: 600000 },
    key,
    256,
  );
  return salt + ":" + btoa(String.fromCharCode(...new Uint8Array(bits)));
}
export async function matches(user: Account | undefined, password: string) {
  if (!user?.password) return false;
  return user.password.includes(":")
    ? (await verifier(password, user.password.split(":")[0])) === user.password
    : user.password === password;
}
