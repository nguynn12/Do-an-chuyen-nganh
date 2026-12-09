import express from "express";
import {
  login,
  loginWithMicrosoft,
  loginWithGoogle,
  getDemoSessionToken,
} from "../controllers/authController.js";

import { getSession, getAuthConfig } from "../controllers/studentSessionController.js";

import portalRouter from "./portalAuthRoutes.js";
const router = express.Router();
router.use("/portal", portalRouter);
router.get("/session", getSession);
router.get("/config", getAuthConfig);

router.post("/login", login);
router.post("/microsoft", loginWithMicrosoft);
router.post("/google", loginWithGoogle);
router.post("/demo-token", getDemoSessionToken);

export default router;
