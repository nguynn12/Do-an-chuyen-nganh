import { lazy, Suspense, useEffect, useState } from "react";
import {
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useOutletContext,
  useSearchParams,
} from "react-router-dom";
import "./styles/StudentDashboard.css";

import StudentSidebar from "./components/StudentSidebar";
import StudentSectionPage from "./components/StudentSectionPage";
import StudentHeader from "./components/StudentHeader";
import StudentProtectedRoute from "./components/StudentProtectedRoute";
import { AIKeyProvider } from "./context/AIKeyContext";
import AIKeyModal from "./components/AIKeyModal";
import AIStudyCoachWidget from "./components/AIStudyCoachWidget";
import StudentPageHeading from "./components/StudentPageHeading";

import { LoginRedirect } from "../../shared/components/LmsSessionGate.jsx";
import StudentOverview from "./pages/StudentOverview";
import StudentCourses from "./pages/StudentCourses";
import StudentCourseDetail from "./pages/StudentCourseDetail";
import StudentSubmissions from "./pages/StudentSubmissions";
import StudentGrades from "./pages/StudentGrades";
import StudentEngagement from "./pages/StudentEngagement";
import StudentAnalytics from "./pages/StudentAnalytics";
import StudentBehavior from "./pages/StudentBehavior";
import StudentQuizAnalysis from "./pages/StudentQuizAnalysis";
import StudentLeaderboard from "./pages/StudentLeaderboard";
import NotFound from "./pages/NotFound";

import { studentGet } from "./services/apiClient";
import { getStudentUserId } from "./services/studentAuth";

const StudentForum = lazy(() => import("./pages/StudentForum"));

/**
 * Layout cha dùng chung cho toàn bộ Cổng Sinh viên.
 * Duy trì StudentHeader và StudentSidebar liên tục (không unmount khi đổi trang).
 * Tải dữ liệu chung và chia sẻ qua Outlet Context.
 */
