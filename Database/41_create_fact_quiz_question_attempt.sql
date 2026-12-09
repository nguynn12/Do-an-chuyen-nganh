-- ============================================================
-- 41_create_fact_quiz_question_attempt.sql
-- TẠO BẢNG FACT ĐỘC LẬP PHÂN TÍCH CÂU HỎI QUIZ TRÊN DATA WAREHOUSE
-- Zero Breaking Changes: Không sửa bất kỳ bảng cũ nào
-- ============================================================

USE lms_datawarehouse;

CREATE TABLE IF NOT EXISTS Fact_Quiz_Question_Attempt (
    Quiz_Attempt_Key BIGINT AUTO_INCREMENT PRIMARY KEY,

    Source_Attempt_ID BIGINT NOT NULL UNIQUE,

    User_Key INT NOT NULL,
    Course_Key INT NOT NULL,
    Activity_Key INT NOT NULL,
    Date_Key INT NULL,

    Question_Number SMALLINT NOT NULL,
    Topic_Tag VARCHAR(100) NOT NULL,
    Question_Text TEXT NOT NULL,

    Student_Answer TEXT NULL,
    Correct_Answer TEXT NOT NULL,

    Attempt_Status VARCHAR(20) NOT NULL,

    Earned_Mark DECIMAL(5,2) NOT NULL DEFAULT 0.00,
    Max_Mark DECIMAL(5,2) NOT NULL DEFAULT 0.50,

    Short_Explanation TEXT NULL,

    -- Composite Indexes tối ưu cho truy vấn phân hệ Sinh viên
    INDEX idx_fqqa_user_course (User_Key, Course_Key),
    INDEX idx_fqqa_user_course_status (User_Key, Course_Key, Attempt_Status),
    INDEX idx_fqqa_user_course_topic (User_Key, Course_Key, Topic_Tag),
    INDEX idx_fqqa_activity (Activity_Key),
    INDEX idx_fqqa_date (Date_Key),

    CONSTRAINT fk_fqqa_user
        FOREIGN KEY (User_Key)
        REFERENCES Dim_User(User_Key),

    CONSTRAINT fk_fqqa_course
        FOREIGN KEY (Course_Key)
        REFERENCES Dim_Course(Course_Key),

    CONSTRAINT fk_fqqa_activity
        FOREIGN KEY (Activity_Key)
        REFERENCES Dim_Activity(Activity_Key),

    CONSTRAINT fk_fqqa_date
        FOREIGN KEY (Date_Key)
        REFERENCES Dim_Date(Date_Key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================================
-- KIỂM TRA CẤU TRÚC & INDEX
-- ============================================================

SHOW CREATE TABLE Fact_Quiz_Question_Attempt;
SHOW INDEX FROM Fact_Quiz_Question_Attempt;
