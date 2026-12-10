import express from "express";
import { requireStudentAuth } from "../../shared/middleware/authMiddleware.js";
import forumRoutes from "./forumRoutes.js";
import {
  getStudentDashboardSummary,
  getStudentCourses,
  getStudentCourseDetail,
  getStudentGrades,
  getStudentSubmissions,
  getStudentEngagement,
  getStudentBenchmark,
  getStudentBehaviorProfile,
  getStudentLeaderboard,
} from "../controllers/studentController.js";
import { getStudentQuizAnalysis } from "../controllers/studentQuizController.js";

const router = express.Router();

router.use("/forum", forumRoutes);

// BẢO MẬT: Bắt buộc xác thực vai trò Sinh viên với Bearer Token cho toàn bộ API phân hệ Sinh viên
router.use(requireStudentAuth);


// 1. Dashboard summary
router.get("/dashboard-summary", getStudentDashboardSummary);

// 2. Courses list
router.get("/courses", getStudentCourses);

// 3. Course detail
router.get("/courses/:courseId", getStudentCourseDetail);

// 4. Grades
router.get("/grades", getStudentGrades);

// 5. Submissions
router.get("/submissions", getStudentSubmissions);

// 6. Engagement
router.get("/engagement", getStudentEngagement);

// 7. Peer Benchmark & Percentile (So sánh ẩn danh với lớp)
router.get("/benchmark", getStudentBenchmark);

// 8. Hồ sơ hành vi của tôi (Behavior Profile)
router.get("/behavior-profile", getStudentBehaviorProfile);

// 9. Quiz Wrong Questions Analysis (Phân tích câu hỏi làm sai trong Quiz)
router.get("/quiz-analysis", getStudentQuizAnalysis);

// 10. Bảng xếp hạng ẩn danh toàn diện (4 tiêu chí)
router.get("/leaderboard", getStudentLeaderboard);

export default router;

