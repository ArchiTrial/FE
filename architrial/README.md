# ArchiTrial Platform

Nền tảng thiết kế, mô phỏng và đánh giá kiến trúc phần mềm trực quan (bản mẫu Frontend **React 19 + TypeScript + Vite 8 + Tailwind CSS v4**, dữ liệu demo lưu cục bộ trên `localStorage`).

## Yêu cầu & Chạy dự án

- **Node.js 22** (đã khai báo trong [.mise.toml](.mise.toml))
- **npm** (hoặc **pnpm 10**)

```bash
# Cài đặt phụ thuộc
npm install        # hoặc: pnpm install

# Chạy môi trường phát triển (http://localhost:8443)
npm run dev        # hoặc: pnpm dev

# Build sản phẩm ra thư mục dist/
npm run build      # hoặc: pnpm build

# Xem trước bản build
npm run preview    # hoặc: pnpm preview

# Định dạng mã nguồn
npm run format     # hoặc: pnpm format
```

## Tài khoản demo (trang `/login`)

| Vai trò | Email | Mật khẩu |
|---|---|---|
| Sinh viên | `student@architrial.com` | `Student@123` |
| Giảng viên | `instructor@architrial.com` | `Instructor@123` |
| Quản trị viên | `admin@architrial.com` | `Admin@123` |

> Sinh viên có thể tự đăng ký tài khoản mới ở `/register` (mặc định chưa vào lớp nào — dùng mã OTP 6 số, quét mã QR từ giảng viên hoặc mã cố định ví dụ `SE1845-JOIN` để tham gia lớp).

## Tính năng chính theo vai trò

- **Sinh viên (`/student/*`)**
  - Tham gia lớp bằng **mã OTP 6 số**, **quét mã QR** (camera, tải ảnh, dán link) hoặc mã mời cố định; mở trực tiếp `/student/class/<MÃ_LỚP>` (không dùng `#/`); xem thông báo & bài tập theo đúng lớp tham gia.
  - Quản lý nhóm của tôi (tạo nhóm, chuyển trưởng nhóm, mời bạn chưa có nhóm, duyệt yêu cầu xin vào nhóm, đánh giá thành viên **PeerReview** + biểu đồ radar).
  - Xem chi tiết bài tập 4 tab và bấm **Làm bài** để tạo dự án tự động gắn lớp & bài tập.
  - **Trình thiết kế kiến trúc (`/student/editor`)**: nhiều sheet, thư mục dự án đóng/mở, dock thành phần nổi, mini-toolbar trên từng node (replica, nối, nhân bản, xóa), chuột phải thêm thành phần/tự sắp xếp, focus mode, kiểm tra ràng buộc bài tập, **Bác sĩ kiến trúc**, chạy mô phỏng, báo sự cố (`INC-xxx`), popup **So sánh** và **Nộp bài** (batch 3 bước) ngay trong Editor.
  - Xem điểm/phản hồi, gửi yêu cầu phúc khảo, xem bảng xếp hạng đã công bố (chỉ hiện `Hạng | Nhóm` để bảo vệ quyền riêng tư).
- **Giảng viên (`/instructor/*`)**
  - Cô lập hoàn toàn lớp, nhóm, bài tập, bài nộp, thông báo và bảng xếp hạng theo từng giảng viên (`ownerId`).
  - Quản lý lớp học (`/instructor/class/<MÃ_LỚP>`, nút **Tạo mã** sinh **QR Code + OTP 6 số** có thời hạn/lượt dùng/tải PNG/thu hồi; đổi mã lớp tự động đồng bộ nhóm/bài tập/ranking/SV), quản lý thành viên (CSV, chuyển nhóm), quản lý nhóm.
  - Quản lý bài tập (`Nháp → Chờ duyệt → Đã công bố → Đã đóng / Lưu trữ`), chế độ thời hạn theo **số ngày** (có nút **Bắt đầu**) hoặc tự chọn ngày, sao chép sang lớp khác, kịch bản mẫu từ Admin.
  - **Quản lý Rubric** tách riêng, đồng bộ với bài tập & form chấm điểm.
  - Xét duyệt bài nộp & chấm điểm (lưới thẻ → form chấm cố định), lưu nháp, phản hồi riêng, công bố/điều chỉnh/thu hồi điểm (`gradeVersions`), xác minh bài thi, chia sẻ thiết kế (yêu cầu nhóm đồng ý), **Trợ lý phản hồi AI** (bản nháp duyệt tay).
  - Quản lý bảng xếp hạng tách theo `(lớp | bài tập | loại)` (preview → công bố bất biến, hỗ trợ đồng hạng `TIE`) & báo cáo CSV.
