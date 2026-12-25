import { displayNumber, displayDate } from "../services/studentFormat";
import { StudentLoadState } from "../components/DataLoadError";
import { Link } from "react-router-dom";
import StudentTableViewport from "../components/StudentTableViewport";
import StudentPageHeading from "../components/StudentPageHeading";
import { useEffect, useLayoutEffect, useState, useMemo } from "react";
import { useLocation, useParams, useNavigate } from "react-router-dom";
import { studentGet } from "../services/apiClient";
import { getStudentUsername } from "../services/studentAuth";
import { buildGradePredictionUrl } from "../services/powerbiConfig";
import PowerBIEmbed from "../components/PowerBIEmbed";
import "../styles/course-detail.css";
import {
  ArrowLeft,
  Award,
  Clock3,
  AlertCircle,
  FileText,
  FlaskConical,
} from "lucide-react";

export default function StudentCourseDetail({
  courseId: propCourseId,
  onBack,
  onNavigateToQuizAnalysis,
}) {
  const params = useParams();
  const navigate = useNavigate();
  const { state } = useLocation();
  const courseId = propCourseId || params.courseId;
  const [courseData, setCourseData] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const handleBack = () => {
    if (typeof onBack === "function") {
      onBack();
    } else if (typeof state?.overviewSearch === "string") {
      navigate({ pathname: "/", search: state.overviewSearch, hash: "#hoc-phan" });
    } else {
      navigate({ pathname: "/khoa-hoc", search: state?.coursesSearch ?? "" });
    }
  };

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [courseId]);

  useEffect(() => {
    if (!courseId) return;
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setCourseData(null);
    studentGet("/courses/" + encodeURIComponent(courseId), { signal: controller.signal })
      .then((response) => { if (!controller.signal.aborted) setCourseData(response.course); })
      .catch((error) => { if (!controller.signal.aborted) setError(error); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [courseId, attempt]);

  const currentUser = getStudentUsername();
  const courseTitle = courseData?.courseName ?? "";

  // Cấu hình URL nhúng Power BI mới: Tab Dự báo điểm môn học kèm bộ lọc sinh viên & tên môn học
  const gradePredictionReportUrl = useMemo(() => {
    if (!currentUser) return "";
    return buildGradePredictionUrl(currentUser, courseTitle);
  }, [currentUser, courseTitle]);

  const labTasks = courseData?.assignments ?? [];
  const totalLabs = labTasks.length;
  const submittedLabs = labTasks.filter((row) => row.submissionStatus === "submitted").length;
  const gradedLabs = labTasks.filter((row) => row.grade != null && row.maxGrade > 0);

  const avgLabGrade = useMemo(() => {
    if (gradedLabs.length === 0) return null;
    const total = gradedLabs.reduce((sum, item) => sum + item.grade / item.maxGrade * 10, 0);
    return displayNumber(total / gradedLabs.length);
  }, [gradedLabs]);

  const hasLateSubmissions = labTasks.some(
    (a) => a.submissionStatus === "submitted" && a.isLate
  );

  const resourceTopics =
    courseData?.topics?.find((t) => t.id === "resources")?.items || [];

  if (loading) {
    return (
      <main className="page-full">
        <StudentLoadState title="Đang tải học phần" />
      </main>
    );
  }

  if (error || !courseData) {
    return (
      <main className="page-full">
        <StudentLoadState state="error" title={error?.status === 404 ? "Không tìm thấy học phần của bạn" : "Chưa tải được học phần"}
          onRetry={error?.status === 404 ? undefined : () => setAttempt((value) => value + 1)}>
          {error?.message}
        </StudentLoadState>
        <button type="button" className="dlu-retry-btn" onClick={handleBack}>Quay lại học phần</button>
      </main>
    );
  }

  return (
    <main className="page-full">
      {/* 1. THANH TIÊU ĐỀ MÔN HỌC */}
      <nav className="student-breadcrumb" aria-label="Đường dẫn trang">
        <Link to="/">Tổng quan</Link><span aria-hidden="true"> / </span>
        <Link to="/khoa-hoc">Học phần</Link><span aria-hidden="true"> / </span>
        <span aria-current="page">{courseData.courseName}</span>
      </nav>
      <div className="course-detail-header">
        <button
          type="button"
          className="btn-dlu-secondary course-detail-back-btn"
          onClick={handleBack}
        >
          <ArrowLeft size={15} aria-hidden="true" /> {typeof state?.overviewSearch === "string" ? "Quay lại Tổng quan" : "Quay lại Học phần"}
        </button>

        <StudentPageHeading title={courseData.courseName || courseData.title}>
          {courseData.code && <p>Mã học phần: {courseData.code}</p>}
          {courseData.semester && <p>Học kỳ: {courseData.semester}</p>}
        </StudentPageHeading>
      </div>

      {/* 2. CHỈ SỐ TỔNG QUAN HỌC PHẦN */}
      <div className="summary-grid course-detail-metrics">
        <div className="summary-item summary-green">
          <div className="summary-icon">
            <Award size={22} aria-hidden="true" />
          </div>
          <div className="summary-content">
            <span>Điểm TB Lab (Thực tế)</span>
            <strong>{avgLabGrade != null ? `${avgLabGrade}/10` : "Chưa có"}</strong>
            <small>{gradedLabs.length}/{totalLabs} bài đã có điểm</small>
          </div>
        </div>

        <div className="summary-item summary-orange">
          <div className="summary-icon">
            <FlaskConical size={22} aria-hidden="true" />
          </div>
          <div className="summary-content">
            <span>Tiến độ bài Lab</span>
            <strong>{submittedLabs}/{totalLabs} bài</strong>
            <small>
              {totalLabs === 0
                ? "Môn không có Lab"
                : submittedLabs === totalLabs
                ? "Đã nộp đầy đủ"
                : "Còn bài chưa nộp"}
            </small>
          </div>
        </div>

        <div className="summary-item summary-blue">
          <div className="summary-icon">
            <Clock3 size={22} aria-hidden="true" />
          </div>
          <div className="summary-content">
            <span>Tình trạng nộp</span>
            <strong>{hasLateSubmissions ? "Có bài trễ hạn" : "Đúng tiến độ"}</strong>
            <small>Căn cứ thời gian nộp LMS</small>
          </div>
        </div>

        <div className="summary-item summary-light">
          <div className="summary-icon">
            <FileText size={22} aria-hidden="true" />
          </div>
          <div className="summary-content">
            <span>Tài liệu môn học</span>
            <strong>{resourceTopics.length} học liệu</strong>
            <small>Slide &amp; Hướng dẫn thực hành</small>
          </div>
        </div>
      </div>

      {/* 3. BÁO CÁO POWER BI: DỰ BÁO ĐIỂM THEO MÔN HỌC */}
      {gradePredictionReportUrl ? (
        <div className="course-detail-pbi-wrapper" style={{ marginTop: "24px" }}>
          <PowerBIEmbed
            title={`LMS Analytics - Dự báo điểm học phần (${courseData.code}${courseTitle ? ` - ${courseTitle}` : ""})`}
            reportUrl={gradePredictionReportUrl}
            height="720px"
          />
        </div>
      ) : (
        <div
          className="course-detail-pbi-wrapper"
          style={{
            marginTop: "24px",
            padding: "36px 20px",
            textAlign: "center",
            background: "#ffffff",
            borderRadius: "12px",
            border: "1px solid #e2e8f0",
            color: "#4a5750",
            fontSize: "13px",
          }}
        >
          Đang chuẩn bị dữ liệu báo cáo phân tích học phần...
        </div>
      )}

      {/* 4. BẢNG CHI TIẾT BÀI LAB */}
      <div className="student-table-card" style={{ marginTop: "24px" }}>
        <div className="section-title">
          <div className="left">
            <FlaskConical size={18} className="grade-high" aria-hidden="true" />
            <strong>Danh sách bài thực hành Lab theo học phần</strong>
          </div>
        </div>

        <StudentTableViewport label="Bài thực hành theo học phần">
          <thead>
            <tr>
              <th>Tên bài thực hành / Lab</th>
              <th>Hạn chót</th>
              <th>Thời gian nộp</th>
              <th>Trạng thái nộp</th>
              <th>Điểm số</th>
              <th>Ghi chú / Nhận xét</th>
            </tr>
          </thead>
          <tbody>
            {totalLabs === 0 ? (
              <tr>
                <td colSpan="6" className="table-empty-cell">
                  <AlertCircle size={28} className="table-empty-icon" aria-hidden="true" />
                  <div>Môn học này hiện không có bài thực hành (Lab) hoặc chưa phân bổ trên hệ thống LMS.</div>
                </td>
              </tr>
            ) : (
              labTasks.map((item) => {
                const isNotSubmitted =
                  item.submissionStatus !== "submitted" && (!item.submittedAt || item.submittedAt === "—");
                const isLate = !isNotSubmitted && item.isLate;
                const isGraded = item.grade !== null && !isNaN(item.grade);

                return (
                  <tr key={item.id}>
                    <td>
                      <div className="table-item-title">{item.title}</div>
                    </td>
                    <td>
                      <span className="table-item-subtext">{displayDate(item.dueDate)}</span>
                    </td>
                    <td>
                      <span className="table-item-subtext">{displayDate(item.submittedAt)}</span>
                    </td>
                    <td>
                      {isNotSubmitted ? (
                        <span className="dlu-badge dlu-badge--red">Chưa nộp</span>
                      ) : isLate ? (
                        <span className="dlu-badge dlu-badge--orange">⚠️ Nộp muộn</span>
                      ) : (
                        <span className={item.isSubmittedOnTime ? "dlu-badge dlu-badge--green" : "dlu-badge"}>{item.isSubmittedOnTime ? "Đúng hạn" : "Đã nộp · Chưa xác minh hạn"}</span>
                      )}
                    </td>
                    <td>
                      {isGraded ? (
                        <strong className={item.maxGrade > 0 && item.grade / item.maxGrade >= 0.7 ? "grade-high" : "grade-warning"}>
                          {displayNumber(item.grade)}{item.maxGrade > 0 ? "/" + displayNumber(item.maxGrade) : ""}
                        </strong>
                      ) : isLate ? (
                        <span className="grade-pending-late">Chờ xét điểm (Nộp trễ)</span>
                      ) : isNotSubmitted ? (
                        <span className="grade-none">Chưa có điểm</span>
                      ) : (
                        <span className="grade-pending">Chờ chấm</span>
                      )}
                    </td>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", flexWrap: "wrap" }}>
                        <span className="table-item-feedback">
                          {item.feedback || "—"}
                        </span>
                        {item.attempts?.length > 1 && (
                          <details><summary>Lịch sử nộp bài</summary><ul>
                            {item.attempts.map((entry, index) => <li key={index}>
                              {entry.status === "draft" ? "Bản nháp" : entry.status === "submitted" ? "Đã nộp" : "Chưa nộp"}
                              {" · "}{displayDate(entry.submittedAt)}{" · "}{displayNumber(entry.grade)}
                            </li>)}
                          </ul></details>
                        )}
                        {item.type === "quiz" && (
                          <button
                            type="button"
                            className="quiz-quick-link-btn"
                            onClick={() => {
                              const targetCourseKey = item.courseKey || courseData?.courseKey;
                              if (onNavigateToQuizAnalysis) {
                                onNavigateToQuizAnalysis(targetCourseKey);
                              } else {
                                navigate(
                                  targetCourseKey
                                    ? `/phan-tich-quiz?courseKey=${encodeURIComponent(targetCourseKey)}`
                                    : "/phan-tich-quiz"
                                );
                              }
                            }}
                          >
                            Xem câu sai →
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </StudentTableViewport>
      </div>
    </main>
  );
}
