import pool from "../../config/database.js";
import { authenticateSession } from "../services/accountService.js";

function requireRole(role) {
  return async (req, res, next) => {
    let user;
    try {
      user = await authenticateSession(req);
    } catch (error) {
      console.error("[Auth] Account verification failed", error.code || error.name);
      return res.status(503).json({ success: false, message: "Chưa thể xác minh phiên đăng nhập." });
    }
    if (!user) {
      return res.status(401).json({ success: false, message: "Phiên đăng nhập không còn hiệu lực." });
    }
    if (user.role !== role) {
      return res.status(403).json({ success: false, message: "Tài khoản không có quyền truy cập tính năng này." });
    }
    req[role] = user;
    next();
  };
}

export const requireStudentAuth = requireRole("student");
export const requireStrictStudentAuth = requireStudentAuth;
export const requireTeacherAuth = requireRole("teacher");

/**
 * Middleware kiểm tra phân quyền giảng dạy môn học thực tế
 * Xác minh xem giảng viên (theo moodleUserId từ token) có thực sự được phân công dạy courseId hay không.
 * Từ chối 403 nếu không được phân công.
 */
export async function requireCourseTeacher(req, res, next) {
  // 1. Chạy xác thực danh tính trước
  await requireTeacherAuth(req, res, async () => {
    try {
      const courseIdRaw =
        req.params?.courseId ??
        req.body?.courseId ??
        req.query?.courseId;

      if (!courseIdRaw) {
        return res.status(400).json({
          success: false,
          message: "Vui lòng cung cấp mã môn học (courseId).",
        });
      }

      const courseId = Number(courseIdRaw);
      if (Number.isNaN(courseId) || courseId <= 0) {
        return res.status(400).json({
          success: false,
          message: "Mã môn học (courseId) không hợp lệ.",
        });
      }

      const moodleTeacherId = req.teacher.moodleUserId;

      // 2. Tra cứu quyền giảng dạy thực tế trong CSDL
      const [rows] = await pool.query(
        `
        SELECT
          dc.Course_Key,
          dc.Moodle_Course_ID,
          dc.Course_Code,
          dc.Course_Name
        FROM lms_moodle_source.mdl_role_assignments ra
        INNER JOIN lms_moodle_source.mdl_role r
          ON r.id = ra.roleid
        INNER JOIN lms_moodle_source.mdl_context ctx
          ON ctx.id = ra.contextid
          AND ctx.contextlevel = 50
        INNER JOIN Dim_Course dc
          ON dc.Moodle_Course_ID = ctx.instanceid
        WHERE ra.userid = ?
          AND (dc.Course_Key = ? OR dc.Moodle_Course_ID = ?)
          AND r.shortname IN ('editingteacher', 'teacher')
        LIMIT 1
        `,
        [moodleTeacherId, courseId, courseId]
      );

      if (rows.length === 0) {
        return res.status(403).json({
          success: false,
          message: `Từ chối truy cập: Giảng viên '${req.teacher.username}' không được phân công giảng dạy môn học có mã '${courseId}'.`,
        });
      }

      // Gắn thông tin môn học đã kiểm chứng vào request
      req.course = rows[0];
      next();
    } catch (error) {
      console.error("[Auth Middleware] Lỗi kiểm tra phân quyền môn học:", error);
      return res.status(500).json({
        success: false,
        message: "Lỗi hệ thống khi xác thực quyền môn học.",
        error: error.message,
      });
    }
  });
}

