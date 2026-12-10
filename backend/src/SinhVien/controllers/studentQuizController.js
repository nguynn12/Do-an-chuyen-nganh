import pool from "../../config/database.js";
import { resolveStudent } from "./studentController.js";

const VALID_STATUS_FILTERS = new Set([
  "not_correct",
  "wrong",
  "skipped",
  "partial",
  "all",
]);

/**
 * PHÂN TÍCH CÂU HỎI LÀM SAI TRONG QUIZ THEO TỪNG MÔN HỌC
 * GET /api/v1/student/quiz-analysis
 * Query hỗ trợ:
 *  - userId / studentId / userKey (tùy chọn)
 *  - courseKey / courseId (tùy chọn - mặc định chọn môn đầu tiên có Quiz)
 *  - status: not_correct (mặc định) | wrong | skipped | partial | all
 *  - topic: lọc theo Topic_Tag cụ thể (tùy chọn)
 */
export async function getStudentQuizAnalysis(req, res) {
  try {
    const student = await resolveStudent(req);
    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy dữ liệu sinh viên trong hệ thống.",
      });
    }

    const userKey = student.User_Key;
    const requestedCourse = req.query.courseKey || req.query.courseId || null;
    const rawStatus = String(req.query.status || "not_correct").toLowerCase();
    const statusFilter = VALID_STATUS_FILTERS.has(rawStatus)
      ? rawStatus
      : "not_correct";
    const topicFilter = req.query.topic ? String(req.query.topic).trim() : null;

    // 1. Lấy danh sách các môn SV đang ghi danh (Active) có dữ liệu Quiz
    const [courseRows] = await pool.query(
      `SELECT
         dc.Course_Key AS courseKey,
         dc.Moodle_Course_ID AS courseId,
         dc.Course_Code AS courseCode,
         dc.Course_Name AS courseName,
         da.Activity_Key AS activityKey,
         da.Activity_Name AS quizName,
         ROUND(COALESCE(fcg.Grade, SUM(fq.Earned_Mark)), 2) AS quizGrade,
         ROUND(COALESCE(fcg.Max_Grade, SUM(fq.Max_Mark)), 2) AS maxGrade,
         ROUND(
           COALESCE(
             fcg.Grade_Percentage,
             (SUM(fq.Earned_Mark) / NULLIF(SUM(fq.Max_Mark), 0)) * 100
           ),
           2
         ) AS gradePercentage,
         COUNT(fq.Quiz_Attempt_Key) AS totalQuestions,
         SUM(CASE WHEN fq.Attempt_Status = 'Correct' THEN 1 ELSE 0 END) AS correctCount,
         SUM(CASE WHEN fq.Attempt_Status = 'Partial' THEN 1 ELSE 0 END) AS partialCount,
         SUM(CASE WHEN fq.Attempt_Status = 'Wrong' THEN 1 ELSE 0 END) AS wrongCount,
         SUM(CASE WHEN fq.Attempt_Status = 'Skipped' THEN 1 ELSE 0 END) AS skippedCount,
         SUM(CASE WHEN fq.Attempt_Status <> 'Correct' THEN 1 ELSE 0 END) AS notCorrectCount
       FROM Fact_Enrolment fe
       INNER JOIN Dim_Course dc
           ON dc.Course_Key = fe.Course_Key
       INNER JOIN Fact_Quiz_Question_Attempt fq
           ON fq.User_Key = fe.User_Key
          AND fq.Course_Key = fe.Course_Key
       INNER JOIN Dim_Activity da
           ON da.Activity_Key = fq.Activity_Key
          AND da.Activity_Type = 'quiz'
       LEFT JOIN Fact_Course_Grade fcg
           ON fcg.User_Key = fq.User_Key
          AND fcg.Course_Key = fq.Course_Key
          AND fcg.Activity_Key = fq.Activity_Key
       WHERE fe.User_Key = ?
         AND fe.Status = 'Active'
       GROUP BY
         dc.Course_Key,
         dc.Moodle_Course_ID,
         dc.Course_Code,
         dc.Course_Name,
         da.Activity_Key,
         da.Activity_Name,
         fcg.Grade,
         fcg.Max_Grade,
         fcg.Grade_Percentage
       ORDER BY dc.Course_Name ASC, da.Activity_Name ASC`,
      [userKey]
    );

    const courses = courseRows.map((c) => ({
      courseKey: Number(c.courseKey),
      courseId: Number(c.courseId),
      courseCode: c.courseCode,
      courseName: c.courseName,
      activityKey: Number(c.activityKey),
      quizName: c.quizName,
      quizGrade: c.quizGrade == null ? null : Number(c.quizGrade),
      maxGrade: c.maxGrade == null ? null : Number(c.maxGrade),
      gradePercentage: c.gradePercentage == null ? null : Number(c.gradePercentage),
      totalQuestions: Number(c.totalQuestions || 0),
      correctCount: Number(c.correctCount || 0),
      partialCount: Number(c.partialCount || 0),
      wrongCount: Number(c.wrongCount || 0),
      skippedCount: Number(c.skippedCount || 0),
      notCorrectCount: Number(c.notCorrectCount || 0),
    }));

    if (courses.length === 0) {
      return res.json({
        success: true,
        student: {
          userKey: student.User_Key,
          moodleUserId: student.Moodle_User_ID,
          username: student.Username,
          fullName: student.Full_Name,
        },
        selectedCourse: null,
        courses: [],
        summary: {
          quizGrade: null,
          maxGrade: null,
          gradePercentage: null,
          totalQuestions: 0,
          correctCount: 0,
          partialCount: 0,
          wrongCount: 0,
          skippedCount: 0,
          notCorrectCount: 0,
        },
        topicBreakdown: [],
        wrongQuestions: [],
      });
    }

    // Xác định môn đang chọn (kiểm tra quyền ghi danh thông qua danh sách courses đã lọc Fact_Enrolment)
    let selectedCourse = courses[0];
    if (requestedCourse !== null) {
      const matched = courses.find(
        (c) =>
          String(c.courseKey) === String(requestedCourse) ||
          String(c.courseId) === String(requestedCourse) ||
          String(c.courseCode).toLowerCase() ===
            String(requestedCourse).toLowerCase()
      );
      if (!matched) {
        return res.status(403).json({
          success: false,
          message:
            "Bạn không có quyền xem dữ liệu Quiz của môn học này hoặc môn học chưa có bài Quiz.",
        });
      }
      selectedCourse = matched;
    }

    // 2. Thống kê lỗ hổng kiến thức theo Topic_Tag cho môn đang chọn
    const [topicRows] = await pool.query(
      `SELECT
         fq.Topic_Tag AS topicTag,
         COUNT(fq.Quiz_Attempt_Key) AS totalQuestions,
         SUM(CASE WHEN fq.Attempt_Status = 'Correct' THEN 1 ELSE 0 END) AS correctCount,
         SUM(CASE WHEN fq.Attempt_Status = 'Partial' THEN 1 ELSE 0 END) AS partialCount,
         SUM(CASE WHEN fq.Attempt_Status = 'Wrong' THEN 1 ELSE 0 END) AS wrongCount,
         SUM(CASE WHEN fq.Attempt_Status = 'Skipped' THEN 1 ELSE 0 END) AS skippedCount,
         SUM(CASE WHEN fq.Attempt_Status <> 'Correct' THEN 1 ELSE 0 END) AS notCorrectCount,
         ROUND(
           (SUM(CASE WHEN fq.Attempt_Status <> 'Correct' THEN 1 ELSE 0 END) / COUNT(fq.Quiz_Attempt_Key)) * 100,
           1
         ) AS wrongRate
       FROM Fact_Quiz_Question_Attempt fq
       INNER JOIN Fact_Enrolment fe
           ON fe.User_Key = fq.User_Key
          AND fe.Course_Key = fq.Course_Key
          AND fe.Status = 'Active'
       WHERE fq.User_Key = ?
         AND fq.Course_Key = ?
         AND fq.Activity_Key = ?
       GROUP BY fq.Topic_Tag
       ORDER BY wrongRate DESC, notCorrectCount DESC, fq.Topic_Tag ASC`,
      [userKey, selectedCourse.courseKey, selectedCourse.activityKey]
    );

    const topicBreakdown = topicRows.map((t) => ({
      topicTag: t.topicTag,
      totalQuestions: Number(t.totalQuestions || 0),
      correctCount: Number(t.correctCount || 0),
      partialCount: Number(t.partialCount || 0),
      wrongCount: Number(t.wrongCount || 0),
      skippedCount: Number(t.skippedCount || 0),
      notCorrectCount: Number(t.notCorrectCount || 0),
      wrongRate: Number(t.wrongRate || 0),
    }));

    // 3. Lấy danh sách chi tiết câu hỏi theo bộ lọc status & topic
    const questionParams = [
      userKey,
      selectedCourse.courseKey,
      selectedCourse.activityKey,
    ];
    let statusClause = "";
    if (statusFilter === "not_correct") {
      statusClause = "AND fq.Attempt_Status IN ('Wrong', 'Skipped', 'Partial')";
    } else if (statusFilter === "wrong") {
      statusClause = "AND fq.Attempt_Status = 'Wrong'";
    } else if (statusFilter === "skipped") {
      statusClause = "AND fq.Attempt_Status = 'Skipped'";
    } else if (statusFilter === "partial") {
      statusClause = "AND fq.Attempt_Status = 'Partial'";
    }

    let topicClause = "";
    if (topicFilter) {
      topicClause = "AND fq.Topic_Tag = ?";
      questionParams.push(topicFilter);
    }

    const [questionRows] = await pool.query(
      `SELECT
         fq.Quiz_Attempt_Key AS quizAttemptKey,
         fq.Question_Number AS questionNumber,
         fq.Topic_Tag AS topicTag,
         fq.Question_Text AS questionText,
         fq.Student_Answer AS studentAnswer,
         fq.Correct_Answer AS correctAnswer,
         fq.Attempt_Status AS attemptStatus,
         fq.Earned_Mark AS earnedMark,
         fq.Max_Mark AS maxMark,
         fq.Short_Explanation AS shortExplanation
       FROM Fact_Quiz_Question_Attempt fq
       INNER JOIN Fact_Enrolment fe
           ON fe.User_Key = fq.User_Key
          AND fe.Course_Key = fq.Course_Key
          AND fe.Status = 'Active'
       WHERE fq.User_Key = ?
         AND fq.Course_Key = ?
         AND fq.Activity_Key = ?
         ${statusClause}
         ${topicClause}
       ORDER BY
         CASE fq.Attempt_Status
           WHEN 'Wrong' THEN 1
           WHEN 'Skipped' THEN 2
           WHEN 'Partial' THEN 3
           ELSE 4
         END,
         fq.Question_Number ASC`,
      questionParams
    );

    const wrongQuestions = questionRows.map((q) => ({
      quizAttemptKey: Number(q.quizAttemptKey),
      questionNumber: Number(q.questionNumber),
      topicTag: q.topicTag,
      questionText: q.questionText,
      studentAnswer: q.studentAnswer,
      correctAnswer: q.correctAnswer,
      attemptStatus: q.attemptStatus,
      earnedMark: q.earnedMark == null ? null : Number(q.earnedMark),
      maxMark: q.maxMark == null ? null : Number(q.maxMark),
      shortExplanation: q.shortExplanation || "",
    }));

    return res.json({
      success: true,
      student: {
        userKey: student.User_Key,
        moodleUserId: student.Moodle_User_ID,
        username: student.Username,
        fullName: student.Full_Name,
      },
      selectedCourse: {
        courseKey: selectedCourse.courseKey,
        courseId: selectedCourse.courseId,
        courseCode: selectedCourse.courseCode,
        courseName: selectedCourse.courseName,
        activityKey: selectedCourse.activityKey,
        quizName: selectedCourse.quizName,
      },
      filters: {
        status: statusFilter,
        topic: topicFilter,
      },
      courses,
      summary: {
        quizGrade: selectedCourse.quizGrade,
        maxGrade: selectedCourse.maxGrade,
        gradePercentage: selectedCourse.gradePercentage,
        totalQuestions: selectedCourse.totalQuestions,
        correctCount: selectedCourse.correctCount,
        partialCount: selectedCourse.partialCount,
        wrongCount: selectedCourse.wrongCount,
        skippedCount: selectedCourse.skippedCount,
        notCorrectCount: selectedCourse.notCorrectCount,
      },
      topicBreakdown,
      wrongQuestions,
    });
  } catch (error) {
    console.error("Lỗi getStudentQuizAnalysis:", error);
    return res.status(500).json({
      success: false,
      message: "Không thể tải dữ liệu phân tích lỗi sai Quiz.",
    });
  }
}
