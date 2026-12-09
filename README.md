# Đồ Án Chuyên Ngành - LMS Learning Analytics Platform

Hệ thống phân tích học tập (Learning Analytics) và quản lý LMS dành cho Giảng viên và Sinh viên.

---

## 📁 Cấu trúc thư mục dự án

```text
DoAnChuyenNganh/
├── Backend/                 # Máy chủ API Node.js / Express (Port 3000)
│   ├── .env.example         # File cấu hình môi trường mẫu
│   ├── scripts/seedAuth.js  # Script tạo tài khoản mẫu bcrypt
│   └── src/
│       ├── config/          # Cấu hình kết nối MySQL pool
│       ├── shared/          # API xác thực đăng nhập & test
│       ├── GiangVien/       # Controllers & Routes phân hệ Giảng viên
│       └── SinhVien/        # Controllers & Routes phân hệ Sinh viên
├── Database/                # 16 file SQL DDL & Seed dữ liệu (Moodle source & Data Warehouse)
├── ETL/                     # 9 file SQL ETL nạp dữ liệu vào Data Warehouse
├── Documentation/           # Tài liệu thiết kế & báo cáo đồ án
└── Frontend/
    ├── GiangVien/           # Cổng Giảng viên (React + Vite, Port 5173)
    └── SinhVien/            # Cổng Sinh viên (React + Tailwind v4 + AntD, Port 5174)
```

---

## 🚀 Hướng dẫn cài đặt & Khởi chạy

### 1. Chuẩn bị Cơ sở dữ liệu (MySQL)
1. Chạy các file SQL trong thư mục `Database/` theo thứ tự từ `01` đến `16`.
2. Chạy các file ETL trong thư mục `ETL/` từ `01` đến `09` để đồng bộ dữ liệu vào `lms_datawarehouse`.
3. Chạy `Database/39_student_support_followup.sql` để dùng chức năng **Theo dõi hỗ trợ** trong danh sách cảnh báo sớm. Với cơ sở dữ liệu đang dùng, chỉ cần chạy thêm file này để tạo bảng lưu hồ sơ hỗ trợ.
4. Nếu nâng cấp dữ liệu hiện có, chạy `Database/40_reconcile_draft_submissions.sql` để đồng bộ lại các dòng bài nháp bị đánh dấu đã nộp mà thiếu ngày nộp.

Các phân hệ mở rộng dùng thêm các nhóm tệp SQL sau. Kiểm tra các bảng đã có trước khi chạy tệp tạo bảng hoặc nạp dữ liệu mẫu.

| Phân hệ | Tệp cần kiểm tra khi cài mới |
| --- | --- |
| Điểm danh | `Database/17_create_attendance_source.sql`, `19_create_attendance_warehouse.sql`, dữ liệu nguồn và `ETL/10_etl_attendance.sql` |
| Quiz | `Database/22_create_quiz_analytics_source.sql`, `24_create_quiz_analytics_warehouse.sql` và các tệp dữ liệu quiz liên quan |
| Mô phỏng điểm và nhập điểm | `Database/27_create_teacher_grade_simulator.sql` đến `30_upgrade_teacher_grade_simulator.sql` theo tên, `ETL/11_etl_teacher_grade_simulator.sql` và `Database/35_grade_web_persistence.sql` đến `37_grade_ingestion.sql` |
| Thông báo | `backend/scripts/create_fact_notification.js` và `Database/38_learning_alert_state.sql` |
| AI Studio | `Database/34_create_ai_dashboard_tables.sql` |
| Ngân hàng và đợt giao bài cũ | `Database/31_create_assignment_management.sql`. `ETL/12_sync_assignment_to_dw.sql` chỉ áp dụng khi dùng các bảng nghiệp vụ này. |

### 2. Cài đặt Backend
1. Vào thư mục `Backend`:
   ```powershell
   cd Backend
   npm install
   ```
2. Tạo file `.env` từ `.env.example` và điền mật khẩu MySQL của bạn:
   ```env
   PORT=3000
   DB_HOST=localhost
   DB_PORT=3306
   DB_USER=root
   DB_PASSWORD=your_mysql_password
   DB_NAME=lms_datawarehouse
   ```
3. Tạo tài khoản mẫu cho giảng viên:
   ```powershell
   node scripts/seedAuth.js
   ```
   *Tài khoản mặc định:* `gv_nguyenan` hoặc `gv_tranminhb` | *Mật khẩu:* `123456`

### 3. Cài đặt các cổng Frontend
Từ thư mục gốc hoặc vào từng thư mục để cài đặt:
```powershell
npm --prefix Frontend/GiangVien install
npm --prefix Frontend/SinhVien install
```

---

## 💻 Các lệnh khởi chạy hệ thống

Từ thư mục gốc của dự án, sử dụng các lệnh tiện lợi sau:

| Dịch vụ | Lệnh chạy từ root | Địa chỉ truy cập |
| :--- | :--- | :--- |
| **Backend API** | `npm run dev:backend` | `http://localhost:3000` |
| **Cổng Giảng Viên** | `npm run dev:gv` *(hoặc `npm run dev`)* | `http://localhost:5173` |
| **Cổng Sinh Viên** | `npm run dev:sv` | `http://localhost:5174` |

Mở cổng giảng viên qua `http://localhost:5173` để dùng địa chỉ trả về Microsoft đã đăng ký. Để bật báo cáo phân tích Power BI ở cổng sinh viên, đặt `VITE_STUDENT_ANALYTICS_EMBED_URL` thành đường dẫn nhúng bảo mật `https://app.powerbi.com/reportEmbed?reportId=...` trong cấu hình của cổng sinh viên. Quyền xem được quản lý trong Power BI.

Khi triển khai ngoài máy phát triển, chuyển tiếp `/api` đến backend hoặc đặt `VITE_API_URL` thành địa chỉ API đầy đủ. Đặt `SESSION_SECRET` riêng cho môi trường production. AI Studio mặc định lưu dự án vào thư mục `powerbi/` của đồ án. Có thể đặt `POWERBI_OUTPUT_DIR` trong cấu hình backend để dùng thư mục khác.

### Cổng LMS chung với dữ liệu Sinh viên pilot

- Chạy ứng dụng Giảng viên ở `http://localhost:5173` và ứng dụng Sinh viên với `npm run dev:sv -- --port 5274`. Mở `http://localhost:5173/dang-nhap` để chọn vai trò.
- Khi đã có hai schema `lms_warehouse_pilot` và `lms_moodle_pilot`, chạy `node backend/scripts/startPilotStudentApi.mjs` để bật API Sinh viên trên cổng 3296. Proxy có thể đổi qua `LMS_STUDENT_API_PROXY_TARGET` và `LMS_STUDENT_WEB_PROXY_TARGET`.
- Chạy `node backend/scripts/provisionPilotStudents.mjs` bằng tài khoản quản trị local để tạo mã kích hoạt cho các hồ sơ chưa có tài khoản. Danh sách mật khẩu tạm được lưu mã hóa bằng Windows DPAPI trong `.lms-private/`. Sinh viên phải đặt mật khẩu mới trước khi nhận phiên đăng nhập.
