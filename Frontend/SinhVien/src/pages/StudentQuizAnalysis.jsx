import React, { useEffect, useState, useCallback } from "react";
import {
  HelpCircle,
  Award,
  CheckCircle2,
  XCircle,
  AlertCircle,
  BarChart3,
  RotateCw,
  X,
  Trophy,
} from "lucide-react";
import QuizWrongQuestionCard from "../components/QuizWrongQuestionCard";
import { studentGet } from "../services/apiClient";

const STATUS_OPTIONS = [
  { value: "not_correct", label: "Tất cả câu chưa trọn điểm" },
  { value: "wrong", label: "Chỉ câu làm sai" },
  { value: "skipped", label: "Chỉ câu bỏ trống" },
  { value: "partial", label: "Chỉ câu đúng một phần" },
  { value: "all", label: "Toàn bộ câu hỏi trong bài Quiz" },
];

function getQueryUserId() {
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get("userId") || params.get("studentId") || params.get("userKey") || null;
  } catch {
    return null;
  }
}

export default function StudentQuizAnalysis({ initialCourseKey, userKey }) {
  const effectiveUserId = getQueryUserId() || userKey || null;

  const [selectedCourseKey, setSelectedCourseKey] = useState(
    initialCourseKey ? String(initialCourseKey) : ""
  );
  const [statusFilter, setStatusFilter] = useState("not_correct");
  const [selectedTopic, setSelectedTopic] = useState(null);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Đồng bộ khi điều hướng kèm courseKey
  useEffect(() => {
    if (initialCourseKey) {
      setSelectedCourseKey(String(initialCourseKey));
      setSelectedTopic(null);
    }
  }, [initialCourseKey]);

  const fetchQuizAnalysis = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const params = {};
      if (effectiveUserId) params.userId = String(effectiveUserId);
      if (selectedCourseKey) params.courseKey = String(selectedCourseKey);
      if (statusFilter) params.status = statusFilter;
      if (selectedTopic) params.topic = selectedTopic;

      const json = await studentGet("/quiz-analysis", { params });

      if (!json || !json.success) {
        throw new Error(json?.message || "Không thể tải dữ liệu phân tích Quiz.");
      }

      setData(json);

      // Gán courseKey mặc định sau lần tải đầu tiên nếu chưa chọn
      if (!selectedCourseKey && json.selectedCourse?.courseKey) {
        setSelectedCourseKey(String(json.selectedCourse.courseKey));
      }
    } catch (err) {
      console.error("Lỗi fetchQuizAnalysis:", err);
      setError(err.message || "Không thể kết nối máy chủ để tải dữ liệu Quiz.");
    } finally {
      setLoading(false);
    }
  }, [effectiveUserId, selectedCourseKey, statusFilter, selectedTopic]);

  useEffect(() => {
    fetchQuizAnalysis();
  }, [fetchQuizAnalysis]);

  const student = data?.student || null;
  const courses = data?.courses || [];
  const selectedCourse = data?.selectedCourse || null;
  const summary = data?.summary || {
    quizGrade: 0,
    maxGrade: 10,
    gradePercentage: 0,
    totalQuestions: 0,
    correctCount: 0,
    partialCount: 0,
    wrongCount: 0,
    skippedCount: 0,
    notCorrectCount: 0,
  };
  const topicBreakdown = data?.topicBreakdown || [];
  const wrongQuestions = data?.wrongQuestions || [];

  const wrongAndPartialCount =
    Number(summary.wrongCount || 0) + Number(summary.partialCount || 0);

  const handleCourseChange = (nextCourseKey) => {
    setSelectedCourseKey(nextCourseKey);
    setSelectedTopic(null);
  };

  const handleTopicToggle = (topicTag) => {
    setSelectedTopic((prev) => (prev === topicTag ? null : topicTag));
  };

  return (
    <div className="quiz-analysis-page" style={{ paddingBottom: "48px" }}>
      {/* KHỐI 1: HEADER CARD ĐỒNG BỘ 100% VỚI HỒ SƠ HÀNH VI */}
      <section className="welcome-card" style={{ marginBottom: "20px" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "16px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "14px", minWidth: 0 }}>
            <div
              style={{
                width: "48px",
                height: "48px",
                borderRadius: "14px",
                background: "rgba(55, 136, 62, 0.12)",
                color: "#37883e",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <HelpCircle size={26} aria-hidden="true" />
            </div>
            <div>
              <div
                style={{
                  fontSize: "12px",
                  color: "#4a5750",
                  fontWeight: "600",
                  textTransform: "uppercase",
                }}
              >
                DLU LMS QUIZ ANALYTICS
              </div>
              <h1
                style={{
                  margin: "2px 0 0",
                  fontSize: "22px",
                  fontWeight: "800",
                  color: "#17221d",
                }}
              >
                Phân tích Lỗi sai trong Quiz
              </h1>
              <div style={{ fontSize: "13px", color: "#506155", marginTop: "2px" }}>
                {student?.fullName ? (
                  <>
                    Xin chào, <strong>{student.fullName}</strong>
                    {selectedCourse ? (
                      <>
                        {" "}• Phân tích tại môn{" "}
                        <strong>
                          [{selectedCourse.courseCode}] {selectedCourse.courseName}
                        </strong>
                      </>
                    ) : null}
                  </>
                ) : (
                  "Nhận diện lỗ hổng kiến thức theo từng chủ đề, đối chiếu đáp án và xem giải thích chi tiết."
                )}
              </div>
            </div>
          </div>

          <div className="quiz-header-filters">
            <div className="quiz-inline-filter">
              <label htmlFor="quiz-course-select">Chọn môn:</label>
              <select
                id="quiz-course-select"
                className="quiz-select-pill"
                value={selectedCourseKey}
                onChange={(e) => handleCourseChange(e.target.value)}
                disabled={courses.length === 0}
              >
                {courses.length === 0 ? (
                  <option value="">Chưa có môn có Quiz</option>
                ) : (
                  courses.map((c) => (
                    <option key={c.courseKey} value={String(c.courseKey)}>
                      [{c.courseCode}] {c.courseName} ({c.quizGrade}/{c.maxGrade} đ)
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="quiz-inline-filter">
              <label htmlFor="quiz-status-select">Lọc:</label>
              <select
                id="quiz-status-select"
                className="quiz-select-pill quiz-select-pill--muted"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </section>

      {/* TRẠNG THÁI LỖI */}
      {error && (
        <div className="welcome-card quiz-error-card" role="alert">
          <AlertCircle size={32} style={{ color: "#dc2626", flexShrink: 0 }} />
          <div>
            <strong>Không thể tải dữ liệu phân tích Quiz</strong>
            <p>{error}</p>
          </div>
          <button
            type="button"
            className="btn-dlu-secondary"
            onClick={fetchQuizAnalysis}
          >
            <RotateCw size={14} /> Thử lại
          </button>
        </div>
      )}

      {/* TRẠNG THÁI LOADING */}
      {loading && !data ? (
        <div className="welcome-card quiz-loading-card" role="status" aria-live="polite">
          <RotateCw size={22} className="quiz-spin" style={{ color: "#37883e" }} />
          <div>Đang đồng bộ dữ liệu chi tiết câu hỏi Quiz từ Data Warehouse...</div>
        </div>
      ) : (
        !error && (
          <>
            {/* KHỐI 2: 4 THẺ KPI */}
            <div className="summary-grid" style={{ marginBottom: "20px" }}>
              <div className="summary-item summary-green">
                <div className="summary-icon">
                  <Award size={22} />
                </div>
                <div className="summary-content">
                  <span>Điểm Quiz (Đồng bộ DW)</span>
                  <strong>
                    {summary.quizGrade}/{summary.maxGrade}
                  </strong>
                  <small>
                    {selectedCourse?.quizName || "Bài kiểm tra"} ({summary.gradePercentage}%)
                  </small>
                </div>
              </div>

              <div className="summary-item summary-blue">
                <div className="summary-icon">
                  <CheckCircle2 size={22} />
                </div>
                <div className="summary-content">
                  <span>Số câu làm đúng</span>
                  <strong>
                    {summary.correctCount}/{summary.totalQuestions} câu
                  </strong>
                  <small>Trọn điểm tối đa</small>
                </div>
              </div>

              <div className="summary-item summary-orange">
                <div className="summary-icon">
                  <XCircle size={22} />
                </div>
                <div className="summary-content">
                  <span>Sai / Chưa trọn điểm</span>
                  <strong>{wrongAndPartialCount} câu</strong>
                  <small>
                    {summary.wrongCount} sai • {summary.partialCount} đúng một phần
                  </small>
                </div>
              </div>

              <div className="summary-item summary-light">
                <div className="summary-icon">
                  <AlertCircle size={22} />
                </div>
                <div className="summary-content">
                  <span>Số câu bỏ trống</span>
                  <strong>{summary.skippedCount} câu</strong>
                  <small>Chưa chọn đáp án</small>
                </div>
              </div>
            </div>

            {/* KHỐI 3: BIỂU ĐỒ LỖ HỔNG KIẾN THỨC THEO CHỦ ĐỀ (TOPIC_TAG) */}
            <section className="chart-card" style={{ marginBottom: "20px" }}>
              <div className="chart-header">
                <div className="chart-title-wrap">
                  <BarChart3 size={18} style={{ color: "#37883e" }} />
                  <strong>
                    Lỗ hổng kiến thức theo chủ đề — {selectedCourse?.courseName || ""}
                  </strong>
                </div>

                {selectedTopic ? (
                  <button
                    type="button"
                    className="quiz-clear-topic-btn"
                    onClick={() => setSelectedTopic(null)}
                  >
                    <span>Đang lọc: {selectedTopic}</span>
                    <X size={13} />
                  </button>
                ) : (
                  <span className="quiz-topic-hint">
                    Bấm vào một chủ đề để lọc danh sách câu hỏi bên dưới
                  </span>
                )}
              </div>

              {topicBreakdown.length === 0 ? (
                <div style={{ padding: "24px", textAlign: "center", color: "#66736b" }}>
                  Chưa có dữ liệu phân tích chủ đề cho môn học này.
                </div>
              ) : (
                <div className="benchmark-bars-group quiz-topic-bars">
                  {topicBreakdown.map((t) => {
                    const isSelected = selectedTopic === t.topicTag;
                    const rate = Number(t.wrongRate || 0);
                    const barColorClass =
                      rate >= 50
                        ? "quiz-bar-fill--red"
                        : rate > 0
                        ? "quiz-bar-fill--orange"
                        : "benchmark-bar-fill--green";

                    return (
                      <button
                        key={t.topicTag}
                        type="button"
                        className={`quiz-topic-row ${isSelected ? "quiz-topic-row--active" : ""}`}
                        onClick={() => handleTopicToggle(t.topicTag)}
                      >
                        <div className="quiz-topic-row-top">
                          <span className="quiz-topic-name">{t.topicTag}</span>
                          <span className="quiz-topic-stat">
                            {t.notCorrectCount}/{t.totalQuestions} câu chưa đạt ({rate}%)
                          </span>
                        </div>
                        <div className="benchmark-bar-track quiz-topic-track">
                          <div
                            className={`benchmark-bar-fill ${barColorClass}`}
                            style={{ width: `${Math.max(rate, rate > 0 ? 6 : 0)}%` }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            {/* KHỐI 4: DANH SÁCH THẺ CÂU SAI CHI TIẾT */}
            <section className="student-table-card">
              <div className="section-title">
                <div className="left">
                  <HelpCircle size={18} style={{ color: "#37883e" }} />
                  <strong>
                    Chi tiết câu hỏi cần ôn tập ({wrongQuestions.length} câu)
                  </strong>
                </div>
                {loading && (
                  <span style={{ fontSize: "11px", color: "#66736b" }}>
                    Đang cập nhật...
                  </span>
                )}
              </div>

              {wrongQuestions.length === 0 ? (
                summary.notCorrectCount === 0 && summary.totalQuestions > 0 ? (
                  <div className="quiz-empty-state quiz-empty-state--perfect">
                    <div className="quiz-empty-icon">
                      <Trophy size={34} />
                    </div>
                    <h3>Xuất sắc! Bạn đạt điểm tuyệt đối {summary.quizGrade}/{summary.maxGrade}</h3>
                    <p>
                      Bạn đã trả lời chính xác 100% ({summary.correctCount}/{summary.totalQuestions} câu) trong bài{" "}
                      <strong>{selectedCourse?.quizName}</strong> và không có lỗ hổng kiến thức nào cần khắc phục.
                    </p>
                  </div>
                ) : (
                  <div className="quiz-empty-state">
                    <CheckCircle2 size={30} style={{ color: "#37883e" }} />
                    <h3>Không có câu hỏi nào khớp bộ lọc hiện tại</h3>
                    <p>
                      Thử bỏ lọc chủ đề hoặc đổi trạng thái sang{" "}
                      <strong>"Tất cả câu chưa trọn điểm"</strong> để xem các câu cần ôn tập.
                    </p>
                    {(selectedTopic || statusFilter !== "not_correct") && (
                      <button
                        type="button"
                        className="btn-dlu-secondary"
                        onClick={() => {
                          setSelectedTopic(null);
                          setStatusFilter("not_correct");
                        }}
                      >
                        Đặt lại bộ lọc mặc định
                      </button>
                    )}
                  </div>
                )
              ) : (
                <div className="quiz-wrong-list">
                  {wrongQuestions.map((q) => (
                    <QuizWrongQuestionCard
                      key={q.quizAttemptKey}
                      question={q}
                    />
                  ))}
                </div>
              )}
            </section>
          </>
        )
      )}
    </div>
  );
}