- **Quản trị viên (`/admin/*`)**
  - Tổng quan KPI, biểu đồ 7 ngày, trạng thái dịch vụ & điều hướng kèm bộ lọc.
  - Quản lý người dùng đầy đủ (CRUD, tạo mật khẩu ngẫu nhiên, bulk action, chọn tất cả giữ tick khi mở menu `...`, bàn giao lớp khi khóa/xóa GV, xóa mềm & khôi phục, chặn tự xóa hoặc xóa Admin cuối cùng).
  - Quản lý **Ma trận vai trò & quyền** (3 vai trò cố định: Sinh viên, Giảng viên, Quản trị viên).
  - Quản lý **Danh mục thành phần** (CRUD, import JSON, rollback phiên bản), **Cấu hình mô phỏng & kịch bản mẫu**, **Cấu hình AI** (ẩn API Key, kiểm tra HTTPS, mẫu chỉ dẫn, log sử dụng).
  - **Tình trạng hệ thống** (7 dịch vụ + workers), **Báo cáo sự cố** (`INC-xxx`), **Nhật ký kiểm toán** (chỉ đọc + CSV), **Cài đặt hệ thống** (tên/logo, bảo trì, chính sách mật khẩu/2FA/phiên, sao lưu & khôi phục trọn bộ).

## Cấu trúc thư mục

