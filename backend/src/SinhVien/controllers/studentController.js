import { gradePercentSql, submissionAttemptOrder } from "./studentMetrics.js";
import pool from "../../config/database.js";
import { calculateCourseBehaviorMetrics } from "../../shared/analytics/behaviorMetrics.js";

const submittedActivities = "COUNT(DISTINCT Course_Key, Activity_Key)";
const onTimeActivities =
  "COUNT(DISTINCT Course_Key, CASE WHEN Is_Submitted_On_Time = 1 THEN Activity_Key END)";
const verifiedActivities = "COUNT(DISTINCT Course_Key, CASE WHEN Is_Submitted_On_Time IS NOT NULL THEN Activity_Key END)";
const onTimePercentage = `100.0 * ${onTimeActivities} / NULLIF(${verifiedActivities}, 0)`;

function boundedScore(value) {
  return Math.max(0, Math.min(100, value));
}

export async function resolveStudent(req) {
  const userKey = req.student?.userKey;
  if (!userKey) return null;
  const [rows] = await pool.query(
    "SELECT * FROM Dim_User WHERE User_Key = ? AND LOWER(Primary_Role) = 'student' AND Is_Active = 1",
    [userKey]
  );
  return rows[0] ?? null;
}

// ======================================================
// 1. TỔNG QUAN DASHBOARD SINH VIÊN
// GET /api/v1/student/dashboard-summary
// ======================================================
export async function getStudentDashboardSummary(req, res) {
  try {
    const student = await resolveStudent(req);
    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy dữ liệu sinh viên trong hệ thống.",
      });
    }

    const userKey = student.User_Key;

    // 1. Tổng số môn đang học
    const [[{ totalCourses }]] = await pool.query(
      `SELECT COUNT(DISTINCT Course_Key) AS totalCourses 
       FROM Fact_Enrolment 
       WHERE User_Key = ? AND Status = 'Active'`,
      [userKey]
    );

    // 2. Tổng assignment trong các môn đang học
    const [[{ totalAssignments }]] = await pool.query(
      `SELECT COUNT(da.Activity_Key) AS totalAssignments
       FROM Student_Activity_Verified da
       INNER JOIN Fact_Enrolment fe ON fe.Course_Key = da.Course_Key
       WHERE fe.User_Key = ? AND fe.Status = 'Active' 
         AND da.Activity_Type = 'assign' AND da.Is_Visible = 1`,
      [userKey]
    );

    // 3. Số assignment đã nộp
    const [[{ submittedAssignments }]] = await pool.query(
      `SELECT COUNT(DISTINCT sub.Activity_Key) AS submittedAssignments
       FROM Student_Submission_Verified sub
       JOIN Student_Activity_Verified a ON a.Activity_Key = sub.Activity_Key AND a.Is_Visible = 1 AND a.Activity_Type = 'assign'
       WHERE sub.User_Key = ? AND sub.Submission_Status = 'submitted'
         AND EXISTS (SELECT 1 FROM Fact_Enrolment e WHERE e.User_Key = sub.User_Key AND e.Course_Key = sub.Course_Key AND e.Status = 'Active')`,
      [userKey]
    );

    const pendingAssignments = Math.max(0, (totalAssignments || 0) - (submittedAssignments || 0));

    // 4. Điểm trung bình & Tương tác
    const [[gradeStats]] = await pool.query(
      `SELECT 
         ROUND(AVG(${gradePercentSql}), 1) AS avgPercentage,
         ROUND(AVG(${gradePercentSql}) / 10, 1) AS avgGrade
       FROM Fact_Course_Grade
       WHERE User_Key = ?`,
      [userKey]
    );

    const [[{ totalEngagementHours }]] = await pool.query(
      `SELECT ROUND(COALESCE(SUM(Time_Spent_Seconds), 0) / 3600, 1) AS totalEngagementHours
       FROM Fact_Daily_Engagement
       WHERE User_Key = ?`,
      [userKey]
    );

    // 5. Hoạt động gần đây (Recent activities)
    const [recentRows] = await pool.query(
      `SELECT 
         da.Activity_Key AS id,
         da.Activity_Name AS title,
         dc.Course_Name AS course,
         da.Activity_Type AS type,
         DATE_FORMAT(dd.Full_Date, '%Y-%m-%d') AS date,
         CONCAT('#course-', dc.Moodle_Course_ID) AS href
       FROM Fact_Module_Engagement fme
       INNER JOIN Student_Activity_Verified da ON da.Activity_Key = fme.Activity_Key
       INNER JOIN Dim_Course dc ON dc.Course_Key = fme.Course_Key
       INNER JOIN Dim_Date dd ON dd.Date_Key = fme.Date_Key
       WHERE fme.User_Key = ?
       ORDER BY fme.Date_Key DESC
       LIMIT 4`,
      [userKey]
    );

    // 6. Sự kiện / Deadline sắp tới (Events)
    const [eventRows] = await pool.query(
      `SELECT 
         da.Activity_Key AS id,
         da.Activity_Name AS title,
         dc.Course_Name AS course,
         DATE_FORMAT(dd.Full_Date, '%d/%m/%Y') AS date,
         CASE 
           WHEN DATEDIFF(dd.Full_Date, CURDATE()) <= 3 THEN 'urgent' 
           ELSE 'default' 
         END AS tone
       FROM Student_Activity_Verified da
       INNER JOIN Dim_Course dc ON dc.Course_Key = da.Course_Key
       INNER JOIN Fact_Enrolment fe ON fe.Course_Key = dc.Course_Key AND fe.User_Key = ?
       INNER JOIN Dim_Date dd ON dd.Date_Key = da.Due_Date_Key
       WHERE da.Is_Visible = 1 AND fe.Status = 'Active' AND da.Activity_Type = 'assign'
         AND dd.Full_Date >= CURDATE()
         AND NOT EXISTS (SELECT 1 FROM Student_Submission_Verified sub WHERE sub.User_Key = fe.User_Key
           AND sub.Activity_Key = da.Activity_Key AND sub.Submission_Status = 'submitted')
       ORDER BY dd.Full_Date ASC
       LIMIT 4`,
      [userKey]
    );

    const [[attendance]] = await pool.query(`SELECT
      ROUND(100 * SUM(CASE WHEN LOWER(Attendance_Status) IN ('present','p','late','l') THEN 1 ELSE 0 END) / NULLIF(COUNT(*),0), 1) AS rate
      FROM Fact_Attendance WHERE User_Key = ?`, [userKey]);
    const [[punctuality]] = await pool.query(`SELECT
      ROUND(${onTimePercentage}, 1) AS rate
      FROM Student_Submission_Verified WHERE User_Key = ? AND Submission_Status = 'submitted'`, [userKey]);

    const [noticeRows] = await pool.query(`SELECT notification_id, title, message, created_at
      FROM fact_notification WHERE recipient_user_id = ? ORDER BY created_at DESC, notification_id DESC LIMIT 30`, [userKey]);
    const intake = String(student.Username || '').match(/^sv(\d{2})/i);
    const intakeYear = intake ? 2000 + Number(intake[1]) : null;

    // Chuẩn hóa định dạng stats cho GreetingCard
    const stats = [
      {
        value: `${totalCourses || 0} Môn học`,
        label: "Môn đang học",
        tone: "green",
      },
      {
        value: `${pendingAssignments} Bài tập`,
        label: "Bài tập chưa nộp",
        tone: pendingAssignments > 0 ? "amber" : "green",
      },
      {
        value: gradeStats?.avgGrade != null ? `${gradeStats.avgGrade}/10 Điểm` : `${totalCourses || 0} Khóa`,
        label: gradeStats?.avgGrade != null ? "Điểm trung bình tích lũy" : "Khóa học hoàn thành",
        tone: "green",
      },
    ];

    return res.json({
      success: true,
      student: {
        userKey: student.User_Key,
        moodleUserId: student.Moodle_User_ID,
        username: student.Username,
        fullName: student.Full_Name,
        email: student.Email,
        cohort: intakeYear ? `K${intakeYear - 1976}` : null,
        academicYear: intakeYear ? `${intakeYear}-${intakeYear + 4}` : null,
        currentSemester: null,
      },
      stats,
      kpis: {
        totalCourses: Number(totalCourses || 0),
        totalAssignments: Number(totalAssignments || 0),
        submittedAssignments: Number(submittedAssignments || 0),
        pendingAssignments: Number(pendingAssignments),
        averageGrade: gradeStats?.avgPercentage == null ? null : Number((Number(gradeStats.avgPercentage)/10).toFixed(2)),
        averagePercentage: gradeStats?.avgPercentage == null ? null : Number(gradeStats.avgPercentage),
        attendanceRate: attendance.rate == null ? null : Number(attendance.rate),
        punctualityScore: punctuality.rate == null ? null : Number(punctuality.rate),
        totalEngagementHours: Number(totalEngagementHours || 0),
      },
      recentActivities: recentRows,
      events: eventRows,
      notifications: noticeRows.map(row => ({id:row.notification_id, title:row.title, message:row.message, createdAt:row.created_at})),
    });
  } catch (error) {
    console.error("Lỗi getStudentDashboardSummary:", error);
    return res.status(500).json({
      success: false,
      message: "Không thể tải tổng quan dashboard sinh viên.",
    });
  }
}

