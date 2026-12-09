# MySQL cho dashboard LMS

Để khôi phục dữ liệu hiện có, đặt bản sao lưu MySQL đầy đủ của các database ứng dụng sử dụng vào `docker/mysql/init/01-restore.sql` trước lần khởi động đầu tiên. Bản sao lưu nhiều database cần chứa lệnh CREATE DATABASE và USE tương ứng. Thư mục này được Git bỏ qua để dữ liệu sinh viên chỉ nằm trên máy. Khi không có bản sao lưu, MySQL khởi tạo database lms_datawarehouse trống.

Từ thư mục gốc của dự án, chạy trong PowerShell:

```powershell
$env:MYSQL_ROOT_PASSWORD = [System.Net.NetworkCredential]::new('', (Read-Host 'Mật khẩu MySQL Docker' -AsSecureString)).Password
docker compose up -d
docker compose logs mysql
```

Trong backend/.env, đặt DB_HOST=127.0.0.1, DB_PORT=3307, DB_USER=root, DB_NAME=lms_datawarehouse và DB_PASSWORD bằng mật khẩu vừa nhập. Khởi động lại backend sau khi MySQL nạp xong dữ liệu.

Volume mysql_data giữ dữ liệu giữa các lần chạy. MySQL chỉ chạy các tệp khởi tạo khi volume còn trống.
