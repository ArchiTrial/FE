import { names, categories } from "@/lib/model";

const numeric = (k, l, min = 1, max = 100000) => [k, l, "number", min, max];

export const params = [
  numeric("duration", "Thời lượng (s)", 1, 86400),
  numeric("warm", "Khởi động (s)", 0),
  numeric("rate", "Lưu lượng (yêu cầu/s)", 1, 1000000),
  numeric("time", "Thời gian xử lý (ms)", 0),
  numeric("queue", "Sức chứa hàng đợi", 0, 1000000),
];

export const configSchema = [
  ["", "Tham số mặc định"],
  ...params,
  ["", "Bộ máy mô phỏng"],
  ["engine", "Bật bộ máy mô phỏng", "check"],
  numeric("workers", "Số máy xử lý", 1, 64),
  numeric("cpu", "CPU (lõi)", 1, 256),
  numeric("ram", "RAM (GB)", 1, 1024),
  numeric("timeout", "Thời gian chờ (s)", 1, 86400),
  numeric("concurrent", "Số lượt đồng thời", 1, 64),
  numeric("retry", "Số lần thử lại", 0, 10),
];

export const systemSchema = [
  ["", "Thông tin chung"],
  ["platform", "Tên nền tảng"],
  ["logo", "Logo (tên hoặc URL)"],
  ["description", "Mô tả", "area"],
  ["language", "Ngôn ngữ", ["Tiếng Việt", "English"]],
  ["zone", "Múi giờ", ["Asia/Ho_Chi_Minh", "UTC", "Asia/Tokyo"]],
  ["format", "Định dạng", ["dd/MM/yyyy HH:mm", "yyyy-MM-dd HH:mm"]],
  ["", "Chính sách tài khoản"],
  numeric("minLength", "Độ dài tối thiểu · hoa, thường, số", 8, 64),
  numeric("session", "Thời hạn phiên (phút)", 1, 1440),
  numeric("attempts", "Giới hạn đăng nhập sai", 1, 20),
  ["lock", "Khóa 5 phút khi vượt giới hạn", "check"],
  ["registration", "Cho phép đăng ký", "check"],
  ["", "Thông báo"],
  ["email", "Thông báo email", "check"],
  ["notifications", "Thông báo hệ thống", "check"],
  ["maintenanceAlerts", "Thông báo bảo trì", "check"],
  ["", "Bảo mật"],
  ["twoFactor", "Bắt buộc xác thực hai bước", "check"],
  ["single", "Giới hạn một phiên", "check"],
  ["alerts", "Cảnh báo bảo mật", "check"],
  ["", "Bảo trì"],
  ["maintenance", "Chế độ bảo trì", "check"],
  ["message", "Thông báo bảo trì"],
  ["schedule", "Lịch bảo trì", "datetime-local", 0, 0, true],
  ["", "Giới hạn nền tảng"],
  numeric("file", "Dung lượng tệp (MB)", 1, 1024),
  numeric("maxDuration", "Thời lượng tối đa (s)", 1, 86400),
  numeric("maxJobs", "Số lượt đồng thời tối đa", 1, 64),
  numeric("maxCpu", "Hạn mức CPU (lõi)", 1, 256),
  numeric("maxRam", "Hạn mức RAM (GB)", 1, 1024),
];

export const aiSchema = [
  ["enabled", "Bật AI", "check"],
  ["suggestions", "Gợi ý phản hồi", "check"],
  ["review", "Giảng viên duyệt trước khi chia sẻ", "check"],
  ["validation", "Kiểm tra đầu ra", "check"],
  ["safety", "Quy tắc an toàn", "area"],
];

export const catalogSchema = [
  ["name", "Tên thành phần"],
  ["code", "Mã thành phần"],
  ["category", "Danh mục", categories],
  ["icon", "Biểu tượng", names],
  ["color", "Màu mặc định", "color"],
  ["enabled", "Cho phép sử dụng", "check"],
  ["description", "Mô tả", "area"],
  ["", "Thông số mô phỏng"],
  numeric("cap", "Công suất (req/s)"),
  numeric("time", "Thời gian xử lý (ms)", 0),
  numeric("cpu", "CPU (lõi)"),
  numeric("ram", "RAM (GB)"),
  numeric("queue", "Hàng đợi", 0),
  numeric("delay", "Độ trễ (ms)", 0),
  ["rules", "Quy tắc kết nối", "area"],
];

