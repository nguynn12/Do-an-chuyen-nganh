-- ==============================================================================
-- MIGRATION SCRIPT 34: CREATE AI DASHBOARD STUDIO PERSISTENCE TABLES
-- Dự án: Hệ thống LMS Đại học Đà Lạt - Task 03C.2
-- Phục vụ: Lưu trữ vĩnh viễn Dashboard, Danh sách biểu đồ đã chọn & Nguồn dữ liệu Excel/CSV
-- ==============================================================================

-- 1. Bảng lưu trữ nguồn dữ liệu tệp (Excel/CSV) bền vững, thay thế RAM cache 1 giờ
CREATE TABLE IF NOT EXISTS app_ai_dashboard_source (
  Source_ID VARCHAR(100) NOT NULL PRIMARY KEY,
  User_Key INT NOT NULL,
  Teacher_Moodle_ID INT NOT NULL,
  Source_Type VARCHAR(50) NOT NULL DEFAULT 'file_excel',
  File_Name VARCHAR(255) NOT NULL,
  Mime_Type VARCHAR(100) NULL,
  Total_Rows INT DEFAULT 0,
  Total_Columns INT DEFAULT 0,
  Columns_Meta JSON NOT NULL,
  Rows_Data LONGTEXT NOT NULL,
  Created_At TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  Updated_At TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_source_user (User_Key),
  INDEX idx_source_teacher (Teacher_Moodle_ID),
  CONSTRAINT fk_dashboard_source_user FOREIGN KEY (User_Key) REFERENCES dim_user(User_Key) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Bảng lưu thông tin Dashboard chính của Giảng viên
CREATE TABLE IF NOT EXISTS app_ai_dashboard (
  Dashboard_ID INT AUTO_INCREMENT PRIMARY KEY,
  User_Key INT NOT NULL,
  Teacher_Moodle_ID INT NOT NULL,
  Title VARCHAR(255) NOT NULL,
  Description TEXT NULL,
  Source_Type VARCHAR(50) NOT NULL DEFAULT 'file_excel',
  Source_ID VARCHAR(100) NOT NULL,
  Course_Key INT NULL,
  Status VARCHAR(50) NOT NULL DEFAULT 'active',
  Chart_Count INT NOT NULL DEFAULT 0,
  Metadata_Json JSON NULL,
  Created_At TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  Updated_At TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_dashboard_user (User_Key),
  INDEX idx_dashboard_teacher (Teacher_Moodle_ID),
  INDEX idx_dashboard_course (Course_Key),
  CONSTRAINT fk_dashboard_user FOREIGN KEY (User_Key) REFERENCES dim_user(User_Key) ON DELETE CASCADE,
  CONSTRAINT fk_dashboard_course FOREIGN KEY (Course_Key) REFERENCES dim_course(Course_Key) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Bảng lưu cấu hình các biểu đồ được Giảng viên chọn trong Dashboard
CREATE TABLE IF NOT EXISTS app_ai_dashboard_chart (
  Chart_ID INT AUTO_INCREMENT PRIMARY KEY,
  Dashboard_ID INT NOT NULL,
  Client_Chart_ID VARCHAR(100) NOT NULL,
  Chart_Type VARCHAR(50) NOT NULL,
  Title VARCHAR(255) NOT NULL,
  Description TEXT NULL,
  X_Axis VARCHAR(100) NULL,
  Y_Axis VARCHAR(100) NULL,
  Aggregation VARCHAR(50) NOT NULL DEFAULT 'AVG',
  Filter_Rule VARCHAR(50) NOT NULL DEFAULT 'none',
  Reasoning TEXT NULL,
  Sort_Order INT NOT NULL DEFAULT 0,
  Layout_Config JSON NULL,
  Created_At TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  Updated_At TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_chart_dashboard (Dashboard_ID, Sort_Order),
  CONSTRAINT fk_chart_dashboard FOREIGN KEY (Dashboard_ID) REFERENCES app_ai_dashboard(Dashboard_ID) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
