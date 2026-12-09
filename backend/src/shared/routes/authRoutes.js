import express from "express";
import {
  login,
  loginWithMicrosoft,
  loginWithGoogle,
  getDemoSessionToken,
} from "../controllers/authController.js";
import { authenticateSession } from "../services/accountService.js";

const router = express.Router();

router.get("/session", async (req, res, next) => {
  res.set("Cache-Control", "no-store");
  try {
    const user = await authenticateSession(req);
    if (!user) return res.status(401).json({ success: false });
    return res.json({ success: true, user });
  } catch (error) {
    return next(error);
  }
});

router.post("/login", login);
router.post("/microsoft", loginWithMicrosoft);
router.post("/google", loginWithGoogle);
router.post("/demo-token", getDemoSessionToken);

export default router;