export const providerSchema = [
  ["name", "Nhà cung cấp"],
  ["model", "Mô hình"],
  ["endpoint", "API Endpoint", "url"],
  ["key", "API Key thử nghiệm · bỏ trống để giữ nguyên", "password", 0, 0, true],
  numeric("temperature", "Temperature", 0, 2),
  numeric("tokens", "Token tối đa", 1, 128000),
  numeric("timeout", "Thời gian chờ (s)", 1, 600),
  numeric("retry", "Thử lại", 0, 10),
  ["fallback", "Mô hình dự phòng"],
  ["enabled", "Bật nhà cung cấp", "check"],
];

export const schemas = {
  catalog: catalogSchema,
  scenarios: [["name", "Tên kịch bản"], ...params],
  providers: providerSchema,
  templates: [
    ["name", "Tên mẫu"],
    ["body", "Nội dung chỉ dẫn", "area"],
  ],
};

export const titles = {
  catalog: "thành phần",
  scenarios: "kịch bản",
  providers: "nhà cung cấp",
  templates: "mẫu chỉ dẫn",
};

export function details(schema, data) {
  return schema.filter(([k]) => k && k !== "key").map(([k, l]) => [l, data[k]]);
}

export function validateSim(d, s, fromSystem = false) {
  if (
    ![
      "duration",
      "warm",
      "rate",
      "time",
      "queue",
      "workers",
      "cpu",
      "ram",
      "timeout",
      "concurrent",
      "retry",
    ].every((k) => d[k] === undefined || Number.isFinite(+d[k]))
  )
    return "Giá trị tham số không hợp lệ.";
  if (
    +d.duration <= 0 ||
    +d.rate <= 0 ||
    (d.workers !== undefined && +d.workers < 1) ||
    (d.cpu !== undefined && +d.cpu < 1) ||
    (d.ram !== undefined && +d.ram < 1) ||
    (d.concurrent !== undefined && +d.concurrent < 1)
  )
    return "Thời lượng, lưu lượng, máy xử lý, số lượt, CPU và RAM phải lớn hơn 0.";
  if (+d.warm < 0 || +d.time < 0 || +d.queue < 0 || (d.retry !== undefined && +d.retry < 0))
    return "Khởi động, thời gian xử lý, hàng đợi và thử lại không được âm.";
  if (+d.warm >= +d.duration) return "Thời gian khởi động phải nhỏ hơn thời lượng.";
  if (
    +d.duration > s.maxDuration ||
    +d.concurrent > s.maxJobs ||
    +d.cpu > s.maxCpu ||
    +d.ram > s.maxRam
  )
    return fromSystem
      ? `Không thể hạ hạn mức thấp hơn Cấu hình mô phỏng hiện tại (${d.duration}s, ${d.concurrent} lượt, ${d.cpu} CPU, ${d.ram} GB RAM).`
      : "Vượt giới hạn nền tảng. Kiểm tra thời lượng, số lượt, CPU và RAM.";
  if (+d.concurrent > +d.workers) return "Số lượt đồng thời không được vượt số máy xử lý.";
  if (+d.timeout < +d.duration) return "Thời gian chờ không được ngắn hơn thời lượng.";
  return "";
}

function graphUsesIdx(g, idx) {
  return !!g?.nodes?.some?.((n) => n.k === idx);
}

// TODO(BE): Migrate graph nodes from array index `n.k` to immutable component `id`/`code` when persisting in PostgreSQL.
export function isCatalogUsed(records, idx) {
  return Object.values(records || {}).some((r: any) => {
    if (!r || typeof r !== "object") return false;
    if (Object.values(r).some((g: any) => graphUsesIdx(g, idx))) return true;
    if (
      (r.projects || []).some(
        (p: any) =>
          (p.sheets || []).some((sh: any) => graphUsesIdx(sh.graph, idx)) ||
          Object.values(p.design || {}).some((g: any) => graphUsesIdx(g, idx)),
      )
    )
      return true;
    if (
      (r.snapshots || []).some(
        (s: any) =>
          graphUsesIdx(s?.graph, idx) ||
          (s?.entries || []).some((e: any) => graphUsesIdx(e?.graph, idx)),
      )
    )
      return true;
    return false;
  });
}