// ======================================================
// 2. DANH SÁCH MÔN HỌC CỦA SINH VIÊN
// GET /api/v1/student/courses
// ======================================================
export async function getStudentCourses(req, res) {
  try {
    const student = await resolveStudent(req);
    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy dữ liệu sinh viên.",
      });
    }

    const userKey = student.User_Key;

    const [rows] = await pool.query(
      `SELECT 
         dc.Course_Key AS courseKey,
         dc.Moodle_Course_ID AS id,
         dc.Course_Name AS name,
         dc.Course_Code AS shortName,
         COALESCE(dd_start.Academic_Semester, 'Học kỳ 1') AS semester,
         
         COALESCE(act.totalActivities, 0) AS totalActivities,
         COALESCE(act.totalAssignments, 0) AS totalAssignments,
         COALESCE(sub.submittedCount, 0) AS submittedCount,
         
         CASE 
           WHEN COALESCE(act.totalAssignments, 0) = 0 THEN 100
           ELSE LEAST(100, ROUND((COALESCE(sub.submittedCount, 0) / act.totalAssignments) * 100))
         END AS progress,
         
         grd.avgGrade,
         grd.avgPercentage,
         
         ROUND(COALESCE(eng.totalTime, 0) / 3600, 1) AS totalEngagementHours,
         
         CASE 
           WHEN dc.End_Date < CURDATE() THEN 'completed'
           WHEN dc.Start_Date > CURDATE() THEN 'future'
           ELSE 'in_progress'
         END AS status,
         
         CASE 
           WHEN dc.Course_Code LIKE '%CS%' OR dc.Course_Name LIKE '%Cơ sở dữ liệu%' THEN 'database'
           WHEN dc.Course_Code LIKE '%WEB%' OR dc.Course_Name LIKE '%Web%' THEN 'web'
           WHEN dc.Course_Code LIKE '%GAME%' OR dc.Course_Name LIKE '%Game%' THEN 'game'
           WHEN dc.Course_Code LIKE '%AI%' OR dc.Course_Name LIKE '%Trí tuệ nhân tạo%' THEN 'ai'
           ELSE 'network'
         END AS thumbnailType,
         
         CONCAT('#course-', dc.Moodle_Course_ID) AS href,
         false AS isStarred

       FROM Fact_Enrolment fe
       INNER JOIN Dim_Course dc ON dc.Course_Key = fe.Course_Key
       LEFT JOIN Dim_Date dd_start ON dd_start.Full_Date = dc.Start_Date

       LEFT JOIN (
         SELECT 
           Course_Key,
           COUNT(*) AS totalActivities,
           SUM(CASE WHEN Activity_Type = 'assign' THEN 1 ELSE 0 END) AS totalAssignments
         FROM Student_Activity_Verified
         WHERE Is_Visible = 1
         GROUP BY Course_Key
       ) act ON act.Course_Key = dc.Course_Key

       LEFT JOIN (
         SELECT 
           sub.Course_Key,
           COUNT(DISTINCT sub.Activity_Key) AS submittedCount
         FROM Student_Submission_Verified sub
         JOIN Student_Activity_Verified a ON a.Activity_Key = sub.Activity_Key AND a.Is_Visible = 1 AND a.Activity_Type = 'assign'
         WHERE sub.User_Key = ? AND sub.Submission_Status = 'submitted'
         GROUP BY sub.Course_Key
       ) sub ON sub.Course_Key = dc.Course_Key

       LEFT JOIN (
         SELECT 
           Course_Key,
           ROUND(AVG(${gradePercentSql}) / 10, 2) AS avgGrade,
           ROUND(AVG(${gradePercentSql}), 2) AS avgPercentage
         FROM Fact_Course_Grade
         WHERE User_Key = ?
         GROUP BY Course_Key
       ) grd ON grd.Course_Key = dc.Course_Key

       LEFT JOIN (
         SELECT 
           Course_Key,
           SUM(Time_Spent_Seconds) AS totalTime
         FROM Fact_Daily_Engagement
         WHERE User_Key = ?
         GROUP BY Course_Key
       ) eng ON eng.Course_Key = dc.Course_Key

       WHERE fe.User_Key = ? AND fe.Status = 'Active'
       ORDER BY dc.Course_Name`,
      [userKey, userKey, userKey, userKey]
    );

    // Chuyển đổi dữ liệu chuẩn cho Course Card
    const courses = rows.map((c) => ({
      id: Number(c.id),
      courseKey: c.courseKey,
      name: c.name,
      shortName: c.shortName,
      semester: c.semester,
      progress: Number(c.progress || 0),
      status: c.status,
      thumbnailType: c.thumbnailType,
      isStarred: c.isStarred,
      href: c.href,
      totalActivities: Number(c.totalActivities || 0),
      totalAssignments: Number(c.totalAssignments || 0),
      submittedCount: Number(c.submittedCount || 0),
      averageGrade: c.avgPercentage == null ? null : Number((Number(c.avgPercentage)/10).toFixed(2)),
      averagePercentage: c.avgPercentage == null ? null : Number(c.avgPercentage),
      totalEngagementHours: Number(c.totalEngagementHours || 0),
    }));

    return res.json(courses);
  } catch (error) {
    console.error("Lỗi getStudentCourses:", error);
    return res.status(500).json({
      success: false,
      message: "Không thể lấy danh sách khóa học của sinh viên.",
    });
  }
}

