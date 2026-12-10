import { displayNumber } from "../services/studentFormat";
import { StudentLoadState } from "../components/DataLoadError";
import { useSearchParams } from "react-router-dom";
import StudentPageHeading from "../components/StudentPageHeading";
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

export default function StudentQuizAnalysis() {
  const [query, setQuery] = useSearchParams();
  const selectedCourseKey = query.get("courseKey") || "";
  const requestedStatus = query.get("trang-thai");
  const statusFilter = STATUS_OPTIONS.some(({ value }) => value === requestedStatus) ? requestedStatus : "not_correct";
  const selectedTopic = query.get("chu-de");
  function updateFilter(key, value) {
    setQuery((previous) => {
      const next = new URLSearchParams(previous);
      if (value) next.set(key, value);
      else next.delete(key);
      if (key === "courseKey") next.delete("chu-de");
      return next;
    }, { replace: true });
  }
  const setStatusFilter = (value) => updateFilter("trang-thai", value);
  const setSelectedTopic = (value) => updateFilter("chu-de", typeof value === "function" ? value(selectedTopic) : value);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [retry, setRetry] = useState(0);
  const fetchQuizAnalysis = useCallback(async (signal) => {
    try {
      setLoading(true);
      setError(null);

      const params = {};
      if (selectedCourseKey) params.courseKey = String(selectedCourseKey);
      if (statusFilter) params.status = statusFilter;
      if (selectedTopic) params.topic = selectedTopic;

      const json = await studentGet("/quiz-analysis", { params, signal });

      if (!json || !json.success) {
        throw new Error(json?.message || "Không thể tải dữ liệu phân tích Quiz.");
      }

      if (!signal.aborted) setData(json);
    } catch (err) {
      if (signal.aborted) return;
      setError(err.status === 403 ? err.message : "Chưa thể tải phân tích Quiz. Bạn có thể thử lại.");
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, [selectedCourseKey, statusFilter, selectedTopic]);

  useEffect(() => {
    const controller = new AbortController();
    void fetchQuizAnalysis(controller.signal);
    return () => controller.abort();
  }, [fetchQuizAnalysis, retry]);

  const courses = data?.courses || [];
  const selectedCourse = data?.selectedCourse || null;
  const summary = data?.summary || {
    quizGrade: null,
    maxGrade: null,
    gradePercentage: null,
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
    updateFilter("courseKey", nextCourseKey);
  };

  const handleTopicToggle = (topicTag) => {
    setSelectedTopic((prev) => (prev === topicTag ? null : topicTag));
  };

  return (
    <div className="quiz-analysis-page" style={{ paddingBottom: "48px" }}>
      {/* KHỐI 1: HEADER CARD ĐỒNG BỘ 100% VỚI HỒ SƠ HÀNH VI */}
      <StudentPageHeading section="analysis" title="Phân tích lỗi sai Quiz" actions={
        <div className="quiz-header-filters">
            <div className="quiz-inline-filter">
              <label htmlFor="quiz-course-select">Chọn môn:</label>
              <select
                id="quiz-course-select"
                className="quiz-select-pill"
                value={selectedCourseKey || selectedCourse?.courseKey || ""}
                onChange={(e) => handleCourseChange(e.target.value)}
                disabled={courses.length === 0}
              >
                {courses.length === 0 ? (
                  <option value="">Chưa có môn có Quiz</option>
                ) : (
                  courses.map((c) => (
                    <option key={c.courseKey} value={String(c.courseKey)}>
                      [{c.courseCode}] {c.courseName} ({c.quizGrade == null ? "Chưa có điểm" : displayNumber(c.quizGrade) + (c.maxGrade > 0 ? "/" + displayNumber(c.maxGrade) : "")})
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
      } />

      {error && <StudentLoadState state="error" title="Chưa tải được kết quả Quiz"
        onRetry={() => setRetry((count) => count + 1)}>{error}</StudentLoadState>}
      {loading && <StudentLoadState title="Đang tải kết quả Quiz" />}

      {!loading && !error && data && (courses.length === 0 ? (
          <div className="welcome-card quiz-empty-state" role="status">
            <HelpCircle size={24} aria-hidden="true" />
            <h3>Chưa có dữ liệu chi tiết Quiz</h3>
            <p>Phân tích sẽ xuất hiện khi LMS có dữ liệu theo từng câu hỏi của bạn.</p>
            <button type="button" className="btn-dlu-secondary" onClick={() => setRetry((attempt) => attempt + 1)}>
              <RotateCw size={14} /> Thử lại
            </button>
          </div>
        ) : (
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
                    {summary.quizGrade == null ? "Chưa có điểm" : displayNumber(summary.quizGrade) + (summary.maxGrade > 0 ? "/" + displayNumber(summary.maxGrade) : "")}
                  </strong>
                  <small>
                    {selectedCourse?.quizName || "Bài kiểm tra"} ({displayNumber(summary.gradePercentage, "%")})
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
                statusFilter === "not_correct" && !selectedTopic && summary.notCorrectCount === 0 && summary.totalQuestions > 0 ? (
                  <div className="quiz-empty-state quiz-empty-state--perfect">
                    <div className="quiz-empty-icon">
                      <Trophy size={34} />
                    </div>
                    <h3>Tất cả câu đã trả lời đúng. Điểm: {summary.quizGrade == null ? "Chưa có điểm" : displayNumber(summary.quizGrade) + (summary.maxGrade > 0 ? "/" + displayNumber(summary.maxGrade) : "")}</h3>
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
                        Xóa bộ lọc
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
