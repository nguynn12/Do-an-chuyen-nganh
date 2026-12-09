import {
  Users,
  UserCheck,
  ClipboardCheck,
  BarChart3,
  ChevronRight,
} from "lucide-react";

function getCourseIndicator(score, attendance) {
  const hasLowScore = Number.isFinite(score) && score < 5;
  const lowScoreLabel = "Yếu · Điểm TB dưới 5";
  if (!Number.isFinite(score) || !Number.isFinite(attendance)) {
    return hasLowScore
      ? { color: "#dc2626", label: lowScoreLabel, combinedScore: null }
      : { color: "#6b7280", label: "Chưa đủ dữ liệu", combinedScore: null };
  }
  const combinedScore = (score * 70 + attendance * 3) / 100;
  if (hasLowScore || combinedScore < 5) {
    return { color: "#dc2626", label: hasLowScore ? lowScoreLabel : "Yếu", combinedScore };
  }
  if (combinedScore >= 8) {
    return { color: "#15803d", label: "Giỏi", combinedScore };
  }
  return { color: "#ca8a04", label: "Trung bình", combinedScore };
}

function CourseRow({
  course,
  onManage,
  onGrade,
}) {
  const status =
    course.status || "active";
  const { averageScore, attendance } = course;
  const indicator = getCourseIndicator(averageScore, attendance);
  const scoreLabel = averageScore == null ? "—" : `${averageScore}/10`;
  const attendanceLabel = attendance == null ? "—" : `${attendance}%`;
  const combinedLabel = indicator.combinedScore == null
    ? "—"
    : `${indicator.combinedScore.toLocaleString("vi-VN", { maximumFractionDigits: 4 })}/10`;
  const indicatorDescription = `${indicator.label} · Điểm đánh giá lớp ${combinedLabel} · Điểm TB ${scoreLabel} · Chuyên cần ${attendanceLabel}`;

  return (
    <div className="course-management-row">
      <div
        className="course-row-indicator"
        style={{ background: indicator.color }}
        title={indicatorDescription}
        role="img"
        aria-label={indicatorDescription}
      />

      <div className="course-row-main">
        <div className="course-row-heading">
          <div>
            <span className="course-code">
              {course.id}
            </span>

            <h3>
              {course.title}
              {course.metricsUnavailable && <small> · Không tải được thống kê</small>}
            </h3>
          </div>

          <span
            className={`course-status ${
              status === "active"
                ? "course-active"
                : "course-ended"
            }`}
          >
            {status === "active"
              ? "Đang giảng dạy"
              : "Đã kết thúc"}
          </span>
        </div>

        <div className="course-row-metrics">
          <div className="course-row-metric">
            <Users size={15} />

            <div>
              <span>Sinh viên</span>
              <strong>
                {course.studentCount ?? "—"}
              </strong>
            </div>
          </div>

          <div className="course-row-metric">
            <UserCheck size={15} />

            <div>
              <span>Chuyên cần</span>
              <strong>
                {course.attendance == null ? "—" : `${course.attendance}%`}
              </strong>
            </div>
          </div>

          <div className="course-row-metric">
            <ClipboardCheck size={15} />

            <div>
              <span>Nộp bài</span>
              <strong>
                {course.submissionRate == null ? "—" : `${course.submissionRate}%`}
              </strong>
            </div>
          </div>

          <div className="course-row-metric">
            <BarChart3 size={15} />

            <div>
              <span>Điểm TB</span>
              <strong>
                {course.averageScore ?? "-"}
              </strong>
            </div>
          </div>
        </div>
      </div>

      <div className="course-row-actions">
        <button
          className="course-grade-button"
          onClick={() => onGrade(course)}
        >
          Chấm điểm
        </button>

        <button
          className="course-manage-button"
          onClick={() => onManage(course)}
        >
          Quản lý lớp

          <ChevronRight size={15} />
        </button>
      </div>
    </div>
  );
}

export default CourseRow;
