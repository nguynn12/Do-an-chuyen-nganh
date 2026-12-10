import { lazy, Suspense, useEffect, useState } from "react";
import {
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useOutletContext,
} from "react-router-dom";
import "./styles/StudentDashboard.css";

import StudentSidebar from "./components/StudentSidebar";
import StudentSectionPage from "./components/StudentSectionPage";
import StudentHeader from "./components/StudentHeader";
import StudentProtectedRoute from "./components/StudentProtectedRoute";
import { AIKeyProvider } from "./context/AIKeyContext";
import DataLoadError, { StudentLoadState } from "./components/DataLoadError";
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

function useStudentResource(path, userKey) {
  const [result, setResult] = useState({ loading: true });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setResult({ loading: true });
    studentGet(path, { signal: controller.signal }).then(
      (data) => { if (!controller.signal.aborted) setResult({ data }); },
      (error) => { if (!controller.signal.aborted) setResult({ error: error.message }); },
    );
    return () => controller.abort();
  }, [path, userKey, attempt]);
  return { ...result, retry: () => setAttempt((count) => count + 1) };
}

/**
 * Layout cha dùng chung cho toàn bộ Cổng Sinh viên.
 * Duy trì StudentHeader và StudentSidebar liên tục (không unmount khi đổi trang).
 * Tải dữ liệu chung và chia sẻ qua Outlet Context.
 */
function StudentLayout() {
  const navigate = useNavigate();
  const location = useLocation();

  const studentUserKey = getStudentUserId();
  const summary = useStudentResource("/dashboard-summary", studentUserKey);
  const courses = useStudentResource("/courses", studentUserKey);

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
  return (
    <div className="app student-app">
      <StudentHeader student={summary.data?.student} />
      <StudentSidebar />
      <Outlet context={{ summary, courses }} />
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
      summary={summary.data}
      summaryState={summary}
      courses={Array.isArray(courses.data) ? courses.data : []}
      coursesState={courses}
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

  const location = useLocation();
  if (courses.loading) return <main className="page-full"><StudentLoadState title="Đang tải học phần" /></main>;
  if (courses.error) return <DataLoadError message={courses.error} onRetry={courses.retry} />;
  return (
    <StudentCourses
      courses={Array.isArray(courses.data) ? courses.data : []}
      onNavigateToCourse={(courseId) => navigate(`/khoa-hoc/${courseId}`, { state: { coursesSearch: location.search } })}
    />
  );
}

// Component hiển thị trang Cố vấn học tập AI riêng biệt
function StudentAICoachPage() {
  return (
    <StudentSectionPage section="analysis">
      <StudentPageHeading section="analysis" title="Cố vấn học tập AI" />
      <AIStudyCoachWidget />
    </StudentSectionPage>
  );
}

// Wrapper component cho trang Phân tích lỗi sai Quiz
function StudentQuizAnalysisWrapper() {
  return (
    <StudentSectionPage section="analysis">
      <StudentQuizAnalysis />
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
