import pool from "../../config/database.js";
import { getCohortPattern, normalizeCohort } from "./courseController.js";

const roster = `SELECT DISTINCT du.Moodle_User_ID AS id
  FROM Fact_Enrolment fe JOIN Dim_User du ON du.User_Key = fe.User_Key
  WHERE fe.Course_Key = ? AND LOWER(du.Primary_Role) = 'student' AND du.Username LIKE ?`;

function visible(type) {
  return `EXISTS (SELECT 1 FROM lms_moodle_source.mdl_course_modules cm
    JOIN lms_moodle_source.mdl_modules m ON m.id = cm.module
    WHERE cm.course = item.course AND cm.instance = item.id AND cm.visible = 1 AND m.name = '${type}')`;
}

const queries = {
  attendance: `SELECT r.id studentId, s.Attendance_Session_ID itemId,
    COALESCE(s.Session_Name, CONCAT('Buổi ', s.Session_Number), 'Điểm danh') title,
    DATE_FORMAT(s.Session_Date, '%Y-%m-%d') day, COALESCE(a.Attendance_Status, 'not_marked') status
    FROM roster r CROSS JOIN lms_moodle_source.mdl_local_attendance_session s
    LEFT JOIN lms_moodle_source.mdl_local_attendance a
      ON a.Attendance_Session_ID = s.Attendance_Session_ID AND a.User_ID = r.id
    WHERE s.Course_ID = ? ORDER BY s.Session_Date, s.Attendance_Session_ID, r.id`,
  assignments: `SELECT r.id studentId, item.id itemId, item.name title, item.duedate deadline,
    s.status sourceStatus, s.timemodified submittedAt,
    EXISTS (SELECT 1 FROM lms_moodle_source.mdl_assign_grades g
      WHERE g.assignment = item.id AND g.userid = r.id AND g.attemptnumber = s.attemptnumber AND g.grade >= 0) graded,
    EXISTS (SELECT 1 FROM lms_moodle_source.mdl_assign_submission e
      WHERE e.assignment = item.id) hasRecords
    FROM roster r CROSS JOIN lms_moodle_source.mdl_assign item
    LEFT JOIN lms_moodle_source.mdl_assign_submission s ON s.id = (
      SELECT e.id FROM lms_moodle_source.mdl_assign_submission e
      WHERE e.assignment = item.id AND e.userid = r.id AND e.latest = 1
      ORDER BY e.attemptnumber DESC, e.timemodified DESC, e.id DESC LIMIT 1
    ) WHERE item.course = ? AND ${visible("assign")} ORDER BY item.duedate, item.id, r.id`,
  quiz: `SELECT r.id studentId, item.id itemId, item.name title, item.timeclose deadline,
    COUNT(a.id) attempts, MAX(a.state = 'finished' AND a.timefinish > 0) completed,
    EXISTS (SELECT 1 FROM lms_moodle_source.mdl_quiz_attempts e WHERE e.quiz = item.id) hasRecords
    FROM roster r CROSS JOIN lms_moodle_source.mdl_quiz item
    LEFT JOIN lms_moodle_source.mdl_quiz_attempts a ON a.quiz = item.id AND a.userid = r.id
    WHERE item.course = ? AND ${visible("quiz")}
    GROUP BY r.id, item.id, item.name, item.timeclose ORDER BY item.timeclose, item.id, r.id`,
  topics: `SELECT item.id itemId, item.name quizTitle, a.userid studentId, q.knowledge_topic topic,
    q.id questionId, q.question_number questionNumber, q.questiontext questionText,
    qa.is_correct correct, qa.selected_answer_id answerId, opt.answer answerText, a.timefinish finishedAt
    FROM roster r JOIN lms_moodle_source.mdl_quiz_attempts a ON a.userid = r.id
    JOIN lms_moodle_source.mdl_quiz item ON item.id = a.quiz
    JOIN lms_moodle_source.mdl_question_attempts qa ON qa.quiz_attempt_id = a.id
    JOIN lms_moodle_source.mdl_question q ON q.id = qa.questionid AND q.quizid = item.id
    LEFT JOIN lms_moodle_source.mdl_question_answers opt ON opt.id = qa.selected_answer_id AND opt.questionid = q.id
    WHERE item.course = ? AND ${visible("quiz")} AND a.state = 'finished' AND a.timefinish > 0
      AND qa.selected_answer_id IS NOT NULL`,
  grades: `SELECT r.id studentId, i.id itemId, i.itemname title, g.finalgrade score,
    i.grademax maxScore, g.timemodified gradedAt
    FROM roster r JOIN lms_moodle_source.mdl_grade_grades g ON g.userid = r.id
    JOIN lms_moodle_source.mdl_grade_items i ON i.id = g.itemid
    WHERE i.courseid = ? AND i.itemtype IN ('mod','manual') AND g.finalgrade IS NOT NULL
    ORDER BY g.timemodified, i.id`,
  engagement: `SELECT r.id studentId, DATE_FORMAT(e.activitydate, '%Y-%m-%d') day,
    e.time_spent_seconds seconds, DATE_FORMAT(e.last_access_time, '%Y-%m-%d %H:%i') lastAccess
    FROM roster r JOIN lms_moodle_source.mdl_local_course_daily_engagement e ON e.userid = r.id
    WHERE e.courseid = ? ORDER BY e.activitydate DESC`,
};

async function read(sql, params) {
  try {
    const [rows] = await pool.query(`WITH roster AS (${roster}) ${sql}`, params);
    return rows;
  } catch (error) {
    if (error.code === "ER_NO_SUCH_TABLE") return null;
    throw error;
  }
}

export async function getClassDetails(req, res, next) {
  const { Course_Key: courseKey, Moodle_Course_ID: courseId } = req.course;
  const params = [courseKey, getCohortPattern(normalizeCohort(req.query.cohort)), courseId];
  try {
    const [sources, assessments] = await Promise.all([
      Promise.all(Object.entries(queries).map(async ([key, sql]) => [key, await read(sql, params)])),
      read(`SELECT a.Moodle_User_ID studentId, a.Average_Score averageScore, a.Overdue_Assignments overdueAssignments,
        a.Assessment assessment FROM web_class_assessment a JOIN roster r ON r.id = a.Moodle_User_ID
        WHERE a.Course_Key = ?`, [courseKey, params[1], courseKey]),
    ]);
    return res.json({ success: true, data: { ...Object.fromEntries(sources), assessments, now: Math.floor(Date.now() / 1000) } });
  } catch (error) {
    return next(error);
  }
}
