import DluUnifiedLogin from "../../../shared/components/DluUnifiedLogin";
import { saveLmsSession } from "../../../shared/lmsSession.js";

function saveStudentLogin(user, remember, token) {
  saveLmsSession({ user: { ...user, role: "student" }, token }, remember);
}

export default function StudentLogin() {
  return <DluUnifiedLogin portal="student" onSaveSession={saveStudentLogin} />;
}
