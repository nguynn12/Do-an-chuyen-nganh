import { useNavigate } from "react-router-dom";
import DluHeader from "../../../shared/components/DluHeader";
import { clearTeacherSession } from "../services/authService";

function Header({ teacher = {} }) {
  const navigate = useNavigate();

  const goToProfile = () => {
    navigate("/ho-so");
  };

  const handleLogout = () => {
    clearTeacherSession();
    window.location.replace("/login");
  };

  return (
    <DluHeader
      role="teacher"
      user={{
        fullName: teacher?.fullName,
        degree: teacher?.degree,
        initials: teacher?.initials,
        subText: "Giảng viên",
      }}
      onProfileClick={goToProfile}
      onLogout={handleLogout}
    />
  );
}

export default Header;