// ======================================================
// 3. CHI TIẾT MÔN HỌC & HỌC LIỆU
// GET /api/v1/student/courses/:courseId
// ======================================================
export async function getStudentCourseDetail(req, res) {
  try {
    const { courseId } = req.params;
    const student = await resolveStudent(req);
    if (!student) return res.status(404).json({ success: false, message: "Không tìm thấy sinh viên." });
    const userKey = student.User_Key;
    if (!/^\d+$/.test(courseId) || !Number.isSafeInteger(Number(courseId)) || Number(courseId) < 1) {
      return res.status(400).json({ success: false, message: "Mã học phần không hợp lệ." });
    }

    // Tìm khóa học theo Moodle_Course_ID hoặc Course_Key
    const [courseRows] = await pool.query(
      `SELECT 
         Course_Key,
         Moodle_Course_ID,
         Course_Code,
         Course_Name,
         Category_Name,
         DATE_FORMAT(Start_Date, '%Y-%m-%d') AS Start_Date,
         DATE_FORMAT(End_Date, '%Y-%m-%d') AS End_Date
       FROM Dim_Course
       WHERE (Moodle_Course_ID = ? OR Course_Key = ?)
         AND EXISTS (
           SELECT 1 FROM Fact_Enrolment fe
           WHERE fe.Course_Key = Dim_Course.Course_Key AND fe.User_Key = ? AND fe.Status = 'Active'
         )
       ORDER BY (Moodle_Course_ID = ?) DESC, Course_Key
       LIMIT 1`,
      [courseId, courseId, userKey, courseId]
    );

    if (courseRows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy khóa học yêu cầu.",
      });
    }

    const course = courseRows[0];

    // Lấy danh sách hoạt động kèm trạng thái nộp bài và điểm của sinh viên
    const [activities] = await pool.query(
      `SELECT 
         da.Activity_Key,
         da.Moodle_Module_ID,
         da.Activity_Type,
         da.Activity_Name,
         da.Max_Grade,
         DATE_FORMAT(dd_due.Full_Date, '%d/%m/%Y') AS Due_Date,
         dd_due.Full_Date AS Due_Date_Raw,
         
         fas.Submission_Status,
         fas.Is_Submitted_On_Time,
         fas.Grade AS Submission_Grade,
         fas.Is_Graded,
         fas.Feedback_Comment,
         DATE_FORMAT(dd_sub.Full_Date, '%d/%m/%Y') AS Submit_Date,
         
         fcg.Grade AS Course_Grade,
         fcg.Grade_Percentage

       FROM Student_Activity_Verified da
       LEFT JOIN Dim_Date dd_due ON dd_due.Date_Key = da.Due_Date_Key
       
       LEFT JOIN (
         SELECT *, ROW_NUMBER() OVER (
           PARTITION BY Course_Key, Activity_Key ORDER BY ${submissionAttemptOrder}
         ) AS attempt_rank
         FROM Student_Submission_Verified WHERE User_Key = ? AND Course_Key = ?
       ) fas ON fas.Activity_Key = da.Activity_Key AND fas.Course_Key = da.Course_Key
            AND fas.attempt_rank = 1
        
       LEFT JOIN Dim_Date dd_sub ON dd_sub.Date_Key = fas.Submit_Date_Key
       
       LEFT JOIN (
         SELECT *, ROW_NUMBER() OVER (
           PARTITION BY Course_Key, Activity_Key ORDER BY (Grade IS NOT NULL) DESC, Grade_Key DESC
         ) AS grade_rank
         FROM Fact_Course_Grade WHERE User_Key = ? AND Course_Key = ?
       ) fcg ON fcg.Activity_Key = da.Activity_Key AND fcg.Course_Key = da.Course_Key
            AND fcg.grade_rank = 1

       WHERE da.Course_Key = ? AND da.Is_Visible = 1
       ORDER BY da.Activity_Type, da.Activity_Name`,
      [userKey, course.Course_Key, userKey, course.Course_Key, course.Course_Key]
    );

    const [attemptRows] = await pool.query(
      `SELECT fas.Activity_Key, fas.Attempt_Number, fas.Submission_Status,
              DATE_FORMAT(dd.Full_Date, '%Y-%m-%d') AS submittedAt, fas.Grade AS grade
       FROM Student_Submission_Verified fas
       LEFT JOIN Dim_Date dd ON dd.Date_Key = fas.Submit_Date_Key
       INNER JOIN Student_Activity_Verified da ON da.Activity_Key = fas.Activity_Key AND da.Course_Key = fas.Course_Key
       WHERE fas.User_Key = ? AND fas.Course_Key = ? AND da.Is_Visible = 1
       ORDER BY fas.Activity_Key, fas.Attempt_Number DESC, fas.Submission_Key DESC`,
      [userKey, course.Course_Key]
    );
    const history = new Map();
    for (const row of attemptRows) {
      if (!history.has(row.Activity_Key)) history.set(row.Activity_Key, []);
      history.get(row.Activity_Key).push({
        number: row.Attempt_Number,
        status: row.Submission_Status,
        submittedAt: row.submittedAt,
        grade: row.grade == null ? null : Number(row.grade),
      });
    }

    const learningResourceItems = [];
    const assignmentItems = [];

    activities.forEach((act) => {
      const isAssign = act.Activity_Type === "assign";
      const isQuiz = act.Activity_Type === "quiz";

      if (isAssign || isQuiz) {
        assignmentItems.push({
          id: `act-${act.Activity_Key}`,
          activityKey: act.Activity_Key,
          courseKey: course.Course_Key,
          name: act.Activity_Name,
          title: act.Activity_Name,
          type: isQuiz ? "quiz" : "assignment",
          dueDate: act.Due_Date,
          maxGrade: act.Max_Grade == null ? null : Number(act.Max_Grade),
          attempts: history.get(act.Activity_Key) ?? [],
          grade: act.Submission_Grade !== null ? Number(act.Submission_Grade) : act.Course_Grade !== null ? Number(act.Course_Grade) : null,
          submissionStatus: act.Submission_Status || (isQuiz && act.Course_Grade !== null ? "submitted" : "unsubmitted"),
          isSubmittedOnTime: act.Is_Submitted_On_Time == null ? null : act.Is_Submitted_On_Time === 1,
          isLate: act.Is_Submitted_On_Time === 0,
          isGraded: act.Is_Graded === 1 || (isQuiz && act.Course_Grade !== null),
          feedback: act.Feedback_Comment || "",
          submitDate: act.Submit_Date || "",
          submittedAt: act.Submit_Date || "",
        });
      } else {
        learningResourceItems.push({
          id: `act-${act.Activity_Key}`,
          name: act.Activity_Name,
          type: act.Activity_Type === "url" ? "url" : "pdf",
          dueDate: "",
        });
      }
    });

    const topics = [
      { id: "resources", title: "Học liệu", items: learningResourceItems },
      { id: "assignments", title: "Bài tập và đánh giá", items: assignmentItems },
    ];

    return res.json({
      success: true,
      course: {
        id: course.Moodle_Course_ID,
        courseKey: course.Course_Key,
        title: course.Course_Name,
        courseName: course.Course_Name,
        name: course.Course_Name,
        code: course.Course_Code,
        category: course.Category_Name,
        startDate: course.Start_Date,
        endDate: course.End_Date,
        assignments: assignmentItems,
        topics,
      },
    });
  } catch (error) {
    console.error("Lỗi getStudentCourseDetail:", error);
    return res.status(500).json({
      success: false,
      message: "Không thể lấy chi tiết khóa học của sinh viên.",
    });
  }
}

