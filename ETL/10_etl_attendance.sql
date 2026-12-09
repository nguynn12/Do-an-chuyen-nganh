-- =========================================================
-- FILE 22: ETL ATTENDANCE
-- =========================================================
-- Mục đích:
--   Đồng bộ dữ liệu điểm danh từ Moodle Source
--   sang Data Warehouse.
--
-- SOURCE:
--   lms_moodle_source.mdl_local_attendance_session
--   lms_moodle_source.mdl_local_attendance
--
-- TARGET:
--   lms_datawarehouse.dim_attendance_session
--   lms_datawarehouse.fact_attendance
--
-- NGUYÊN TẮC:
--   - Chỉ INSERT dữ liệu còn thiếu
--   - Không UPDATE dữ liệu cũ
--   - Không DELETE dữ liệu cũ
--   - Có thể chạy lại mà không tạo dữ liệu trùng
-- =========================================================

USE lms_datawarehouse;


-- =========================================================
-- 1. ETL DIM_ATTENDANCE_SESSION
-- =========================================================

INSERT INTO dim_attendance_session
(
    Source_Attendance_Session_ID,
    Course_Key,
    Session_Date,
    Start_Time,
    End_Time,
    Session_Name,
    Session_Number
)
SELECT
    src.Attendance_Session_ID,
    dc.Course_Key,
    src.Session_Date,
    src.Start_Time,
    src.End_Time,
    src.Session_Name,
    src.Session_Number

FROM lms_moodle_source.mdl_local_attendance_session src

INNER JOIN lms_datawarehouse.dim_course dc
    ON dc.Moodle_Course_ID = src.Course_ID

WHERE NOT EXISTS
(
    SELECT 1
    FROM lms_datawarehouse.dim_attendance_session das
    WHERE das.Source_Attendance_Session_ID =
          src.Attendance_Session_ID
);


-- =========================================================
-- 2. ETL FACT_ATTENDANCE
-- =========================================================

INSERT INTO fact_attendance
(
    Attendance_Session_Key,
    User_Key,
    Course_Key,
    Attendance_Status,
    Check_In_Time,
    Note
)
SELECT
    das.Attendance_Session_Key,
    du.User_Key,
    dc.Course_Key,
    src.Attendance_Status,
    src.Check_In_Time,
    src.Note

FROM lms_moodle_source.mdl_local_attendance src

INNER JOIN lms_moodle_source.mdl_local_attendance_session sess
    ON sess.Attendance_Session_ID =
       src.Attendance_Session_ID

INNER JOIN lms_datawarehouse.dim_attendance_session das
    ON das.Source_Attendance_Session_ID =
       sess.Attendance_Session_ID

INNER JOIN lms_datawarehouse.dim_user du
    ON du.Moodle_User_ID =
       src.User_ID

INNER JOIN lms_datawarehouse.dim_course dc
    ON dc.Moodle_Course_ID =
       sess.Course_ID

WHERE NOT EXISTS
(
    SELECT 1
    FROM lms_datawarehouse.fact_attendance fa
    WHERE fa.Attendance_Session_Key =
          das.Attendance_Session_Key

      AND fa.User_Key =
          du.User_Key
);


-- =========================================================
-- 3. KIỂM TRA SỐ BUỔI ĐIỂM DANH
-- =========================================================

SELECT
    COUNT(*) AS SoBuoiDiemDanh
FROM dim_attendance_session;


-- =========================================================
-- 4. KIỂM TRA SỐ DÒNG ĐIỂM DANH
-- =========================================================

SELECT
    COUNT(*) AS SoDongDiemDanh
FROM fact_attendance;


-- =========================================================
-- 5. KIỂM TRA SỐ BUỔI THEO MÔN
-- =========================================================

SELECT
    dc.Moodle_Course_ID AS Course_ID,
    dc.Course_Code,
    dc.Course_Name,
    COUNT(*) AS SoBuoiDiemDanh

FROM dim_attendance_session das

INNER JOIN dim_course dc
    ON dc.Course_Key = das.Course_Key

GROUP BY
    dc.Moodle_Course_ID,
    dc.Course_Code,
    dc.Course_Name

ORDER BY
    dc.Moodle_Course_ID;


-- =========================================================
-- 6. KIỂM TRA TRẠNG THÁI ĐIỂM DANH
-- =========================================================

SELECT
    dc.Moodle_Course_ID AS Course_ID,
    dc.Course_Code,
    fa.Attendance_Status,
    COUNT(*) AS SoLuong

FROM fact_attendance fa

INNER JOIN dim_course dc
    ON dc.Course_Key = fa.Course_Key

GROUP BY
    dc.Moodle_Course_ID,
    dc.Course_Code,
    fa.Attendance_Status

ORDER BY
    dc.Moodle_Course_ID,
    fa.Attendance_Status;