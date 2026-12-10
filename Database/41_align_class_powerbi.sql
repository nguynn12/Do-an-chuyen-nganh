-- Shared inputs for the web class assessment and the Power BI class report.
CREATE OR REPLACE SQL SECURITY INVOKER VIEW lms_datawarehouse.web_class_assignment AS
SELECT assignment_rows.*,
       CASE
           WHEN Source_Status = 'submitted' AND Is_Graded = 1 THEN 'graded'
           WHEN Source_Status = 'submitted' THEN 'pending'
           WHEN Source_Status IS NOT NULL AND Source_Status NOT IN ('new', 'draft') THEN 'missing'
           WHEN Deadline > 0 AND Deadline >= UNIX_TIMESTAMP() THEN 'upcoming'
           WHEN Is_Overdue = 1 THEN 'overdue'
           ELSE 'missing'
       END AS Web_Status,
       CASE
           WHEN Source_Status = 'submitted' AND (COALESCE(Deadline, 0) <= 0 OR COALESCE(Submitted_At, 0) <= 0) THEN 'undated'
           WHEN Source_Status = 'submitted' AND Is_Late = 1 THEN 'late'
           WHEN Source_Status = 'submitted' THEN 'ontime'
           WHEN (Source_Status IS NULL OR Source_Status IN ('new', 'draft'))
               AND Deadline > 0 AND (Deadline >= UNIX_TIMESTAMP() OR Is_Overdue = 1) THEN 'unsubmitted'
           ELSE 'missing'
       END AS Web_Submission_Group
FROM (
SELECT DISTINCT e.Course_Key, e.User_Key, u.Moodle_User_ID, item.id AS Assignment_ID,
       activity.Activity_Key, item.name AS Activity_Name, u.Full_Name AS Student_Name, item.duedate AS Deadline,
       submission.status AS Source_Status, submission.timemodified AS Submitted_At,
       CASE WHEN item.duedate > 0 THEN CAST(DATE_FORMAT(
           DATE_ADD('1970-01-01 07:00:00', INTERVAL item.duedate SECOND), '%Y%m%d') AS UNSIGNED)
       END AS Web_Deadline_Key,
       EXISTS (
           SELECT 1 FROM lms_moodle_source.mdl_assign_grades grade
           WHERE grade.assignment = item.id AND grade.userid = u.Moodle_User_ID
               AND grade.attemptnumber = submission.attemptnumber AND grade.grade >= 0
       ) AS Is_Graded,
       CASE
           WHEN submission.status = 'submitted' THEN 'Đã nộp'
           WHEN submission.status = 'draft' THEN 'Chưa nộp - bản nháp'
           ELSE 'Chưa nộp'
       END AS Submission_Label,
       CASE
           WHEN item.duedate > 0 AND item.duedate < UNIX_TIMESTAMP()
               AND (submission.status IS NULL OR submission.status IN ('new', 'draft'))
               AND EXISTS (
                   SELECT 1 FROM lms_moodle_source.mdl_assign_submission evidence
                   WHERE evidence.assignment = item.id
               ) THEN 1 ELSE 0
       END AS Is_Overdue,
       CASE
           WHEN submission.status = 'submitted' AND item.duedate > 0
               AND submission.timemodified > item.duedate THEN 1 ELSE 0
       END AS Is_Late
FROM lms_datawarehouse.Fact_Enrolment e
JOIN lms_datawarehouse.Dim_User u ON u.User_Key = e.User_Key
JOIN lms_datawarehouse.Dim_Course course ON course.Course_Key = e.Course_Key
JOIN lms_moodle_source.mdl_assign item ON item.course = course.Moodle_Course_ID
JOIN lms_moodle_source.mdl_course_modules cm
    ON cm.course = item.course AND cm.instance = item.id AND cm.visible = 1
JOIN lms_moodle_source.mdl_modules m ON m.id = cm.module AND m.name = 'assign'
LEFT JOIN lms_datawarehouse.Dim_Activity activity
    ON activity.Course_Key = e.Course_Key AND activity.Moodle_Module_ID = cm.id
LEFT JOIN lms_moodle_source.mdl_assign_submission submission ON submission.id = (
    SELECT latest.id FROM lms_moodle_source.mdl_assign_submission latest
    WHERE latest.assignment = item.id AND latest.userid = u.Moodle_User_ID AND latest.latest = 1
    ORDER BY latest.attemptnumber DESC, latest.timemodified DESC, latest.id DESC LIMIT 1
)
WHERE LOWER(u.Primary_Role) = 'student'
) AS assignment_rows;

CREATE OR REPLACE SQL SECURITY INVOKER VIEW lms_datawarehouse.web_class_assessment AS
SELECT roster.Course_Key, roster.User_Key, roster.Moodle_User_ID, roster.Username,
       grades.Average_Score, COALESCE(assignments.Overdue_Assignments, 0) AS Overdue_Assignments,
       CASE
           WHEN grades.Average_Score < 5 OR assignments.Overdue_Assignments >= 5 THEN 'risk'
           WHEN grades.Average_Score < 7 OR assignments.Overdue_Assignments >= 3 THEN 'warning'
           WHEN grades.Average_Score IS NULL THEN 'unknown'
           ELSE 'good'
       END AS Assessment
FROM (
    SELECT DISTINCT e.Course_Key, e.User_Key, u.Moodle_User_ID, u.Username
    FROM lms_datawarehouse.Fact_Enrolment e
    JOIN lms_datawarehouse.Dim_User u ON u.User_Key = e.User_Key
    WHERE LOWER(u.Primary_Role) = 'student'
) roster
LEFT JOIN (
    SELECT Course_Key, User_Key, ROUND(AVG(Grade_Percentage) / 10, 2) AS Average_Score
    FROM lms_datawarehouse.Fact_Course_Grade
    WHERE COALESCE(Grade_Item_Type, '') <> 'course'
    GROUP BY Course_Key, User_Key
) grades ON grades.Course_Key = roster.Course_Key AND grades.User_Key = roster.User_Key
LEFT JOIN (
    SELECT Course_Key, User_Key, COUNT(DISTINCT Assignment_ID) AS Overdue_Assignments
    FROM lms_datawarehouse.web_class_assignment
    WHERE Is_Overdue = 1
    GROUP BY Course_Key, User_Key
) assignments ON assignments.Course_Key = roster.Course_Key AND assignments.User_Key = roster.User_Key;

CREATE OR REPLACE SQL SECURITY INVOKER VIEW lms_datawarehouse.web_class_daily_engagement AS
SELECT Course_Key, User_Key, STR_TO_DATE(CAST(Date_Key AS CHAR), '%Y%m%d') AS Engagement_Day, Time_Spent_Seconds
FROM lms_datawarehouse.Fact_Daily_Engagement;