// ======================================================
// 4. BẢNG ĐIỂM CHI TIẾT CỦA SINH VIÊN
// GET /api/v1/student/grades
// ======================================================
export async function getStudentGrades(req, res) {
  try {
    const student = await resolveStudent(req);
    if (!student) {
      return res.status(404).json({ success: false, message: "Không tìm thấy sinh viên." });
    }

    const [rows] = await pool.query(
      `SELECT 
         fcg.Grade_Key,
         dc.Course_Key,
         dc.Course_Name,
         dc.Course_Code,
         da.Activity_Name,
         da.Activity_Type,
         fcg.Grade,
         fcg.Max_Grade,
         fcg.Grade_Percentage,
         fcg.Is_Passed,
         DATE_FORMAT(dd.Full_Date, '%Y-%m-%d') AS Grade_Date
       FROM Fact_Course_Grade fcg
       INNER JOIN Dim_Course dc ON dc.Course_Key = fcg.Course_Key
       INNER JOIN Student_Activity_Verified da ON da.Activity_Key = fcg.Activity_Key
       LEFT JOIN Dim_Date dd ON dd.Date_Key = fcg.Date_Key
       WHERE fcg.User_Key = ?
       ORDER BY dc.Course_Name, da.Activity_Name`,
      [student.User_Key]
    );

    return res.json({
      success: true,
      total: rows.length,
      data: rows,
    });
  } catch (error) {
    console.error("Lỗi getStudentGrades:", error);
    return res.status(500).json({
      success: false,
      message: "Không thể lấy bảng điểm sinh viên.",
    });
  }
}

// ======================================================
// 5. LỊCH SỬ NỘP BÀI CỦA SINH VIÊN
// GET /api/v1/student/submissions
// ======================================================
export async function getStudentSubmissions(req, res) {
  try {
    const student = await resolveStudent(req);
    if (!student) {
      return res.status(404).json({ success: false, message: "Không tìm thấy sinh viên." });
    }

    const [rows] = await pool.query(
      `WITH ranked_attempts AS (
         SELECT fas.*, ROW_NUMBER() OVER (
           PARTITION BY Course_Key, Activity_Key ORDER BY ${submissionAttemptOrder}
         ) AS attempt_rank
         FROM Student_Submission_Verified fas WHERE fas.User_Key = ?
       )
       SELECT
         fas.Submission_Key,
         da.Activity_Key,
         dc.Course_Key,
         dc.Course_Name,
         dc.Course_Code,
         da.Activity_Name,
         DATE_FORMAT(dd_due.Full_Date, '%d/%m/%Y') AS Due_Date,
         DATE_FORMAT(dd_sub.Full_Date, '%d/%m/%Y') AS Submit_Date,
         fas.Submission_Status,
         fas.Is_Submitted_On_Time,
         fas.Grade,
         fas.Is_Graded,
         fas.Feedback_Comment
       FROM ranked_attempts fas
       INNER JOIN Dim_Course dc ON dc.Course_Key = fas.Course_Key
       INNER JOIN Student_Activity_Verified da ON da.Activity_Key = fas.Activity_Key
       LEFT JOIN Dim_Date dd_due ON dd_due.Date_Key = COALESCE(fas.Due_Date_Key, da.Due_Date_Key)
       LEFT JOIN Dim_Date dd_sub ON dd_sub.Date_Key = fas.Submit_Date_Key
       WHERE fas.attempt_rank = 1 AND da.Activity_Type = 'assign' AND da.Is_Visible = 1
         AND EXISTS (SELECT 1 FROM Fact_Enrolment fe WHERE fe.User_Key = fas.User_Key AND fe.Course_Key = fas.Course_Key AND fe.Status = 'Active')
       UNION ALL
       SELECT NULL, da.Activity_Key, dc.Course_Key, dc.Course_Name, dc.Course_Code, da.Activity_Name,
         DATE_FORMAT(dd_due.Full_Date, '%d/%m/%Y'), NULL, 'unsubmitted', NULL, NULL, 0, NULL
       FROM (
         SELECT DISTINCT Course_Key FROM Fact_Enrolment WHERE User_Key = ? AND Status = 'Active'
       ) enrolled
       INNER JOIN Dim_Course dc ON dc.Course_Key = enrolled.Course_Key
       INNER JOIN Student_Activity_Verified da ON da.Course_Key = enrolled.Course_Key
         AND da.Is_Visible = 1 AND da.Activity_Type = 'assign'
       LEFT JOIN Dim_Date dd_due ON dd_due.Date_Key = da.Due_Date_Key
       WHERE NOT EXISTS (
         SELECT 1 FROM Student_Submission_Verified fas
         WHERE fas.User_Key = ? AND fas.Course_Key = da.Course_Key AND fas.Activity_Key = da.Activity_Key
       )
       ORDER BY Submission_Key DESC, Activity_Key DESC`,
      [student.User_Key, student.User_Key, student.User_Key]
    );

    return res.json({
      success: true,
      total: rows.length,
      data: rows,
    });
  } catch (error) {
    console.error("Lỗi getStudentSubmissions:", error);
    return res.status(500).json({
      success: false,
      message: "Không thể lấy lịch sử nộp bài.",
    });
  }
}

