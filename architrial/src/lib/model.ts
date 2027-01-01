import { demos, roles, type Account } from "./access";
export const now = () => new Date().toISOString();
export const ago = (days: number) => new Date(Date.now() - 86400000 * days).toISOString();
export const uid = (prefix: string) => prefix + "-" + crypto.randomUUID().slice(0, 8).toUpperCase();
export const status = ["Hoạt động", "Tạm khóa", "Ngừng hoạt động", "Đã xóa"];
export const stateOf = (a: Account) => a.status || status[a.active ? 0 : 1];
export const severity = ["Nghiêm trọng", "Cao", "Trung bình", "Thấp"];
export const stages = ["Mới mở", "Đang điều tra", "Đang xử lý", "Đã giải quyết", "Đã đóng"];
export const modules = {
  users: "Người dùng",
  roles: "Vai trò",
  class: "Lớp học",
  groups: "Nhóm",
  task: "Bài tập",
  submit: "Bài nộp",
  grade: "Điểm",
  editor: "Thiết kế",
  simulation: "Mô phỏng",
  analytics: "Phân tích",
  catalog: "Danh mục",
  ai: "Cấu hình AI",
  system: "Hệ thống",
  logs: "Kiểm toán",
  reports: "Sự cố",
  health: "Giám sát",
};
export const actions = ["Xem", "Tạo", "Chi tiết", "Sửa", "Xóa", "Duyệt", "Xuất", "Quản lý"];
// Each digit is an allowed action index. Other cells stay locked to the role boundary.
export const policy = [
  {
    class: "02",
    groups: "02",
    task: "02",
    submit: "0123",
    grade: "02",
    editor: "01234",
    simulation: "012",
    analytics: "026",
  },
  { class: "0123", groups: "0123", task: "0123", submit: "025", grade: "0235", analytics: "02" },
  {
    users: "0123467",
    roles: "0237",
    catalog: "0123467",
    simulation: "012347",
    ai: "012347",
    system: "0237",
    logs: "026",
    reports: "012347",
    health: "027",
  },
];
export const routeModule = {
  group: "groups",
  members: "groups",
  create: "task",
  rubrics: "grade",
  run: "simulation",
  projects: "editor",
  compare: "analytics",
  rank: "analytics",
  assistant: "grade",
};
export function allowed(system, role, page, action = 0) {
  const key = routeModule[page] || page;
  return (
    !Object.hasOwn(modules, key) || !!system.permissions[role]?.[key]?.includes(String(action))
  );
}
export const categories = ["Máy khách", "Ứng dụng", "Dữ liệu", "Hạ tầng"];
export const names = [
  "Web Client",
  "Mobile Client",
  "Application Server",
  "API Gateway",
  "Load Balancer",
  "Database",
  "Cache",
  "Storage",
  "Message Queue",
  "External Service",
];
export const defaults = names.map((name, i) => ({
  id: "C-" + (100 + i),
  name,
  code: name.toUpperCase().replaceAll(" ", "_"),
  category: categories[i < 2 ? 0 : i < 5 ? 1 : i < 8 ? 2 : 3],
  description: [
    "Trình duyệt web",
    "Ứng dụng di động",
    "Xử lý nghiệp vụ",
    "Điều phối API",
    "Cân bằng tải",
    "Cơ sở dữ liệu",
    "Bộ nhớ đệm",
    "Lưu trữ tệp",
    "Hàng đợi tin nhắn",
    "Dịch vụ bên ngoài",
  ][i],
  icon: name,
  color: [
    "#2876de",
    "#2876de",
    "#5453ed",
    "#7952df",
    "#8b45d9",
    "#009879",
    "#da8700",
    "#0b999d",
    "#e36b32",
    "#607086",
  ][i],
  cap: [1000, 500, 200, 500, 500, 100, 300, 100, 200, 100][i],
  time: [0, 0, 25, 5, 2, 15, 3, 10, 4, 7][i],
  cpu: 2,
  ram: 4,
  queue: 500,
  delay: 2,
  rules: i < 2 ? "Khởi tạo yêu cầu · Kết nối đến dịch vụ" : "Không tự nối hoặc tạo vòng lặp",
  enabled: true,
  archived: false,
  version: 1,
}));
export const simulation = {
  duration: 600,
  warm: 30,
  rate: 120,
  time: 25,
  queue: 500,
  workers: 4,
  cpu: 4,
  ram: 8,
  timeout: 900,
  concurrent: 4,
  retry: 2,
  engine: true,
};
export const settings = {
  platform: "ArchiTrial Platform",
  logo: "ArchiTrial",
  description: "Nền tảng mô phỏng kiến trúc phần mềm",
  language: "Tiếng Việt",
  zone: "Asia/Ho_Chi_Minh",
  format: "dd/MM/yyyy HH:mm",
  minLength: 8,
  session: 60,
  attempts: 5,
  lock: true,
  registration: true,
  email: true,
  notifications: true,
  maintenanceAlerts: true,
  twoFactor: false,
  single: false,
  alerts: true,
  maintenance: false,
  message: "Hệ thống đang bảo trì.",
  schedule: "",
  file: 10,
  maxDuration: 3600,
  maxJobs: 16,
  maxCpu: 32,
  maxRam: 64,
};
export const provider = {
  name: "OpenAI",
  model: "gpt-4o-mini",
  endpoint: "https://api.openai.com/v1",
  temperature: 0.4,
  tokens: 2048,
  timeout: 45,
  retry: 2,
  fallback: "gpt-4o",
  configured: true,
  enabled: true,
};
export function audit(actor, action, module, target, details = "", result = "Thành công") {
  return {
    id: uid("LOG"),
    actor: actor.name,
    actorId: actor.id,
    action,
    module,
    target,
    time: now(),
    result,
    ip: "192.0.2.24",
    details,
  };
}
export function initialSystem() {
  return {
    permissions: policy,
    changed: roles.map(() => ago(20)),
    catalog: defaults,
    settings,
    simulation,
    versions: [],
    backups: [],
    scenarios: [
      {
        id: "SC-001",
        name: "Giờ cao điểm",
        duration: 600,
        warm: 30,
        rate: 350,
        time: 20,
        queue: 800,
        archived: false,
      },
    ],
    providers: [{ ...provider, id: "AI-01" }],
    primary: "AI-01",
    ai: {
      enabled: true,
      suggestions: true,
      review: true,
      safety: "Không đưa thông tin cá nhân vào phản hồi.",
      validation: true,
    },
    templates: [
      {
        id: "PT-01",
        name: "Gợi ý cải thiện",
        body: "Đề xuất hai cách giảm độ trễ, không tự động chấm điểm.",
      },
    ],
    requests: [
      {
        time: ago(1),
        name: "OpenAI",
        model: provider.model,
        action: "Gợi ý phản hồi",
        tokens: 824,
        result: "Thành công",
      },
    ],
    workers: {},
    reports: [
      "Mất kết nối máy xử lý",
      "Độ trễ API tăng cao",
      "Không tải được biểu đồ",
      "Hàng đợi xử lý chậm",
      "Cảnh báo dung lượng lưu trữ",
    ].map((title, i) => ({
      id: "INC-" + (128 - i),
      title,
      description: [
        "Worker 02 không gửi nhịp trong 90 giây.",
        "Thời gian phản hồi vượt 800 ms.",
        "Biểu đồ không hiển thị trên máy tính bảng.",
        "Có yêu cầu chờ quá 90 giây.",
        "Dung lượng trống dưới 15%.",
      ][i],
      severity: severity[[1, 0, 2, 1, 3][i]],
      status: stages[i],
      reporter: "Giám sát tự động",
      assignee: demos[2].name,
      created: ago(i + 1),
      updated: ago(i + 0.5),
      resolution: i > 2 ? "Đã bổ sung tài nguyên." : "",
      timeline: [],
      evidence: "",
      archived: false,
    })),
    logs: [{ ...audit(demos[2], "Cập nhật cấu hình", "simulation", "v1"), time: ago(1) }],
    runs: [165, 210, 189, 257, 231, 314, 274].map((count, i) => ({
      date: ago(6 - i),
      count,
      failed: [4, 2, 6, 5, 3, 7, 2][i],
    })),
  };
}
export function initialUsers(): Account[] {
  return [
    ...demos.map((a, i) => ({
      ...a,
      studentId: ["SE184501", "GV001", "NV001"][i],
      department: "Công nghệ thông tin",
    })),
    ...[
      "Trần Hoàng An",
      "Phạm Quỳnh Chi",
      "Võ Khánh Linh",
      "Đỗ Nhật Minh",
      "Lê Thảo Vy",
      "Ngô Gia Huy",
      "Hoàng Hà My",
      "Phan Minh Khang",
      "Lý Thanh Trúc",
      "Đinh Bảo Ngọc",
      "Vũ Quốc Anh",
      "Bùi Hồng Phúc",
      "Đào Minh Tú",
      "Trịnh Thùy Dương",
      "Nguyễn Tuấn Kiệt",
    ].map((name, i) => {
      const role = i % 5 === 1 ? 1 : 0;
      return {
        name,
        id: `U-${1020 + i}`,
        role,
        studentId: (role ? "GV" : "SE") + (1030 + i),
        email: `user${1020 + i}@example.test`,
        password: "",
        active: i % 6 !== 2,
        department: i % 2 ? "Kỹ thuật phần mềm" : "Hệ thống thông tin",
        prefs: { phone: `09012345${10 + i}` },
        created: ago([1, 2, 2, 3, 4, 4, 4, 5, 6, 6, 7, 8, 9, 10, 11][i]),
        login: ago((i + 1) / 20),
      };
    }),
  ];
}
export const storageKey = "architrial.platform.v1";
export function load() {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || typeof data !== "object" || Array.isArray(data) || !Array.isArray(data.accounts))
      return null;
    data.accounts = data.accounts.map((a) => ({
      ...a,
      password: a.password ?? demos.find((d) => d.id === a.id)?.password ?? "",
    }));
    return data;
  } catch {
    return null;
  }
}
export function persist(data) {
  localStorage.setItem(
    storageKey,
    JSON.stringify({
      ...data,
      accounts: data.accounts.map((a) => ({
        ...a,
        password: demos.some((d) => d.id === a.id && d.password === a.password)
          ? undefined
          : a.password,
      })),
    }),
  );
}
