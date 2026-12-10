import Header from "../Header";
import Sidebar from "../Sidebar";
import { getTeacherSession } from "../../services/authService";

function LoadingScreen({ title }) {
  return (
    <div className="app">
      <Header teacher={getTeacherSession()} />
      <Sidebar />
      <main className="page">
        <div className="main-content">
          <h1>{title}</h1>
          <p role="status">Đang tải dữ liệu…</p>
        </div>
      </main>
    </div>
  );
}

export default LoadingScreen;