// ======================================================
// 6. THỜI GIAN TƯƠNG TÁC CỦA SINH VIÊN
// GET /api/v1/student/engagement
// ======================================================
export async function getStudentEngagement(req, res) {
  try {
    const student = await resolveStudent(req);
    if (!student) {
      return res.status(404).json({ success: false, message: "Không tìm thấy sinh viên." });
    }

    // Thời gian học theo ngày
    const [dailyRows] = await pool.query(
      `SELECT 
         DATE_FORMAT(dd.Full_Date, '%Y-%m-%d') AS date,
         SUM(fde.Time_Spent_Seconds) AS totalSeconds,
         ROUND(SUM(fde.Time_Spent_Seconds) / 60, 1) AS totalMinutes,
         ROUND(SUM(fde.Time_Spent_Seconds) / 3600, 2) AS totalHours
       FROM Fact_Daily_Engagement fde
       INNER JOIN Dim_Date dd ON dd.Date_Key = fde.Date_Key
       WHERE fde.User_Key = ?
       GROUP BY dd.Full_Date
       ORDER BY dd.Full_Date ASC`,
      [student.User_Key]
    );

    // Thời gian học theo môn
    const [courseRows] = await pool.query(
      `SELECT 
         dc.Course_Name,
         dc.Course_Code,
         ROUND(SUM(fde.Time_Spent_Seconds) / 3600, 2) AS totalHours
       FROM Fact_Daily_Engagement fde
       INNER JOIN Dim_Course dc ON dc.Course_Key = fde.Course_Key
       WHERE fde.User_Key = ?
       GROUP BY dc.Course_Key, dc.Course_Name, dc.Course_Code
       ORDER BY totalHours DESC`,
      [student.User_Key]
    );

    return res.json({
      success: true,
      dailyTrend: dailyRows,
      courseEngagement: courseRows,
    });
  } catch (error) {
    console.error("Lỗi getStudentEngagement:", error);
    return res.status(500).json({
      success: false,
      message: "Không thể lấy dữ liệu tương tác học tập.",
    });
  }
}

// ======================================================
// 7. SO SÁNH BẢN THÂN VỚI TRUNG BÌNH LỚP (ẨN DANH)
// GET /api/v1/student/benchmark
// ======================================================
export async function getStudentBenchmark(req, res) {
  try {
    const student = await resolveStudent(req);
    if (!student) {
      return res.status(404).json({ success: false, message: "Không tìm thấy sinh viên." });
    }

    const userKey = student.User_Key;

    // 1. Lấy danh sách các môn học active của sinh viên
    const [courses] = await pool.query(
      `SELECT 
         dc.Course_Key AS courseKey,
         dc.Moodle_Course_ID AS courseId,
         dc.Course_Code AS code,
         dc.Course_Name AS name
       FROM Fact_Enrolment fe
       INNER JOIN Dim_Course dc ON dc.Course_Key = fe.Course_Key
       WHERE fe.User_Key = ? AND fe.Status = 'Active'
       ORDER BY dc.Course_Name`,
      [userKey]
    );

    // 2. Với mỗi môn học, tính toán phân bố toàn lớp và xếp hạng ẩn danh
    const benchmarks = await Promise.all(
      courses.map(async (course) => {
        const [classRows] = await pool.query(
          `SELECT 
             fe.User_Key,
             grd.avg_grade AS avg_grade,
             COALESCE(eng.total_hours, 0) AS total_hours,
             COALESCE(sub.on_time_rate, 0) AS on_time_rate,
             COALESCE(sub.submitted_count, 0) AS submitted_count
           FROM (
             SELECT DISTINCT User_Key FROM Fact_Enrolment WHERE Course_Key = ? AND Status = 'Active'
           ) fe
           INNER JOIN Dim_User du ON du.User_Key = fe.User_Key
           LEFT JOIN (
             SELECT User_Key, ROUND(AVG(${gradePercentSql}) / 10, 2) AS avg_grade
             FROM Fact_Course_Grade
             WHERE Course_Key = ?
             GROUP BY User_Key
           ) grd ON grd.User_Key = fe.User_Key
           LEFT JOIN (
             SELECT User_Key, ROUND(SUM(Time_Spent_Seconds) / 3600, 2) AS total_hours
             FROM Fact_Daily_Engagement
             WHERE Course_Key = ?
             GROUP BY User_Key
           ) eng ON eng.User_Key = fe.User_Key
           LEFT JOIN (
             SELECT 
               User_Key,
               ${submittedActivities} AS submitted_count,
               ROUND(${onTimePercentage}, 1) AS on_time_rate
             FROM Student_Submission_Verified
             WHERE Course_Key = ? AND Submission_Status = 'submitted'
             GROUP BY User_Key
           ) sub ON sub.User_Key = fe.User_Key
           WHERE LOWER(du.Primary_Role) = 'student'`,
          [course.courseKey, course.courseKey, course.courseKey, course.courseKey]
        );

        const totalStudents = classRows.length;
        const myRow = classRows.find((r) => r.User_Key === userKey) || {
          avg_grade: null,
          total_hours: 0,
          on_time_rate: 0,
          submitted_count: 0,
        };

        const myGrade = myRow.avg_grade == null ? null : Number(myRow.avg_grade);
        const myHours = Number(myRow.total_hours || 0);
        const myOnTimeRate = myRow.on_time_rate == null ? null : Number(myRow.on_time_rate);

        const gradedScores = classRows.filter((row) => row.avg_grade != null)
          .map((row) => Number(row.avg_grade));
        const gradedStudentCount = gradedScores.length;
        const gradeRank = myGrade == null || gradedStudentCount < 2
          ? null
          : 1 + gradedScores.filter((grade) => grade > myGrade).length;

        // Sort by hours descending
        const sortedByHours = [...classRows].sort((a, b) => Number(b.total_hours) - Number(a.total_hours));
        const hoursRank = sortedByHours.findIndex((r) => r.User_Key === userKey) + 1 || totalStudents;
        const topHoursPct = Math.max(1, Math.round((hoursRank / Math.max(1, totalStudents)) * 100));

        // Averages
        const classAvgGrade = gradedStudentCount
          ? Number((gradedScores.reduce((sum, grade) => sum + grade, 0) / gradedStudentCount).toFixed(2))
          : null;
        const classAvgHours = Number(
          (classRows.reduce((sum, r) => sum + Number(r.total_hours || 0), 0) / Math.max(1, totalStudents)).toFixed(1)
        );
        const observedOnTime = classRows.filter((r) => r.on_time_rate != null);
        const classAvgOnTimeRate = observedOnTime.length
          ? Math.round(observedOnTime.reduce((sum, r) => sum + Number(r.on_time_rate), 0) / observedOnTime.length)
          : null;

        // Maxima
        const classMaxGrade = gradedStudentCount ? Math.max(...gradedScores) : null;
        const classMaxHours = Number(sortedByHours[0]?.total_hours || 0);

        const gradeDiff = myGrade == null ? null : Number((myGrade - classAvgGrade).toFixed(2));
        const hoursDiff = Number((myHours - classAvgHours).toFixed(1));

        return {
          courseKey: course.courseKey,
          courseId: course.courseId,
          code: course.code,
          name: course.name,
          totalStudents,
          gradedStudentCount,
          myStats: {
            grade: myGrade,
            hours: myHours,
            onTimeRate: myOnTimeRate,
            gradeRank,
            hoursRank,
            topHoursPct,
          },
          classStats: {
            avgGrade: classAvgGrade,
            maxGrade: classMaxGrade,
            avgHours: classAvgHours,
            maxHours: classMaxHours,
            avgOnTimeRate: classAvgOnTimeRate,
          },
          comparison: {
            gradeDiff,
            hoursDiff,
            isGradeHigher: gradeDiff != null && gradeDiff >= 0,
            isHoursHigher: hoursDiff >= 0,
            gradeInsight:
              myGrade == null
                ? "Bạn chưa có điểm được ghi nhận."
                : gradedStudentCount < 2
                  ? "Chưa đủ sinh viên có điểm để so sánh."
                  : gradeDiff > 0
                    ? `Bạn cao hơn điểm trung bình lớp ${gradeDiff} điểm.`
                    : gradeDiff === 0
                      ? "Điểm của bạn bằng mức trung bình lớp."
                      : `Bạn thấp hơn điểm trung bình lớp ${Math.abs(gradeDiff)} điểm.`,
            hoursInsight:
              hoursDiff > 0
                ? `Thời lượng học của bạn vượt trung bình lớp +${hoursDiff}h (Top ${topHoursPct}% tích cực)`
                : `Thời lượng học của bạn đạt ${myHours}h (Trung bình lớp: ${classAvgHours}h)`,
          },
        };
      })
    );

    return res.json({
      success: true,
      studentId: student.Moodle_User_ID,
      studentName: student.Full_Name,
      data: benchmarks,
    });
  } catch (error) {
    console.error("Lỗi getStudentBenchmark:", error);
    return res.status(500).json({
      success: false,
      message: "Không thể lấy dữ liệu so sánh lớp học.",
    });
  }
}

