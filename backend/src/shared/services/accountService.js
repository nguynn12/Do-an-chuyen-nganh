
import pool from "../../config/database.js";
import { verifyAuthToken } from "./tokenService.js";

const ACCOUNT_COLUMNS = `
  SELECT a.Username, a.Password_Hash, a.Role, a.Is_Active AS Account_Is_Active,
         u.User_Key, u.Moodle_User_ID, u.Full_Name, u.Email, u.Primary_Role,
         u.Is_Active AS User_Is_Active
  FROM App_User_Account a
  INNER JOIN Dim_User u ON u.User_Key = a.User_Key
`;

export async function findAccounts(field, identifier) {
  const column = field === "email" ? "u.Email" : "a.Username";
  const [rows] = await pool.execute(
    `${ACCOUNT_COLUMNS} WHERE LOWER(${column}) = LOWER(?) LIMIT 2`,
    [identifier],
  );
  return rows;
}

function normalizeRole(value) {
  switch (String(value ?? "").toLowerCase().trim()) {
    case "teacher":
    case "giangvien":
      return "teacher";
    case "student":
    case "sinhvien":
      return "student";
    default:
      return null;
  }
}

export function toActiveUser(account) {
  const role = normalizeRole(account?.Role);
  if (!role || !account.Account_Is_Active || !account.User_Is_Active) return null;
  return {
    userKey: account.User_Key,
    moodleUserId: account.Moodle_User_ID,
    username: account.Username,
    fullName: account.Full_Name,
    email: account.Email,
    role,
    primaryRole: account.Primary_Role,
  };
}

export async function authenticateSession(req) {
  const token = req.get("authorization")?.match(/^Bearer\s+(\S+)$/i)?.[1];
  const payload = verifyAuthToken(token);
  if (!payload?.exp || typeof payload.username !== "string") return null;

  const accounts = await findAccounts("username", payload.username);
  const user = accounts.length === 1 ? toActiveUser(accounts[0]) : null;
  if (
    !user ||
    String(user.userKey) !== String(payload.userKey) ||
    user.role !== normalizeRole(payload.role)
  ) return null;
  return user;
}

export async function requireStrictStudentAuth(req, res, next) {
  try {
    const user = await authenticateSession(req);
    if (!user) return res.status(401).json({ success: false });
    if (user.role !== "student") return res.status(403).json({ success: false });
    req.student = user;
    return next();
  } catch (error) {
    return next(error);
  }
}
