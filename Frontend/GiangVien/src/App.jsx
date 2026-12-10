import { lazy, Suspense, useEffect } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { clearTeacherSession } from "./services/authService";

import ProtectedRoute from "./components/ProtectedRoute";
import "./styles/TeacherPageBackground.css";

import { LoginRedirect } from "../../shared/components/LmsSessionGate.jsx";
import FloatingClassroomChat from './components/ai-assistant/FloatingClassroomChat';

// ============================================================
// THÊM - TRANG SO SÁNH LỚP HỌC
// ============================================================
import './styles/TeacherDesignSystem.css';


const TeacherOverview = lazy(() => import("./pages/TeacherOverview"));
const TeachingSchedule = lazy(() => import("./pages/TeachingSchedule"));
const Courses = lazy(() => import("./pages/Courses"));
const Grading = lazy(() => import("./pages/Grading"));
const ClassManagement = lazy(() => import("./pages/ClassManagement"));
const Messages = lazy(() => import("./pages/Messages"));
const Support = lazy(() => import("./pages/Support"));
const Analytics = lazy(() => import("./pages/Analytics"));
const TeacherProfile = lazy(() => import("./pages/TeacherProfile"));
const AssignmentManagement = lazy(() => import("./pages/AssignmentManagement"));
const ClassComparison = lazy(() => import("./pages/ClassComparison/ClassComparison"));

function PrivatePage({ children }) {
  return <ProtectedRoute><div className="teacher-page-background"><Suspense fallback={<p className="teacher-route-loading" role="status">Đang tải trang…</p>}>{children}</Suspense><FloatingClassroomChat /></div></ProtectedRoute>;
}


function App() {

  useEffect(() => {
    // Khi nhận thông báo phiên đăng nhập LMS hết hạn (401)
    // Tự động dọn dẹp phiên LMS nội bộ và điều hướng về trang đăng nhập
    // TUÂN THỦ: Bảo toàn nguyên vẹn token Microsoft MSAL trong sessionStorage
    const handleAuthExpired = () => {
      clearTeacherSession();
      window.location.replace("/login");
    };

    window.addEventListener("lms-teacher-auth-expired", handleAuthExpired);
    return () => {
      window.removeEventListener("lms-teacher-auth-expired", handleAuthExpired);
    };
  }, []);

  return (
    <Routes>

      {/* =====================================================
          ĐĂNG NHẬP
      ===================================================== */}

      <Route
        path="/dang-nhap"
        element={<LoginRedirect />}
      />


      {/* =====================================================
          TỔNG QUAN
      ===================================================== */}

      <Route
        path="/"
        element={
          <PrivatePage>
            <TeacherOverview />
          </PrivatePage>
        }
      />


      {/* =====================================================
          KHÓA HỌC
      ===================================================== */}

      <Route
        path="/khoa-hoc"
        element={
          <PrivatePage>
            <Courses />
          </PrivatePage>
        }
      />


      {/* =====================================================
          QUẢN LÝ LỚP
      ===================================================== */}

      <Route
        path="/quan-ly-lop/:courseId"
        element={
          <PrivatePage>
            <ClassManagement />
          </PrivatePage>
        }
      />


      {/* =====================================================
          THEO DÕI CHẤM ĐIỂM
      ===================================================== */}

      <Route
        path="/cham-diem/:courseId"
        element={
          <PrivatePage>
            <Grading />
          </PrivatePage>
        }
      />

      <Route
        path="/cham-diem"
        element={
          <PrivatePage>
            <Grading />
          </PrivatePage>
        }
      />


      {/* =====================================================
          QUẢN LÝ BÀI TẬP, GIAO BÀI & CHẤM ĐIỂM (MODULE MẠNH)
      ===================================================== */}

      <Route
        path="/quan-ly-bai-tap"
        element={
          <PrivatePage>
            <AssignmentManagement />
          </PrivatePage>
        }
      />

      <Route
        path="/quan-ly-bai-tap/:courseId"
        element={
          <PrivatePage>
            <AssignmentManagement />
          </PrivatePage>
        }
      />

      <Route
        path="/bai-cho-cham"
        element={
          <PrivatePage>
            <AssignmentManagement />
          </PrivatePage>
        }
      />


      {/* =====================================================
          THÔNG BÁO HỆ THỐNG
      ===================================================== */}

      <Route
        path="/tin-nhan"
        element={
          <PrivatePage>
            <Messages />
          </PrivatePage>
        }
      />


      {/* =====================================================
          HỖ TRỢ
      ===================================================== */}

      <Route
        path="/ho-tro"
        element={
          <PrivatePage>
            <Support />
          </PrivatePage>
        }
      />

      <Route
        path="/yeu-cau-ho-tro"
        element={
          <PrivatePage>
            <Support />
          </PrivatePage>
        }
      />


      {/* =====================================================
          LỊCH GIẢNG DẠY
      ===================================================== */}

      <Route
        path="/lich"
        element={
          <PrivatePage>
            <TeachingSchedule />
          </PrivatePage>
        }
      />


      {/* =====================================================
          POWER BI - PHÂN TÍCH
      ===================================================== */}

      <Route
        path="/phan-tich"
        element={
          <PrivatePage>
            <Analytics />
          </PrivatePage>
        }
      />

      {/* =====================================================
          AI DASHBOARD STUDIO
      ===================================================== */}

      <Route
        path="/ai-studio"
        element={
          <PrivatePage>
            <Analytics defaultStudioOpen={true} />
          </PrivatePage>
        }
      />


      {/* =====================================================
          HỒ SƠ GIẢNG VIÊN
      ===================================================== */}

      <Route
        path="/ho-so"
        element={
          <PrivatePage>
            <TeacherProfile />
          </PrivatePage>
        }
      />


      {/* =====================================================
          SO SÁNH LỚP HỌC
          
          Ví dụ URL:
          /so-sanh-lop
            ?courseA=12
            &cohortA=K47
            &courseB=10
            &cohortB=K45
      ===================================================== */}

      <Route
        path="/so-sanh-lop"
        element={
          <PrivatePage>
            <ClassComparison />
          </PrivatePage>
        }
      />


      {/* =====================================================
          ROUTE KHÔNG TỒN TẠI
      ===================================================== */}

      <Route
        path="*"
        element={
          <Navigate
            to="/"
            replace
          />
        }
      />

    </Routes>
  );
}


export default App;
