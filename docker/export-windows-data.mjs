import { spawn } from "node:child_process";
import { constants } from "node:fs";
import { copyFile, mkdir, mkdtemp, readFile, rm, rmdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(new URL("../backend/package.json", import.meta.url));
const { parse } = require("dotenv");
const serverEnv = parse(await readFile(new URL("../backend/.env", import.meta.url)));
const address = serverEnv.DB_HOST || "localhost";
if (!["localhost", "127.0.0.1", "::1"].includes(address)) {
  throw new Error("File backend/.env phải trỏ đến MySQL cục bộ trên Windows.");
}
if (!serverEnv.DB_USER || !serverEnv.DB_PASSWORD) {
  throw new Error("Thiếu DB_USER hoặc DB_PASSWORD trong backend/.env.");
}

const dump = process.argv[2]
  || "C:/Program Files/MySQL/MySQL Server 8.0/bin/mysqldump.exe";
const target = fileURLToPath(new URL("./local-data/windows.sql", import.meta.url));
await mkdir(dirname(target), { recursive: true });
const scratch = await mkdtemp(join(dirname(target), ".export-"));
const temporarySnapshot = join(scratch, "windows.sql");

try {
  const args = [
    "--protocol=TCP", "--host=" + address, "--port=" + (serverEnv.DB_PORT || "3306"),
    "--user=" + serverEnv.DB_USER, "--default-character-set=utf8mb4", "--single-transaction",
    "--skip-lock-tables", "--no-tablespaces", "--set-gtid-purged=OFF",
    "--result-file=" + temporarySnapshot, "--databases", "lms_moodle_source", "lms_datawarehouse",
  ];
  await new Promise((resolve, reject) => {
    const child = spawn(dump, args, {
      stdio: ["ignore", "ignore", "inherit"],
      env: { ...process.env, MYSQL_PWD: serverEnv.DB_PASSWORD },
      windowsHide: true,
    });
    child.once("error", reject);
    child.once("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`mysqldump kết thúc với mã ${code}`));
    });
  });
  await copyFile(temporarySnapshot, target, constants.COPYFILE_EXCL);
  console.log("Đã lưu snapshot cục bộ vào docker/local-data/windows.sql.");
} finally {
  // This directory is owned exclusively by this invocation and only holds one file.
  await rm(temporarySnapshot, { force: true });
  await rmdir(scratch);
}
