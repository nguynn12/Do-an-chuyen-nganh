import express from "express";
import { apiKeyMiddleware } from "../middlewares/apiKeyMiddleware.js";
import {
  verifyKey,
  getStudentStudyCoach,
  explainWrongQuizQuestion,
} from "../controllers/studentAIController.js";

import { requireStrictStudentAuth } from "../../shared/middleware/authMiddleware.js";

const router = express.Router();
router.use(requireStrictStudentAuth);

/**
 * 1. Ping xác thực API Key
 * POST /api/ai/verify-key
 */
router.post("/verify-key", apiKeyMiddleware, verifyKey);

/**
 * 2. Cố vấn học tập cá nhân hóa cho sinh viên
 * GET /api/ai/student/coach
 */
function managedKey(req, res, next) {
  req.aiKey = (process.env.GEMINI_API_KEY || "").trim();
  next();
}
router.get("/student/coach", getStudentStudyCoach);

/**
 * 3. Giải thích chuyên sâu câu hỏi Quiz làm sai / bỏ trống
 * POST /api/ai/student/explain-question
 */
router.post(
  "/student/explain-question",
  managedKey,
  explainWrongQuizQuestion
);

export default router;

