import { fileURLToPath } from "node:url";

process.chdir(fileURLToPath(new URL("../", import.meta.url)));
process.env.DB_NAME = "lms_warehouse_pilot";
process.env.LMS_STUDENT_ACTIVATION = "true";
process.env.ENABLE_DEMO_TOKEN = "false";
process.env.NOTIFICATION_EMAIL_ENABLED = "false";

const { default: pool } = await import("../src/config/database.js");
const schemas = {
  lms_moodle_source: "lms_moodle_pilot",
  lms_datawarehouse: "lms_warehouse_pilot",
};

function usePilotSchemas(connection) {
  for (const method of ["query", "execute"]) {
    const execute = connection[method].bind(connection);
    connection[method] = (sql, ...parameters) => execute(
      typeof sql === "string" ? sql.replace(/\blms_moodle_source\b|\blms_datawarehouse\b/g, name => schemas[name]) : sql,
      ...parameters,
    );
  }
  return connection;
}

usePilotSchemas(pool);
const getConnection = pool.getConnection.bind(pool);
pool.getConnection = async () => usePilotSchemas(await getConnection());

const { default: app } = await import("../src/app.js");
const { default: express } = await import("express");
const studentApi = express();
studentApi.use((req, res, next) => {
  if (req.path.startsWith("/api/auth/") || /^\/api\/(?:v1\/)?student(?:\/|$)/.test(req.path)) return next();
  return res.sendStatus(404);
});
studentApi.use(app);
studentApi.listen(Number(process.env.LMS_PILOT_STUDENT_PORT || 3296), "127.0.0.1");
