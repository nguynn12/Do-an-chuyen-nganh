import pool from "../../config/database.js";

const statuses = new Set(["pending", "in_progress", "closed"]);

function isValidReviewDate(value) {
  if (value === null) return true;
  if (typeof value !== "string" || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export async function studentSupportFollowup(req, res) {
  const courseKey = req.course.Course_Key;
  const studentKey = Number(req.params.studentId);
  const teacherKey = req.teacher.userKey;
  if (!Number.isSafeInteger(studentKey) || studentKey <= 0) {
    return res.status(400).json({ success: false, message: "Mã sinh viên không hợp lệ." });
  }

  try {
    const [enrolments] = await pool.query(
      `SELECT 1 FROM Fact_Enrolment e
       JOIN Dim_User u ON u.User_Key = e.User_Key
       WHERE e.Course_Key = ? AND e.User_Key = ? AND e.Status = 'Active'
         AND LOWER(u.Primary_Role) = 'student' LIMIT 1`,
      [courseKey, studentKey]
    );
    if (!enrolments.length) {
      return res.status(404).json({ success: false, message: "Sinh viên không có ghi danh đang hoạt động trong môn." });
    }

    const keys = [courseKey, studentKey, teacherKey];
    if (req.method === "PUT") {
      const { status, note, reviewDate } = req.body ?? {};
      if (!statuses.has(status) || typeof note !== "string" || note.length > 2000 || !isValidReviewDate(reviewDate)) {
        return res.status(400).json({ success: false, message: "Kiểm tra trạng thái, ngày xem lại và ghi chú tối đa 2.000 ký tự." });
      }
      const followup = { status, note: note.trim(), reviewDate };
      const values = [followup.status, followup.note, followup.reviewDate];
      await pool.query(
        `INSERT INTO student_support_followup
           (Course_Key, Student_User_Key, Teacher_User_Key, Support_Status, Note, Review_Date)
         VALUES (?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE Support_Status = ?, Note = ?, Review_Date = ?`,
        [...keys, ...values, ...values]
      );
      return res.json({ success: true, followup });
    }

    const [rows] = await pool.query(
      `SELECT Support_Status AS status, Note AS note, DATE_FORMAT(Review_Date, '%Y-%m-%d') AS reviewDate
       FROM student_support_followup
       WHERE Course_Key = ? AND Student_User_Key = ? AND Teacher_User_Key = ?`,
      keys
    );
    return res.json({ success: true, followup: rows[0] ?? null });
  } catch (error) {
    console.error("Lỗi theo dõi hỗ trợ sinh viên:", error.code);
    return res.status(500).json({ success: false, message: "Không thể truy cập hồ sơ hỗ trợ. Vui lòng thử lại." });
  }
}
