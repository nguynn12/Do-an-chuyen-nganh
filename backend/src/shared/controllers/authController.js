
import bcrypt from "bcryptjs";
import { OAuth2Client } from "google-auth-library";
import { authenticateSession, findAccounts, toActiveUser } from "../services/accountService.js";
import { generateAuthToken } from "../services/tokenService.js";

const google = new OAuth2Client();
const invalidCredentials = "Tên đăng nhập hoặc mật khẩu không đúng.";

function sendSession(res, user) {
  const { userKey, moodleUserId, username, role } = user;
  const token = generateAuthToken({ userKey, moodleUserId, username, role });
  return res.json({ success: true, token, user });
}

function authError(res, status, message) {
  return res.status(status).json({ success: false, message });
}

export async function login(req, res) {
  const { username, password } = req.body ?? {};
  if (
    typeof username !== "string" || !username.trim() || username.trim().length > 320 ||
    typeof password !== "string" || !password || password.length > 1024
  ) {
    return authError(res, 400, "Vui lòng nhập tên đăng nhập và mật khẩu hợp lệ.");
  }

  try {
    const identifier = username.trim();
    let accounts = await findAccounts("username", identifier);
    if (!accounts.length && identifier.includes("@")) {
      accounts = await findAccounts("email", identifier);
    }
    if (accounts.length > 1) {
      return authError(res, 409, "Định danh liên kết với nhiều tài khoản. Vui lòng kiểm tra tên đăng nhập.");
    }
    return await verifyPassword(res, accounts[0], password);
  } catch (error) {
    console.error("[Auth] Password login failed", error.code || error.name);
    return authError(res, 500, "Không thể đăng nhập. Vui lòng thử lại.");
  }
}

async function verifyPassword(res, account, password) {
  const user = toActiveUser(account);
  if (!user || !account.Password_Hash || !(await bcrypt.compare(password, account.Password_Hash))) {
    return authError(res, 401, invalidCredentials);
  }
  return sendSession(res, user);
}

export function getAuthConfig(_req, res) {
  return res.json({ googleClientId: process.env.GOOGLE_CLIENT_ID?.trim() || null });
}

export async function loginWithGoogle(req, res) {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  if (!clientId) return authError(res, 503, "Đăng nhập bằng Google chưa khả dụng.");

  const { credential } = req.body ?? {};
  if (typeof credential !== "string" || !credential || credential.length > 8192) {
    return authError(res, 400, "Thiếu mã xác thực Google hợp lệ.");
  }

  let profile;
  try {
    const ticket = await google.verifyIdToken({ idToken: credential, audience: clientId });
    profile = ticket.getPayload();
  } catch {
    return authError(res, 401, "Không thể xác minh tài khoản Google.");
  }

  const email = profile?.email?.trim().toLowerCase();
  if (!email || profile.email_verified !== true || !(email.endsWith("@gmail.com") || profile.hd)) {
    return authError(res, 401, "Email này cần được xác thực bằng tên đăng nhập và mật khẩu LMS.");
  }

  try {
    const accounts = await findAccounts("email", email);
    const user = accounts.length === 1 ? toActiveUser(accounts[0]) : null;
    if (!user) return authError(res, 403, "Không tìm thấy tài khoản LMS đang hoạt động cho email này.");
    return sendSession(res, user);
  } catch (error) {
    console.error("[Auth] Google account lookup failed", error.code || error.name);
    return authError(res, 500, "Không thể đăng nhập. Vui lòng thử lại.");
  }
}

export async function getSession(req, res) {
  try {
    const user = await authenticateSession(req);
    if (!user) return authError(res, 401, "Phiên đăng nhập không còn hiệu lực.");
    return res.json({ success: true, user });
  } catch (error) {
    console.error("[Auth] Session check failed", error.code || error.name);
    return authError(res, 503, "Chưa thể xác minh phiên đăng nhập. Vui lòng thử lại.");
  }
}
