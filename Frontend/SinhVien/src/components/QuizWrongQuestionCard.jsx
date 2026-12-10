import { displayNumber } from "../services/studentFormat";
import React from "react";
import {
  CheckCircle2,
  XCircle,
  BookOpen,
  Tag,
} from "lucide-react";

function getStatusBadge(status) {
  if (status === "Wrong") {
    return {
      label: "Làm sai",
      className: "dlu-badge dlu-badge--red",
    };
  }
  if (status === "Skipped") {
    return {
      label: "Bỏ trống",
      className: "dlu-badge dlu-badge--orange",
    };
  }
  if (status === "Partial") {
    return {
      label: "Đúng một phần",
      className: "dlu-badge dlu-badge--yellow",
    };
  }
  return {
    label: status === "Correct" ? "Chính xác" : "Chưa xác định",
    className: status === "Correct" ? "dlu-badge dlu-badge--green" : "dlu-badge",
  };
}

export default function QuizWrongQuestionCard({ question }) {
  const badge = getStatusBadge(question.attemptStatus);
  const isSkipped =
    question.attemptStatus === "Skipped" || !question.studentAnswer;

  return (
    <article className="quiz-wrong-card">
      {/* Header thẻ câu hỏi */}
      <div className="quiz-wrong-card-header">
        <div className="quiz-wrong-card-meta">
          <span className="quiz-question-num">Câu #{question.questionNumber}</span>
          <span className="quiz-topic-chip">
            <Tag size={12} />
            {question.topicTag}
          </span>
          <span className={badge.className}>{badge.label}</span>
        </div>

        <div className="quiz-question-score">
          Điểm:{" "}
          <strong>
            {displayNumber(question.earnedMark)}{question.maxMark > 0 ? "/" + displayNumber(question.maxMark) : ""}
          </strong>
        </div>
      </div>

      {/* Nội dung câu hỏi */}
      <h3 className="quiz-question-text">{question.questionText}</h3>

      {/* Khung so sánh đáp án */}
      <div className="quiz-answer-grid">
        <div
          className={`quiz-answer-box ${
            question.attemptStatus === "Correct"
              ? "quiz-answer-box--correct"
              : "quiz-answer-box--wrong"
          }`}
        >
          <div className="quiz-answer-label">
            {question.attemptStatus === "Correct" ? (
              <CheckCircle2 size={14} />
            ) : (
              <XCircle size={14} />
            )}
            <span>Đáp án bạn chọn</span>
          </div>
          <p className={isSkipped ? "quiz-answer-skipped" : ""}>
            {isSkipped ? "Chưa chọn đáp án (Bỏ trống)" : question.studentAnswer}
          </p>
        </div>

        <div className="quiz-answer-box quiz-answer-box--correct">
          <div className="quiz-answer-label">
            <CheckCircle2 size={14} />
            <span>Đáp án đúng</span>
          </div>
          <p>{question.correctAnswer}</p>
        </div>
      </div>

      {/* Giải thích ngắn sẵn có từ DW */}
      {question.shortExplanation && (
        <div className="quiz-explanation-box" style={{ marginBottom: 0 }}>
          <div className="quiz-explanation-title">
            <BookOpen size={14} />
            <span>Giải thích ngắn</span>
          </div>
          <p>{question.shortExplanation}</p>
        </div>
      )}
    </article>
  );
}