// ======================================================
// 8. HỒ SƠ HÀNH VI CỦA TÔI (BEHAVIOR PROFILE - SINH VIÊN)
// GET /api/v1/student/behavior-profile?courseId=
// ======================================================
export async function getStudentBehaviorProfile(req, res) {
  try {
    const student = await resolveStudent(req);
    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy sinh viên đang đăng nhập.",
      });
    }

    const userKey = student.User_Key;

    // 1. Lấy danh sách môn học active của sinh viên để phục vụ chọn môn
    const [enrolledCourses] = await pool.query(
      `SELECT 
         dc.Course_Key AS courseKey,
         dc.Moodle_Course_ID AS courseId,
         dc.Course_Code AS code,
         dc.Course_Name AS name
       FROM Fact_Enrolment fe
       INNER JOIN Dim_Course dc ON dc.Course_Key = fe.Course_Key
       WHERE fe.User_Key = ? AND fe.Status = 'Active'
       ORDER BY dc.Course_Name`,
      [userKey]
    );

    if (enrolledCourses.length === 0) {
      return res.json({
        success: true,
        message: "Sinh viên chưa ghi danh môn học nào.",
        courses: [],
        data: null,
      });
    }

    // 2. Xác định môn học cần phân tích
    let targetCourseKey = enrolledCourses[0].courseKey;
    if (req.query.courseId) {
      const selected = enrolledCourses.find(
        (c) =>
          String(c.courseId) === String(req.query.courseId) ||
          String(c.courseKey) === String(req.query.courseId)
      );
      if (selected) {
        targetCourseKey = selected.courseKey;
      }
    }

    // 3. Tính toán toàn bộ chỉ số môn học qua module dùng chung
    const metrics = await calculateCourseBehaviorMetrics(pool, targetCourseKey, { verifiedTiming: true });

    // 4. Tìm chỉ số của riêng sinh viên hiện tại
    const myMetric = metrics.students.find((s) => s.userKey === userKey);

    if (!myMetric) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy dữ liệu học tập của sinh viên trong môn học này.",
      });
    }

    // 5. Tạo tín hiệu chú ý (attention[]) văn phong nhẹ nhàng, khích lệ (Tối đa 3 tín hiệu, KHÔNG lộ riskScore)
    const attention = [];
    if (myMetric.flags?.inactive) {
      attention.push(
        `Bạn đã không tương tác trên hệ thống môn học ${myMetric.inactiveDays} ngày qua. Hãy dành thời gian ôn bài nhé!`
      );
    }
    if (myMetric.flags?.lateSubmit) {
      attention.push(
        `Tỷ lệ nộp bài đúng hạn của bạn đang ở mức ${myMetric.onTimeRate}%. Hãy chủ động nộp bài sớm hơn hạn chót.`
      );
    }
    if (myMetric.flags?.gradeDrop) {
      attention.push(
        `Điểm số gần đây có sự sụt giảm nhẹ so với các bài trước đó. Hãy xem lại kiến thức các bài vừa qua.`
      );
    }
    if (myMetric.flags?.lowEngagement) {
      attention.push(
        `Thời lượng học tập của bạn (${myMetric.engagementHours}h) đang thấp hơn mức trung bình lớp (${metrics.summary.classAvgHours}h).`
      );
    }

    if (attention.length === 0) {
      attention.push("Bạn đang đi đúng hướng! Hãy tiếp tục duy trì phong độ học tập tích cực này.");
    }

    // 6. Phân bố nộp bài của tôi so với lớp (Submit Profile)
    const myBucketCounts = {
      "Trễ hạn": 0,
      "Dưới 24 giờ": 0,
      "1-3 ngày": 0,
      "Sớm hơn 3 ngày": 0,
      "Chưa xác minh hạn": 0,
      "Chưa nộp": 0,
    };

    myMetric.submissions?.forEach((sub) => {
      if (myBucketCounts[sub.bucket] !== undefined) {
        myBucketCounts[sub.bucket]++;
      }
    });

    const totalMySubs = myMetric.submissions?.length || 1;
    const totalClassSubs = metrics.summary.submissionBuckets.reduce(
      (sum, b) => sum + b.count,
      0
    ) || 1;

    const submitProfile = {
      mySubmitStyle: myMetric.submitStyle,
      myAvgLeadDays: myMetric.avgLeadDays,
      myOnTimeRate: myMetric.onTimeRate,
      submittedCount: myMetric.submittedCount,
      totalAssignments: myMetric.totalAssignments,
      bucketsComparison: [
        "Trễ hạn",
        "Dưới 24 giờ",
        "1-3 ngày",
        "Sớm hơn 3 ngày",
        "Chưa xác minh hạn",
        "Chưa nộp",
      ].map((bucketName) => {
        const myCount = myBucketCounts[bucketName] || 0;
        const classCount =
          metrics.summary.submissionBuckets.find((b) => b.bucket === bucketName)
            ?.count || 0;

        return {
          bucket: bucketName,
          myCount,
          myPct: Math.round((myCount / totalMySubs) * 100),
          classCount,
          classPct: Math.round((classCount / totalClassSubs) * 100),
        };
      }),
      mySubmissions: myMetric.submissions,
    };

    // 7. Scatter ẨN DANH (Chỉ trả tọa độ x, y và cờ isMe, KHÔNG chứa tên/mã/id của người khác)
    const anonymousClassPoints = metrics.students.map((s) => ({
      x: s.participationScore,
      y: s.avgGradePct,
      isMe: s.userKey === userKey,
    }));

    // 8. Đọc tương quan yếu tố nếu có từ bảng Correlation_Result
    let factorCorrelation = [];
    try {
      const [corrRows] = await pool.query(
        `SELECT Factor AS factor, R AS r, N AS n 
         FROM Correlation_Result 
         WHERE Course_Key = ? 
         ORDER BY ABS(R) DESC`,
        [targetCourseKey]
      );
      factorCorrelation = corrRows;
    } catch (error) {
      if (error.code !== "ER_NO_SUCH_TABLE") console.warn("Không thể đọc tương quan hành vi:", error.code || error.name);
    }

    return res.json({
      success: true,
      student: {
        userKey: student.User_Key,
        moodleUserId: student.Moodle_User_ID,
        fullName: student.Full_Name,
        username: student.Username,
      },
      currentCourse: metrics.course,
      courses: enrolledCourses,
      referenceDate: metrics.referenceDate,
      behavior: {
        mySegment: myMetric.segment,
        myCoords: {
          x: myMetric.participationScore,
          y: myMetric.avgGradePct,
        },
        myScores: {
          participationScore: myMetric.participationScore,
          avgGradePct: myMetric.avgGradePct,
          avgGrade10: myMetric.avgGrade10,
          engagementHours: myMetric.engagementHours,
          onTimeRate: myMetric.onTimeRate,
          avgLeadDays: myMetric.avgLeadDays,
        },
        thresholds: metrics.summary.thresholds,
        anonymousScatter: anonymousClassPoints,
        attention: attention.slice(0, 3),
        submitProfile,
        factorCorrelation,
      },
    });
  } catch (error) {
    console.error("Lỗi getStudentBehaviorProfile:", error);
    return res.status(500).json({
      success: false,
      message: "Không thể lấy hồ sơ hành vi học tập của sinh viên.",
    });
  }
}

