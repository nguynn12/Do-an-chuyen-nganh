USE lms_datawarehouse;

CREATE TABLE IF NOT EXISTS dim_attendance_session (
    Attendance_Session_Key INT AUTO_INCREMENT PRIMARY KEY,

    Source_Attendance_Session_ID BIGINT NOT NULL,
    Course_Key INT NOT NULL,

    Session_Date DATE NOT NULL,
    Start_Time TIME NULL,
    End_Time TIME NULL,
    Session_Name VARCHAR(255) NULL,
    Session_Number INT NULL,

    UNIQUE KEY uq_source_attendance_session (
        Source_Attendance_Session_ID
    )
);