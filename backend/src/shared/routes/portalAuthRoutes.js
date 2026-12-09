
import express from "express";
import { getAuthConfig, getSession, login, loginWithGoogle } from "../controllers/studentSessionController.js";

const router = express.Router();

router.use((_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

function requireJson(req, res, next) {
  if (!req.is("application/json")) {
    return res.status(415).json({ success: false, message: "Yêu cầu dữ liệu JSON." });
  }
  const origin = req.get("origin");
  if (origin && origin !== `${req.protocol}://${req.get("host")}`) {
    return res.status(403).json({ success: false, message: "Nguồn yêu cầu đăng nhập không hợp lệ." });
  }
  next();
}

router.get("/config", getAuthConfig);
router.get("/session", getSession);
router.post("/login", requireJson, login);
router.post("/google", requireJson, loginWithGoogle);

export default router;
