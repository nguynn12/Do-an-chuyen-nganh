USE lms_moodle_source;

CREATE TABLE IF NOT EXISTS mdl_local_attendance_session (
    Attendance_Session_ID BIGINT AUTO_INCREMENT PRIMARY KEY,
    Course_ID BIGINT NOT NULL,
    Session_Date DATE NOT NULL,
    Start_Time TIME NULL,
    End_Time TIME NULL,
    Session_Name VARCHAR(255) NULL,
    Session_Number INT NULL,
    Created_At DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    UNIQUE KEY uq_attendance_session (
        Course_ID,
        Session_Date,
        Session_Number
    )
);
USE lms_moodle_source;

CREATE TABLE IF NOT EXISTS mdl_local_attendance (
    Attendance_ID BIGINT AUTO_INCREMENT PRIMARY KEY,

    Attendance_Session_ID BIGINT NOT NULL,
    User_ID BIGINT NOT NULL,

    Attendance_Status ENUM(
        'present',
        'absent',
        'late',
        'excused',
        'not_marked'
    ) NOT NULL DEFAULT 'not_marked',

    Check_In_Time DATETIME NULL,
    Note VARCHAR(500) NULL,
    Created_At DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    UNIQUE KEY uq_attendance_student (
        Attendance_Session_ID,
        User_ID
    )
);