function StudentLayout() {
  const navigate = useNavigate();
  const location = useLocation();

  const [summary, setSummary] = useState(null);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const studentUserKey = getStudentUserId();

  // Chuyển hướng tương thích nếu URL còn hash cũ từ phiên bản trước
  useEffect(() => {
    const hash = window.location.hash;
    if (!hash) return;

    const courseMatch = hash.match(/^#course-(.+)$/);
    if (courseMatch) {
      window.history.replaceState(null, "", window.location.pathname);
      navigate(`/khoa-hoc/${courseMatch[1]}`, { replace: true });
      return;
    }

    const quizMatch = hash.match(/^#quiz-analysis(?:-(\d+))?$/);
    if (quizMatch) {
      window.history.replaceState(null, "", window.location.pathname);
      navigate(
        quizMatch[1] ? `/phan-tich-quiz?courseKey=${quizMatch[1]}` : "/phan-tich-quiz",
        { replace: true }
      );
      return;
    }

    const cleanHash = hash.replace("#", "");
    const HASH_MAP = {
      overview: "/",
      courses: "/khoa-hoc",
      behavior: "/ho-so-hanh-vi",
      "hanh-vi": "/ho-so-hanh-vi",
      submissions: "/bai-nop",
      grades: "/bang-diem",
      leaderboard: "/bang-xep-hang",
      "xep-hang": "/bang-xep-hang",
      engagement: "/thoi-gian-hoc",
      analytics: "/phan-tich",
      "quiz-analysis": "/phan-tich-quiz",
      ai: "/co-van-ai",
      "co-van-ai": "/co-van-ai",
    };

    if (HASH_MAP[cleanHash]) {
      window.history.replaceState(null, "", window.location.pathname);
      navigate(HASH_MAP[cleanHash], { replace: true });
    }
  }, [navigate, location]);
  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        setError(null);
        const [sumData, crsData] = await Promise.all([
          studentGet("/dashboard-summary"),
          studentGet("/courses"),
        ]);

        if (sumData) {
          setSummary(sumData);
        }

        setCourses(Array.isArray(crsData) ? crsData : []);
      } catch (err) {
        console.error("Lỗi nạp dữ liệu dashboard sinh viên:", err);
        setError(err.message || "Không thể nạp dữ liệu học tập từ hệ thống.");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [studentUserKey]);

  return (
    <div className="app">
      <StudentHeader student={summary?.student} />

      <StudentSidebar />

      {loading ? (
        <main className="page-full" role="status" aria-live="polite">
          <div className="welcome-card dlu-state-card">
            <div className="dlu-state-spinner" aria-hidden="true" />
            <div className="dlu-state-title">
              Đang đồng bộ dữ liệu từ Data Warehouse...
            </div>
            <div className="dlu-state-desc">Vui lòng đợi trong giây lát.</div>
          </div>
        </main>
      ) : error ? (
        <main className="page-full" role="alert">
          <div className="welcome-card dlu-state-card">
            <div
              className="dlu-state-title"
              style={{ color: "var(--dlu-red, #c53030)" }}
            >
              Không thể tải dữ liệu học tập
            </div>
            <div className="dlu-state-desc">{error}</div>
            <button
              type="button"
              className="dlu-retry-btn"
              onClick={() => window.location.reload()}
            >
              Tải lại trang
            </button>
          </div>
        </main>
      ) : (
        <Outlet context={{ summary, courses, loading, error }} />
      )}

      {/* Modal cấu hình AI Key (BYOK) */}
      <AIKeyModal />
    </div>
  );
}

// Wrapper component cho trang Tổng quan
function StudentOverviewWrapper() {
  const { summary, courses } = useOutletContext();
  const navigate = useNavigate();

  return (
    <StudentOverview
      summary={summary}
      courses={courses}
      onNavigateToTab={(tabId) => {
        const PATH_MAP = {
          overview: "/",
          courses: "/khoa-hoc",
          behavior: "/ho-so-hanh-vi",
          submissions: "/bai-nop",
          grades: "/bang-diem",
          engagement: "/thoi-gian-hoc",
          analytics: "/phan-tich",
          "quiz-analysis": "/phan-tich-quiz",
          ai: "/co-van-ai",
          "co-van-ai": "/co-van-ai",
        };
        navigate(PATH_MAP[tabId] || "/");
      }}
    />
  );
}

// Wrapper component cho trang Khóa học
function StudentCoursesWrapper() {
  const { courses } = useOutletContext();
  const navigate = useNavigate();

  return (
    <StudentCourses
      courses={courses}
      onNavigateToCourse={(courseId) => navigate(`/khoa-hoc/${courseId}`)}
    />
  );
}

// Component hiển thị trang Cố vấn học tập AI riêng biệt
function StudentAICoachPage() {
  const { summary } = useOutletContext();
  return (
    <StudentSectionPage section="analysis">
      <StudentPageHeading section="analysis" title="Cố vấn học tập AI" />
      <AIStudyCoachWidget userKey={summary?.student?.userKey} />
    </StudentSectionPage>
  );
}

// Wrapper component cho trang Phân tích lỗi sai Quiz
function StudentQuizAnalysisWrapper() {
  const { summary } = useOutletContext();
  const [searchParams] = useSearchParams();
  const courseKey = searchParams.get("courseKey") || null;

  return (
    <StudentSectionPage section="analysis">
      <StudentQuizAnalysis
        initialCourseKey={courseKey}
        userKey={summary?.student?.userKey}
      />
    </StudentSectionPage>
  );
}

export default function App() {
  return (
    <AIKeyProvider>
      <Routes>
        {/* Route Đăng nhập độc lập */}
        <Route path="/dang-nhap" element={<LoginRedirect />} />

        {/* Route cha StudentLayout bọc bởi StudentProtectedRoute */}
        <Route
          element={
            <StudentProtectedRoute>
              <StudentLayout />
            </StudentProtectedRoute>
          }
        >
          <Route index element={<StudentOverviewWrapper />} />
          <Route path="khoa-hoc" element={<StudentCoursesWrapper />} />
          <Route path="khoa-hoc/:courseId" element={<StudentCourseDetail />} />
          <Route path="ho-so-hanh-vi" element={<StudentBehavior />} />
          <Route path="bai-nop" element={<StudentSubmissions />} />
          <Route path="bang-diem" element={<StudentGrades />} />
          <Route path="bang-xep-hang" element={<StudentLeaderboard />} />
          <Route path="thoi-gian-hoc" element={<StudentEngagement />} />
          <Route path="phan-tich" element={<StudentAnalytics />} />
          <Route path="phan-tich-quiz" element={<StudentQuizAnalysisWrapper />} />
          <Route path="co-van-ai" element={<StudentAICoachPage />} />
          <Route path="dien-dan/:topicId?" element={
            <Suspense fallback={<main className="page-full" role="status">Đang mở diễn đàn…</main>}>
              <StudentForum />
            </Suspense>
          } />

          {/* Route 404 cho các đường dẫn không tồn tại trong Cổng Sinh viên */}
          <Route path="*" element={<NotFound />} />
        </Route>

        {/* Tuyến dự phòng 404 cho các route ngoài layout */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </AIKeyProvider>
  );
}
