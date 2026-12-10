USE lms_datawarehouse;

-- ============================================================
-- QUIZ & QUESTION ANALYTICS DATA WAREHOUSE
-- Chỉ tạo object mới, không sửa/xóa object hiện có
-- ============================================================


-- ============================================================
-- 1. DIM QUIZ
-- ============================================================

CREATE TABLE IF NOT EXISTS dim_quiz
(
    Quiz_Key INT NOT NULL AUTO_INCREMENT,

    Source_Quiz_ID BIGINT NOT NULL,

    Course_Key INT NOT NULL,

    Quiz_Name VARCHAR(255) NOT NULL,

    Max_Grade DECIMAL(10,2) NULL,

    Time_Close BIGINT NULL,

    PRIMARY KEY (Quiz_Key),

    UNIQUE KEY uq_dim_quiz_source
        (Source_Quiz_ID),

    KEY idx_dim_quiz_course
        (Course_Key),

    CONSTRAINT fk_dim_quiz_course
        FOREIGN KEY (Course_Key)
        REFERENCES dim_course(Course_Key)
);


-- ============================================================
-- 2. DIM QUESTION
-- ============================================================

CREATE TABLE IF NOT EXISTS dim_question
(
    Question_Key INT NOT NULL AUTO_INCREMENT,

    Source_Question_ID BIGINT NOT NULL,

    Quiz_Key INT NOT NULL,

    Question_Number INT NOT NULL,

    Question_Name VARCHAR(255) NOT NULL,

    Question_Text TEXT NULL,

    Knowledge_Topic VARCHAR(255) NULL,

    Difficulty VARCHAR(50) NULL,

    Default_Mark DECIMAL(10,2) NULL,

    PRIMARY KEY (Question_Key),

    UNIQUE KEY uq_dim_question_source
        (Source_Question_ID),

    KEY idx_dim_question_quiz
        (Quiz_Key),

    KEY idx_dim_question_topic
        (Knowledge_Topic),

    CONSTRAINT fk_dim_question_quiz
        FOREIGN KEY (Quiz_Key)
        REFERENCES dim_quiz(Quiz_Key)
);


-- ============================================================
-- 3. FACT QUESTION ATTEMPT
-- ============================================================

CREATE TABLE IF NOT EXISTS fact_question_attempt
(
    Question_Attempt_Key BIGINT NOT NULL AUTO_INCREMENT,

    Source_Question_Attempt_ID BIGINT NOT NULL,

    Source_Quiz_Attempt_ID BIGINT NOT NULL,

    User_Key INT NOT NULL,

    Course_Key INT NOT NULL,

    Quiz_Key INT NOT NULL,

    Question_Key INT NOT NULL,

    Selected_Answer_ID BIGINT NULL,

    Selected_Answer VARCHAR(1000) NULL,

    Correct_Answer_ID BIGINT NULL,

    Correct_Answer VARCHAR(1000) NULL,

    Is_Correct TINYINT(1) NOT NULL DEFAULT 0,

    Mark DECIMAL(10,2) NOT NULL DEFAULT 0,

    Response_Time_Seconds INT NULL,

    Attempt_Number INT NULL,

    Quiz_Score DECIMAL(10,2) NULL,

    Attempt_Start DATETIME NULL,

    Attempt_Finish DATETIME NULL,

    PRIMARY KEY (Question_Attempt_Key),

    UNIQUE KEY uq_fact_question_attempt_source
        (Source_Question_Attempt_ID),

    KEY idx_fqa_user
        (User_Key),

    KEY idx_fqa_course
        (Course_Key),

    KEY idx_fqa_quiz
        (Quiz_Key),

    KEY idx_fqa_question
        (Question_Key),

    KEY idx_fqa_correct
        (Is_Correct),

    CONSTRAINT fk_fqa_user
        FOREIGN KEY (User_Key)
        REFERENCES dim_user(User_Key),

    CONSTRAINT fk_fqa_course
        FOREIGN KEY (Course_Key)
        REFERENCES dim_course(Course_Key),

    CONSTRAINT fk_fqa_quiz
        FOREIGN KEY (Quiz_Key)
        REFERENCES dim_quiz(Quiz_Key),

    CONSTRAINT fk_fqa_question
        FOREIGN KEY (Question_Key)
        REFERENCES dim_question(Question_Key)
);


-- ============================================================
-- 4. ETL DIM QUIZ
-- Moodle Source -> Data Warehouse
-- ============================================================
