
import express from "express";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const projectRoot = fileURLToPath(new URL("../../", import.meta.url));
const teacherDist = path.join(projectRoot, "Frontend/GiangVien/dist");
const studentDist = path.join(projectRoot, "Frontend/SinhVien/dist");
const loginEntry = path.join(teacherDist, "login.html");

export function setupFrontendServing(app) {
  if (process.env.SERVE_FRONTEND === "false") return;

  app.get(["/", "/dang-nhap", "/sinhvien/dang-nhap", "/giangvien/dang-nhap", "/giangvien/login.html"], (_req, res) => {
    res.redirect(302, "/login");
  });

  const microsoftBridge = path.join(teacherDist, "auth.html");
  app.get("/auth.html", (_req, res, next) => {
    if (!fs.existsSync(microsoftBridge)) return next();
    res.set("Cache-Control", "no-store");
    return res.sendFile(microsoftBridge);
  });

  const hasLogin = fs.existsSync(loginEntry);
  app.get("/login", (_req, res) => {
    if (!hasLogin) {
      return res.status(503).type("text").send("Thiếu Frontend/GiangVien/dist/login.html. Hãy chạy npm run build:all.");
    }
    res.set("Cache-Control", "no-cache");
    return res.sendFile(loginEntry);
  });

  for (const [base, dist] of [["/giangvien", teacherDist], ["/sinhvien", studentDist]]) {
    const index = path.join(dist, "index.html");
    if (!fs.existsSync(index)) {
      console.warn(`[Frontend] Thiếu ${index}. Hãy chạy npm run build:all.`);
      continue;
    }

    // Includes the public Microsoft callback at /giangvien/auth.html.
    app.use(base, express.static(dist, { index: false, redirect: false }));
    app.get([base, `${base}/{*splat}`], (req, res, next) => {
      if (path.extname(req.path) || req.path.startsWith(`${base}/assets/`)) return next();
      return res.sendFile(index);
    });
  }
}

export default setupFrontendServing;
