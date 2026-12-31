# ArchiTrial

Nền tảng thiết kế và mô phỏng kiến trúc phần mềm (bản mẫu React + Vite + Tailwind CSS v4).

## Chạy dự án

Cần Node.js 22 và pnpm 10.

```bash
pnpm install
pnpm dev        # mở http://localhost:8443
pnpm build      # xuất bản ra thư mục dist/
```

Tài khoản mẫu có sẵn ở trang Đăng nhập.

## Cấu trúc thư mục

```
architrial/
├── index.html
├── src/
│   ├── main.tsx              điểm khởi chạy
│   ├── App.tsx               khung ứng dụng, điều hướng, trạng thái chung
│   ├── components/           thành phần giao diện dùng chung
│   ├── lib/                  vai trò, phân quyền, dữ liệu mẫu, lưu trữ
│   ├── features/
│   │   ├── public/           trang giới thiệu, đăng nhập, đăng ký
│   │   ├── account/          hồ sơ, cài đặt tài khoản
│   │   ├── editor/           trình thiết kế kiến trúc
│   │   ├── classroom/        lớp, nhóm, bài tập, chấm điểm, phân tích
│   │   └── admin/            trang quản trị
│   └── styles/               CSS toàn cục
├── public/                   tệp tĩnh
└── .figma/make/              cấu hình Figma Make
```