```text
architrial/
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── .mise.toml
└── src/
    ├── main.tsx                    # Điểm khởi chạy ứng dụng
    ├── App.tsx                     # Khung ứng dụng, điều hướng hash, state chung
    ├── vite-env.d.ts
    ├── components/
    │   ├── ui.tsx                  # Component dùng chung (Modal, Table, Tabs, Badge...)
    │   └── DataGrid.tsx            # Bảng dữ liệu, lọc/sắp xếp popover, Flag, Form, CSV (dùng chung 3 vai trò)
    ├── lib/
    │   ├── access.ts               # Vai trò, menu, route guard, xác thực/PBKDF2
    │   ├── api.ts                  # Điểm gắn REST API khi nối Backend
    │   ├── model.ts                # Dữ liệu khởi tạo, RBAC policy, localStorage, audit
    │   ├── report.ts               # Xuất báo cáo PDF/in
    │   └── simulate.ts             # Mô phỏng xấp xỉ cho prototype (mock)
    ├── styles/
    │   └── index.css               # Design tokens & style toàn cục (sáng/tối)
    └── features/
        ├── public/                 # Landing, Login, Register, Reset password
        ├── account/                # Hồ sơ cá nhân, cài đặt tài khoản, menu
        ├── editor/
        │   ├── Editor.tsx          # Canvas thiết kế kiến trúc nhiều sheet
        │   ├── EditorPanels.tsx    # Kiểm tra, Kết quả, Báo cáo, Tạo sheet
        │   ├── editorData.ts       # Template, ước tính Erlang-C (mock), Bác sĩ kiến trúc
        │   └── editor.css
        ├── student/                # Chức năng riêng Sinh viên
        │   ├── Projects.tsx        # Dự án cá nhân & chuyển đổi sơ đồ
        │   └── PeerReview.tsx      # Đánh giá thành viên & biểu đồ radar
        ├── instructor/             # Chức năng riêng Giảng viên
        │   ├── TeacherHome.tsx     # Tổng quan giảng dạy
        │   ├── Classes.tsx         # Quản lý lớp học
        │   ├── Students.tsx        # Quản lý sinh viên lớp (CSV, chuyển nhóm)
        │   ├── Cohort.tsx          # Lưới xét duyệt & mở chấm bài nộp
        │   ├── Rubrics.tsx         # Quản lý Rubric tách riêng
        │   └── Reports.tsx         # Báo cáo & xuất CSV
        ├── classroom/              # Nghiệp vụ dùng chung SV & GV
        │   ├── Pages.tsx           # Điều phối màn hình lớp/nhóm/bài tập
        │   ├── Assignments.tsx     # CRUD bài tập (GV) & chi tiết 4 tab (SV/GV)
        │   ├── Groups.tsx          # Quản lý nhóm & yêu cầu tham gia
        │   ├── SubmissionFlow.tsx  # Chính sách nộp bài, chỉnh sửa, phúc khảo
        │   ├── Review.tsx          # Popup nộp batch (SV) & chấm điểm / AI (GV)
        │   ├── Extras.tsx          # Thông báo lớp & bảng xếp hạng
        │   ├── Inbox.tsx           # Hộp thư thông báo
        │   ├── Analytics.tsx       # Biểu đồ phân tích lượt chạy
        │   ├── SimRuns.tsx         # Danh sách & so sánh lượt mô phỏng
        │   ├── Versions.tsx        # Lịch sử phiên bản thiết kế
        │   └── records.tsx         # Tách dữ liệu theo bài tập & sơ đồ SVG
        └── admin/                  # Chức năng riêng Quản trị viên
            ├── Admin.tsx           # Điều phối trang Admin
            ├── Dashboard.tsx       # KPI, biểu đồ 7 ngày & sức khỏe dịch vụ
            ├── Users.tsx           # CRUD người dùng, bulk action, bàn giao lớp
            ├── Roles.tsx           # Vai trò hệ thống & ma trận phân quyền
            ├── Config.tsx          # Cấu hình mô phỏng, AI, cài đặt & sao lưu
            ├── Collection.tsx      # CRUD danh mục, kịch bản, nhà cung cấp & mẫu AI
            ├── configSchemas.ts    # Schema & validation cấu hình Admin
            ├── Reports.tsx         # Báo cáo sự cố (INC-xxx)
            ├── Logs.tsx            # Nhật ký kiểm toán (chỉ đọc + CSV)
            ├── Health.tsx          # Tình trạng hệ thống & simulation workers
            └── admin.css
```

## Lưu trữ & Chuẩn bị nối Backend

- **Toàn bộ định tuyến dùng History API sạch** (`/student/class`, `/student/class/SE1845`, `/instructor/class`, `/admin/users`… — tự chuyển đổi link cũ dạng `#/...`). Khi triển khai production (Nginx/Vercel/Spring Boot), cần cấu hình SPA fallback rewrite về `/index.html`.
- Toàn bộ dữ liệu hiện tại được lưu ở trình duyệt dưới khóa `architrial.platform.v1` (`localStorage`). Muốn đặt lại dữ liệu mẫu, xóa khóa này trong DevTools → Application → Local Storage rồi tải lại trang.
- Điểm gắn API tập trung nằm tại [src/lib/api.ts](src/lib/api.ts).
- Các phần **mock chỉ dùng cho bản demo** (dữ liệu seed, mảng legacy `members`, tham chiếu chỉ số `n.k`, bộ mô phỏng xấp xỉ và giới hạn `120s`) đều đã được đánh dấu bằng comment `// TODO(BE): ...` trong `src/` để dễ thay thế khi tích hợp **Spring Boot + FastAPI/SimPy + PostgreSQL**.