// ======================================================
// 10. BẢNG XẾP HẠNG ẨN DANH TOÀN DIỆN (4 TIÊU CHÍ)
// GET /api/v1/student/leaderboard
// ======================================================
export async function getStudentLeaderboard(req, res) {
  try {
    const student = await resolveStudent(req);
    if (!student) {
      return res.status(404).json({ success: false, message: "Không tìm thấy sinh viên." });
    }

    const userKey = student.User_Key;
    const requestedCourseKey = req.query?.courseKey && req.query.courseKey !== "all"
      ? Number(req.query.courseKey)
      : null;

    // 1. Lấy danh sách môn học Active của sinh viên
    const [courses] = await pool.query(
      `SELECT
         dc.Course_Key AS courseKey,
         dc.Moodle_Course_ID AS courseId,
         dc.Course_Code AS code,
         dc.Course_Name AS name
       FROM Fact_Enrolment fe
       INNER JOIN Dim_Course dc ON dc.Course_Key = fe.Course_Key
       WHERE fe.User_Key = ? AND fe.Status = 'Active'
       ORDER BY dc.Course_Name`,
      [userKey]
    );

    if (courses.length === 0) {
      return res.json({
        success: true,
        courses: [],
        selectedCourseKey: "all",
        hasQuiz: false,
        weights: { grade: 0.5, onTime: 0.3125, quiz: 0, engagement: 0.1875 },
        mySummary: null,
        classAverages: { gradeScore: 0, onTimeRate: 0, quizAccuracy: 0, engagementScore: 0, compositeScore: 0 },
        entries: [],
      });
    }

    const targetCourseKeys = requestedCourseKey && courses.some((c) => c.courseKey === requestedCourseKey)
      ? [requestedCourseKey]
      : courses.map((c) => c.courseKey);

    const placeholders = targetCourseKeys.map(() => "?").join(", ");

    // 2. Lấy danh sách sinh viên cùng phạm vi môn học
    const [peerRows] = await pool.query(
      `SELECT DISTINCT fe.User_Key
       FROM Fact_Enrolment fe
       INNER JOIN Dim_User du ON du.User_Key = fe.User_Key
       WHERE fe.Course_Key IN (${placeholders})
         AND fe.Status = 'Active'
         AND du.Primary_Role = 'Student'
         AND du.Is_Active = 1`,
      targetCourseKeys
    );

    // 3. Điểm trung bình (Fact_Course_Grade)
    const [gradeRows] = await pool.query(
      `SELECT User_Key, ROUND(AVG(${gradePercentSql}) / 10, 2) AS avg_grade
       FROM Fact_Course_Grade
       WHERE Course_Key IN (${placeholders}) AND Grade IS NOT NULL
       GROUP BY User_Key`,
      targetCourseKeys
    );

    // 4. Tỷ lệ nộp bài đúng hạn (Student_Submission_Verified)
    const [subRows] = await pool.query(
      `SELECT
         User_Key,
         ${onTimePercentage} AS on_time_rate,
         ${verifiedActivities} AS verified_count
       FROM Student_Submission_Verified
       WHERE Course_Key IN (${placeholders}) AND Submission_Status = 'submitted'
       GROUP BY User_Key`,
      targetCourseKeys
    );

    // 5. Thời lượng tương tác / chuyên cần (Fact_Daily_Engagement)
    const [engRows] = await pool.query(
      `SELECT User_Key, ROUND(SUM(Time_Spent_Seconds) / 3600, 2) AS total_hours
       FROM Fact_Daily_Engagement
       WHERE Course_Key IN (${placeholders})
       GROUP BY User_Key`,
      targetCourseKeys
    );

    // 6. Độ chính xác Quiz dựa trên dữ liệu câu hỏi đã nạp.
    const [quizRows] = await pool.query(
      `SELECT User_Key, SUM(Earned_Mark) AS earned_mark, SUM(Max_Mark) AS max_mark
       FROM Fact_Quiz_Question_Attempt
       WHERE Course_Key IN (${placeholders})
       GROUP BY User_Key`,
      targetCourseKeys
    );

    const gradeMap = new Map(gradeRows.filter((row) => row.avg_grade != null).map((r) => [r.User_Key, Number(r.avg_grade)]));
    const subMap = new Map(
      subRows.map((r) => [r.User_Key, r.on_time_rate == null ? null : boundedScore(Number(r.on_time_rate))])
    );
    const timingCountMap = new Map(subRows.map((r) => [r.User_Key, Number(r.verified_count || 0)]));
    const engMap = new Map(engRows.map((r) => [r.User_Key, Number(r.total_hours || 0)]));
    const quizMap = new Map(
      quizRows.map((r) => {
        const maxM = Number(r.max_mark || 0);
        const earnedM = Number(r.earned_mark || 0);
        return [r.User_Key, maxM > 0 ? boundedScore((earnedM / maxM) * 100) : null];
      })
    );

    const hasQuiz = quizRows.some((r) => Number(r.max_mark || 0) > 0);
    const baseWeights = hasQuiz
      ? { grade: 0.4, onTime: 0.25, quiz: 0.2, engagement: 0.15 }
      : { grade: 0.5, onTime: 0.3125, quiz: 0, engagement: 0.1875 };
    // A comparative score cannot penalize students whose submission timing is unverified.
    const comparableTiming = peerRows.every((p) => subMap.get(p.User_Key) != null);
    const weights = comparableTiming ? baseWeights : {
      grade: baseWeights.grade / (1 - baseWeights.onTime), onTime: 0,
      quiz: baseWeights.quiz / (1 - baseWeights.onTime),
      engagement: baseWeights.engagement / (1 - baseWeights.onTime),
    };

    const maxHours = Math.max(
      1,
      ...peerRows.map((p) => engMap.get(p.User_Key) || 0)
    );

    const rawEntries = peerRows.map((p) => {
      const avgGrade = gradeMap.get(p.User_Key) ?? null;
      const gradeScore = avgGrade == null ? null : boundedScore(avgGrade * 10);
      const onTimeRate = subMap.get(p.User_Key) ?? null;
      const hours = engMap.get(p.User_Key) ?? 0;
      const engagementScore = boundedScore((hours / maxHours) * 100);
      const quizAccuracy = hasQuiz ? (quizMap.get(p.User_Key) ?? null) : null;

      const compositeScore = Number(
        boundedScore(
          (gradeScore ?? 0) * weights.grade +
          (onTimeRate ?? 0) * weights.onTime +
          (hasQuiz ? (quizAccuracy || 0) * weights.quiz : 0) +
          engagementScore * weights.engagement
        ).toFixed(1)
      );

      const isMe = p.User_Key === userKey;
      return {
        isMe,
        displayName: isMe ? student.Full_Name || "Bạn" : "Sinh viên ẩn danh",
        avgGrade,
        gradeScore: gradeScore == null ? null : Number(gradeScore.toFixed(1)),
        onTimeRate: onTimeRate == null ? null : Number(onTimeRate.toFixed(1)),
        verifiedTimingCount: timingCountMap.get(p.User_Key) ?? 0,
        quizAccuracy: quizAccuracy == null ? null : Number(quizAccuracy.toFixed(1)),
        hours,
        engagementScore: Number(engagementScore.toFixed(1)),
        compositeScore,
      };
    });

    rawEntries.sort((a, b) => b.compositeScore - a.compositeScore || (b.avgGrade ?? -1) - (a.avgGrade ?? -1));

    let rank = 0;
    const entries = rawEntries.map((item, idx) => {
      if (!idx || item.compositeScore !== rawEntries[idx - 1].compositeScore) rank = idx + 1;
      return { ...item, rank };
    });

    const totalStudents = entries.length || 1;
    const myEntry = entries.find((e) => e.isMe) || null;

    const avgOf = (key, digits = 1) => {
      const observed = entries.flatMap((entry) => entry[key] == null ? [] : [entry[key]]);
      return observed.length
        ? Number((observed.reduce((sum, value) => sum + value, 0) / observed.length).toFixed(digits))
        : null;
    };

    const classAverages = {
      avgGrade: avgOf("avgGrade", 2),
      gradeScore: avgOf("gradeScore"),
      onTimeRate: avgOf("onTimeRate"),
      quizAccuracy: hasQuiz ? avgOf("quizAccuracy") : null,
      hours: Number((entries.reduce((sum, e) => sum + Number(e.hours || 0), 0) / totalStudents).toFixed(1)),
      engagementScore: avgOf("engagementScore"),
      compositeScore: avgOf("compositeScore"),
    };

    let weakestCriterion = null;
    if (myEntry) {
      const candidates = [
        { key: "grade", label: "Điểm trung bình", score: myEntry.gradeScore, tab: "grade", detail: `${myEntry.avgGrade}/10` },
        { key: "onTime", label: "Tỷ lệ nộp bài đúng hạn", score: myEntry.onTimeRate, tab: "onTime", detail: `${myEntry.onTimeRate}%` },
        { key: "engagement", label: "Mức độ chuyên cần", score: myEntry.engagementScore, tab: "all", detail: `${myEntry.hours} giờ` },
      ];
      if (hasQuiz && myEntry.quizAccuracy != null) {
        candidates.push({
          key: "quiz",
          label: "Độ chính xác Quiz",
          score: myEntry.quizAccuracy ?? 0,
          tab: "quiz",
          detail: `${myEntry.quizAccuracy ?? 0}%`,
        });
      }
      candidates.sort((a, b) => (a.score ?? Infinity) - (b.score ?? Infinity));
      weakestCriterion = candidates.find((candidate) => candidate.score != null) ?? null;
    }

    const mySummary = myEntry
      ? {
          ...myEntry,
          totalStudents,
          topPct: Math.max(1, Math.round((myEntry.rank / totalStudents) * 100)),
          weakestCriterion,
        }
      : null;

    return res.json({
      success: true,
      courses,
      selectedCourseKey: requestedCourseKey ? String(requestedCourseKey) : "all",
      hasQuiz,
      weights,
      mySummary,
      classAverages,
      entries,
    });
  } catch (error) {
    console.error("Lỗi getStudentLeaderboard:", error);
    return res.status(500).json({
      success: false,
      message: "Không thể tải bảng xếp hạng ẩn danh.",
    });
  }
}

