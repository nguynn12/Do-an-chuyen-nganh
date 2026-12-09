import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import bcrypt from "bcryptjs";

const backendDir = fileURLToPath(new URL("../", import.meta.url));
process.chdir(backendDir);
process.env.DB_NAME = "lms_warehouse_pilot";
const { default: pool } = await import("../src/config/database.js");
const db = await pool.getConnection();
try {
  const [[schema]] = await db.query("SELECT DATABASE() AS name");
  if (schema.name !== "lms_warehouse_pilot") throw new Error("Unexpected database");
  const migration = readFileSync(new URL("../../Database/42_create_student_account_activation.sql", import.meta.url), "utf8");
  await db.query(migration);
  const [students] = await db.query(
    `SELECT u.User_Key AS userKey, SUBSTRING(u.Username, 3) AS username
     FROM Dim_User u
     WHERE u.Primary_Role = 'Student' AND u.Is_Active = 1
       AND u.Username REGEXP '^sv[0-9]+$'
       AND NOT EXISTS (
         SELECT 1 FROM App_User_Account a
         WHERE a.User_Key = u.User_Key OR BINARY a.Username = BINARY SUBSTRING(u.Username, 3)
       )
       AND NOT EXISTS (
         SELECT 1 FROM student_account_activation p
         WHERE p.user_key = u.User_Key OR BINARY p.username = BINARY SUBSTRING(u.Username, 3)
       )`,
  );
  if (!students.length) {
    console.log("No new accounts to provision.");
  } else {
    const credentials = [];
    const values = [];
    for (const { userKey, username } of students) {
      const password = randomBytes(18).toString("base64url");
      credentials.push({ username, temporaryPassword: password });
      values.push([userKey, username, await bcrypt.hash(password, 10)]);
    }
    const destination = path.resolve(backendDir, "../.lms-private");
    mkdirSync(destination, { recursive: true });
    const file = path.join(destination, `student-activation-${randomBytes(6).toString("hex")}.dpapi`);
    const encrypted = execFileSync("pwsh.exe", [
      "-NoProfile", "-NonInteractive", "-Command",
      "$text = [Console]::In.ReadToEnd(); ConvertFrom-SecureString (ConvertTo-SecureString $text -AsPlainText -Force)",
    ], { input: JSON.stringify(credentials), encoding: "utf8", windowsHide: true }).trim();
    if (!/^[0-9a-f]+$/i.test(encrypted)) throw new Error("Could not encrypt the credentials");

    await db.beginTransaction();
    await db.query(
      `INSERT INTO student_account_activation (user_key, username, temporary_hash, expires_at)
       SELECT batch.user_key, batch.username, batch.temporary_hash, DATE_ADD(NOW(), INTERVAL 7 DAY)
       FROM JSON_TABLE(?, '$[*]' COLUMNS (
         user_key INT PATH '$[0]', username VARCHAR(100) PATH '$[1]', temporary_hash VARCHAR(255) PATH '$[2]'
       )) batch`,
      [JSON.stringify(values)],
    );
    writeFileSync(file, encrypted, { flag: "wx" });
    await db.commit();
    console.log(JSON.stringify({ provisioned: students.length, encryptedFile: file }));
  }
} catch (error) {
  await db.rollback();
  throw error;
} finally {
  db.release();
  await pool.end();
}
