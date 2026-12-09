-- ============================================================
-- 10_etl_fact_quiz_question_attempt.sql
-- ETL: Moodle Source -> Fact_Quiz_Question_Attempt (Idempotent)
-- ============================================================

USE lms_datawarehouse;

SET SQL_SAFE_UPDATES = 0;


-- ============================================================
-- 1. TẠO BẢNG STAGING TẠM
-- Grain: 1 dòng = 1 câu trả lời của 1 sinh viên trong 1 bài Quiz
-- ============================================================

DROP TEMPORARY TABLE IF EXISTS tmp_fact_quiz_question_attempt;

CREATE TEMPORARY TABLE tmp_fact_quiz_question_attempt AS
SELECT
    qa.id AS Source_Attempt_ID,

    du.User_Key,
    dc.Course_Key,
    da.Activity_Key,
    dd.Date_Key,

    qa.question_number AS Question_Number,
    q.topic_tag AS Topic_Tag,
    q.question_text AS Question_Text,

    qa.student_answer AS Student_Answer,
    q.correct_answer AS Correct_Answer,

    qa.attempt_status AS Attempt_Status,
    qa.earned_mark AS Earned_Mark,
    qa.max_mark AS Max_Mark,

    q.short_explanation AS Short_Explanation

FROM lms_moodle_source.mdl_question_attempt_sim qa

INNER JOIN lms_moodle_source.mdl_question_sim q
    ON q.id = qa.question_id

INNER JOIN lms_moodle_source.mdl_quiz mq
    ON mq.id = qa.quiz_id

INNER JOIN lms_moodle_source.mdl_modules m
    ON m.name = 'quiz'

INNER JOIN lms_moodle_source.mdl_course_modules cm
    ON cm.course = mq.course
   AND cm.module = m.id
   AND cm.instance = mq.id

INNER JOIN Dim_User du
    ON du.Moodle_User_ID = qa.userid

INNER JOIN Dim_Course dc
    ON dc.Moodle_Course_ID = mq.course

INNER JOIN Dim_Activity da
    ON da.Moodle_Module_ID = cm.id
   AND da.Activity_Type = 'quiz'

LEFT JOIN Dim_Date dd
    ON dd.Full_Date =
        CASE
            WHEN qa.timemodified IS NOT NULL AND qa.timemodified > 0
            THEN DATE(FROM_UNIXTIME(qa.timemodified))
            ELSE NULL
        END;


-- ============================================================
-- 2. UPDATE BẢN GHI ĐÃ TỒN TẠI (GIỮ NGUYÊN SURROGATE KEY)
-- Natural Key: Source_Attempt_ID
-- ============================================================

UPDATE Fact_Quiz_Question_Attempt f
INNER JOIN tmp_fact_quiz_question_attempt t
    ON f.Source_Attempt_ID = t.Source_Attempt_ID
SET
    f.User_Key = t.User_Key,
    f.Course_Key = t.Course_Key,
    f.Activity_Key = t.Activity_Key,
    f.Date_Key = t.Date_Key,
    f.Question_Number = t.Question_Number,
    f.Topic_Tag = t.Topic_Tag,
    f.Question_Text = t.Question_Text,
    f.Student_Answer = t.Student_Answer,
    f.Correct_Answer = t.Correct_Answer,
    f.Attempt_Status = t.Attempt_Status,
    f.Earned_Mark = t.Earned_Mark,
    f.Max_Mark = t.Max_Mark,
    f.Short_Explanation = t.Short_Explanation;


-- ============================================================
-- 3. INSERT BẢN GHI MỚI
-- ============================================================

INSERT INTO Fact_Quiz_Question_Attempt
(
    Source_Attempt_ID,
    User_Key,
    Course_Key,
    Activity_Key,
    Date_Key,
    Question_Number,
    Topic_Tag,
    Question_Text,
    Student_Answer,
    Correct_Answer,
    Attempt_Status,
    Earned_Mark,
    Max_Mark,
    Short_Explanation
)
SELECT
    t.Source_Attempt_ID,
    t.User_Key,
    t.Course_Key,
    t.Activity_Key,
    t.Date_Key,
    t.Question_Number,
    t.Topic_Tag,
    t.Question_Text,
    t.Student_Answer,
    t.Correct_Answer,
    t.Attempt_Status,
    t.Earned_Mark,
    t.Max_Mark,
    t.Short_Explanation
FROM tmp_fact_quiz_question_attempt t
LEFT JOIN Fact_Quiz_Question_Attempt f
    ON f.Source_Attempt_ID = t.Source_Attempt_ID
WHERE f.Quiz_Attempt_Key IS NULL;

SET SQL_SAFE_UPDATES = 1;


-- ============================================================
-- 4. KIỂM TRA TỔNG QUAN & PHÂN BỐ TRẠNG THÁI
-- ============================================================

SELECT
    COUNT(*) AS Total_Question_Attempts,
    COUNT(DISTINCT CONCAT(User_Key, '-', Activity_Key)) AS Total_Quiz_Sessions
FROM Fact_Quiz_Question_Attempt;

SELECT
    Attempt_Status,
    COUNT(*) AS Total_Count
FROM Fact_Quiz_Question_Attempt
GROUP BY Attempt_Status
ORDER BY Attempt_Status;


-- ============================================================
-- 5. ĐỐI SOÁT KHỚP ĐIỂM 100% VỚI Fact_Course_Grade (24 LƯỢT THI)
-- Yêu cầu: Diff_Grade = 0.0000 trên toàn bộ 24/24 lượt thi
-- ============================================================

SELECT
    du.Moodle_User_ID,
    du.Full_Name,
    dc.Course_Code,
    da.Activity_Name,
    COUNT(fq.Quiz_Attempt_Key) AS Total_Questions,
    SUM(CASE WHEN fq.Attempt_Status = 'Correct' THEN 1 ELSE 0 END) AS Correct_Cnt,
    SUM(CASE WHEN fq.Attempt_Status = 'Partial' THEN 1 ELSE 0 END) AS Partial_Cnt,
    SUM(CASE WHEN fq.Attempt_Status = 'Wrong' THEN 1 ELSE 0 END) AS Wrong_Cnt,
    SUM(CASE WHEN fq.Attempt_Status = 'Skipped' THEN 1 ELSE 0 END) AS Skipped_Cnt,
    ROUND(SUM(fq.Earned_Mark), 4) AS Sum_Earned_Mark,
    ROUND(fcg.Grade, 4) AS Fact_Course_Grade_Score,
    ROUND(SUM(fq.Earned_Mark) - fcg.Grade, 4) AS Diff_Grade
FROM Fact_Quiz_Question_Attempt fq
INNER JOIN Dim_User du
    ON du.User_Key = fq.User_Key
INNER JOIN Dim_Course dc
    ON dc.Course_Key = fq.Course_Key
INNER JOIN Dim_Activity da
    ON da.Activity_Key = fq.Activity_Key
INNER JOIN Fact_Course_Grade fcg
    ON fcg.User_Key = fq.User_Key
   AND fcg.Course_Key = fq.Course_Key
   AND fcg.Activity_Key = fq.Activity_Key
GROUP BY
    du.Moodle_User_ID,
    du.Full_Name,
    dc.Course_Code,
    da.Activity_Name,
    fcg.Grade
ORDER BY
    dc.Course_Code,
    du.Moodle_User_ID;
