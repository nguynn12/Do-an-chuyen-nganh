import bcrypt from "bcryptjs";
import pool from "../../config/database.js";

export async function activateStudent(username, password, newPassword) {
  if (process.env.LMS_STUDENT_ACTIVATION !== "true") return null;
  const [rows] = await pool.execute(
    `SELECT p.user_key, p.username, p.temporary_hash
     FROM student_account_activation p
     JOIN Dim_User u ON u.User_Key = p.user_key
     WHERE p.username = ? AND p.expires_at > NOW()
       AND u.Primary_Role = 'Student' AND u.Is_Active = 1`,
    [username],
  );
  const pending = rows[0];
  if (!pending || !await bcrypt.compare(password, pending.temporary_hash)) return null;
  if (newPassword === undefined) {
    return { status: 409, code: "PASSWORD_CHANGE_REQUIRED", message: "Hãy đặt mật khẩu mới để kích hoạt tài khoản." };
  }
  if (typeof newPassword !== "string" || newPassword.length < 12 ||
      Buffer.byteLength(newPassword, "utf8") > 72 || newPassword === password) {
    return { status: 400, code: "PASSWORD_CHANGE_REQUIRED", message: "Mật khẩu mới phải khác mật khẩu tạm, dài ít nhất 12 ký tự và tối đa 72 byte." };
  }

  const passwordHash = await bcrypt.hash(newPassword, 12);
  const db = await pool.getConnection();
  try {
    await db.beginTransaction();
    const [used] = await db.execute(
      "DELETE FROM student_account_activation WHERE user_key = ? AND temporary_hash = ? AND expires_at > NOW()",
      [pending.user_key, pending.temporary_hash],
    );
    if (used.affectedRows !== 1) {
      await db.rollback();
      return null;
    }
    const [created] = await db.execute(
      `INSERT INTO App_User_Account (User_Key, Username, Password_Hash, Role, Is_Active)
       SELECT User_Key, ?, ?, 'Student', 1 FROM Dim_User
       WHERE User_Key = ? AND Primary_Role = 'Student' AND Is_Active = 1
         AND NOT EXISTS (SELECT 1 FROM App_User_Account a WHERE a.User_Key = Dim_User.User_Key)`,
      [pending.username, passwordHash, pending.user_key],
    );
    if (created.affectedRows !== 1) throw new Error("Student profile is inactive");
    await db.commit();
    return { status: 200, code: "PASSWORD_CHANGED", message: "Đã đổi mật khẩu. Hãy đăng nhập bằng mật khẩu mới." };
  } catch (error) {
    await db.rollback();
    if (error.code === "ER_DUP_ENTRY") return null;
    throw error;
  } finally {
    db.release();
  }
}
