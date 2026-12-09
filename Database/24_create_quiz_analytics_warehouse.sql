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

INSERT INTO dim_quiz
(
    Source_Quiz_ID,
    Course_Key,
    Quiz_Name,
    Max_Grade,
    Time_Close
)
SELECT
    q.id,
    dc.Course_Key,
    q.name,
    q.grade,
    q.timeclose

FROM lms_moodle_source.mdl_quiz q

JOIN dim_course dc
    ON dc.Moodle_Course_ID = q.course

WHERE q.id IN (3001, 3002, 3003, 3004)

AND NOT EXISTS
(
    SELECT 1
    FROM dim_quiz dq
    WHERE dq.Source_Quiz_ID = q.id
);


-- ============================================================
-- 5. ETL DIM QUESTION
-- ============================================================

INSERT INTO dim_question
(
    Source_Question_ID,
    Quiz_Key,
    Question_Number,
    Question_Name,
    Question_Text,
    Knowledge_Topic,
    Difficulty,
    Default_Mark
)
SELECT
    q.id,
    dq.Quiz_Key,
    q.question_number,
    q.name,
    q.questiontext,
    q.knowledge_topic,
    q.difficulty,
    q.defaultmark

FROM lms_moodle_source.mdl_question q

JOIN dim_quiz dq
    ON dq.Source_Quiz_ID = q.quizid

WHERE NOT EXISTS
(
    SELECT 1
    FROM dim_question dquestion
    WHERE dquestion.Source_Question_ID = q.id
);


-- ============================================================
-- 6. ETL FACT QUESTION ATTEMPT
-- ============================================================

INSERT INTO fact_question_attempt
(
    Source_Question_Attempt_ID,
    Source_Quiz_Attempt_ID,

    User_Key,
    Course_Key,
    Quiz_Key,
    Question_Key,

    Selected_Answer_ID,
    Selected_Answer,

    Correct_Answer_ID,
    Correct_Answer,

    Is_Correct,
    Mark,
    Response_Time_Seconds,

    Attempt_Number,
    Quiz_Score,

    Attempt_Start,
    Attempt_Finish
)

SELECT
    qat.id,
    qa.id,

    du.User_Key,
    dc.Course_Key,
    dq.Quiz_Key,
    dquestion.Question_Key,

    qat.selected_answer_id,

    selected_answer.answer,

    correct_answer.id,

    correct_answer.answer,

    qat.is_correct,
    qat.mark,
    qat.response_time_seconds,

    qa.attempt,
    qa.sumgrades,

    FROM_UNIXTIME(qa.timestart),
    FROM_UNIXTIME(qa.timefinish)

FROM lms_moodle_source.mdl_question_attempts qat

JOIN lms_moodle_source.mdl_quiz_attempts qa
    ON qa.id = qat.quiz_attempt_id

JOIN lms_moodle_source.mdl_quiz q
    ON q.id = qa.quiz

JOIN dim_user du
    ON du.Moodle_User_ID = qa.userid

JOIN dim_course dc
    ON dc.Moodle_Course_ID = q.course

JOIN dim_quiz dq
    ON dq.Source_Quiz_ID = qa.quiz

JOIN dim_question dquestion
    ON dquestion.Source_Question_ID = qat.questionid

LEFT JOIN lms_moodle_source.mdl_question_answers selected_answer
    ON selected_answer.id = qat.selected_answer_id

LEFT JOIN lms_moodle_source.mdl_question_answers correct_answer
    ON correct_answer.questionid = qat.questionid
    AND correct_answer.fraction = 1.00000

WHERE NOT EXISTS
(
    SELECT 1
    FROM fact_question_attempt existing
    WHERE existing.Source_Question_Attempt_ID = qat.id
);


-- ============================================================
-- 7. KIỂM TRA SỐ DÒNG
-- ============================================================

SELECT
    (SELECT COUNT(*) FROM dim_quiz)
        AS So_Quiz,

    (SELECT COUNT(*) FROM dim_question)
        AS So_Cau_Hoi,

    (SELECT COUNT(*) FROM fact_question_attempt)
        AS So_Cau_Tra_Loi;


-- ============================================================
-- 8. KIỂM TRA ĐÚNG / SAI
-- ============================================================

SELECT
    COUNT(*) AS Tong_Cau_Tra_Loi,

    SUM(
        CASE
            WHEN Is_Correct = 1 THEN 1
            ELSE 0
        END
    ) AS So_Cau_Dung,

    SUM(
        CASE
            WHEN Is_Correct = 0 THEN 1
            ELSE 0
        END
    ) AS So_Cau_Sai,

    ROUND(
        100.0 *
        SUM(
            CASE
                WHEN Is_Correct = 1 THEN 1
                ELSE 0
            END
        ) / COUNT(*),
        2
    ) AS Ty_Le_Dung

FROM fact_question_attempt;