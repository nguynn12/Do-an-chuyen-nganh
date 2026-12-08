import { clearAuthStorage } from "../services/studentAuth";
import DluHeader from "../../../shared/components/DluHeader";

export default function StudentHeader({ student, onSearch }) {

  const displayName =
    student?.fullName || localStorage.getItem("studentName") || "Sinh viên";
  const displayCode =
    student?.studentCode ||
    student?.username ||
    localStorage.getItem("studentUsername") ||
    "";

  const handleLogout = () => {
    clearAuthStorage();
    window.location.href = "/";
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
