import { clearAuthStorage, getStudentSession } from "../services/studentAuth";
import DluHeader from "../../../shared/components/DluHeader";

export default function StudentHeader({ student, onSearch }) {

  const account = getStudentSession();
  const displayName =
    student?.fullName || account?.fullName || "Sinh viên";
  const displayCode =
    student?.studentCode ||
    student?.username ||
    account?.username ||
    "";

  const handleLogout = () => {
    clearAuthStorage();
    window.location.replace("/login");
  };

  return (
    <DluHeader
      role="student"
      user={{
        fullName: displayName,
        code: displayCode,
        cohort: student?.cohort || "Khoa CNTT",
        subText: `MSSV: ${displayCode || "—"} • ${student?.cohort || "Khoa CNTT"}`,
      }}
      searchPlaceholder="Tìm kiếm học phần..."
      onSearch={onSearch}
      onLogout={handleLogout}
    />
  );
}
