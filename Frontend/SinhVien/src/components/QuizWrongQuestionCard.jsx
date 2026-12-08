import React, { useState } from "react";
import {
  Sparkles,
  CheckCircle2,
  XCircle,
  AlertCircle,
  BookOpen,
  Lightbulb,
  RotateCw,
  Tag,
} from "lucide-react";
import { useAIKey } from "../context/AIKeyContext";
import { explainQuizQuestion } from "../services/aiApiClient";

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
    label: "Chính xác",
    className: "dlu-badge dlu-badge--green",
  };
}

export default function QuizWrongQuestionCard({ question, userKey }) {
  const { isConfigured, setIsModalOpen } = useAIKey();

  const [aiResult, setAiResult] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState(null);

  const badge = getStatusBadge(question.attemptStatus);
  const isSkipped =
    question.attemptStatus === "Skipped" || !question.studentAnswer;

  const handleAskAI = async () => {
    if (!isConfigured) {
      setIsModalOpen(true);
      return;
    }

    try {
      setAiLoading(true);
      setAiError(null);
      const res = await explainQuizQuestion(question.quizAttemptKey, userKey);
      if (res?.success && res?.data) {
        setAiResult(res.data);
      } else {
        setAiError("Không nhận được phản hồi giải thích từ AI.");
      }
    } catch (err) {
      if (err.status === 401) {
        setIsModalOpen(true);
      }
      setAiError(
        err.message || "Không thể kết nối AI Study Coach lúc này. Vui lòng thử lại."
      );
    } finally {
      setAiLoading(false);
    }
  };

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
            {question.earnedMark}/{question.maxMark}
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
        <div className="quiz-explanation-box">
          <div className="quiz-explanation-title">
            <BookOpen size={14} />
            <span>Giải thích ngắn</span>
          </div>
          <p>{question.shortExplanation}</p>
        </div>
      )}

      {/* Nút gọi AI Study Coach */}
      <div className="quiz-card-actions">
        <button
          type="button"
          className="quiz-ai-btn"
          onClick={handleAskAI}
          disabled={aiLoading}
        >
          {aiLoading ? (
            <>
              <RotateCw size={14} className="quiz-spin" />
              <span>Đang phân tích với AI Study Coach...</span>
            </>
          ) : (
            <>
              <Sparkles size={14} />
              <span>
                {aiResult
                  ? "Phân tích lại với AI"
                  : "Hỏi AI giải thích câu sai này"}
              </span>
            </>
          )}
        </button>

        {!isConfigured && (
          <span className="quiz-ai-hint">
            Cần nhập Gemini API Key (BYOK) để dùng giải thích chuyên sâu
          </span>
        )}
      </div>

      {/* Lỗi gọi AI */}
      {aiError && (
        <div className="quiz-ai-error">
          <AlertCircle size={14} />
          <span>{aiError}</span>
        </div>
      )}

      {/* Hộp giải thích 4 phần từ AI Study Coach */}
      {aiResult && (
        <div className="quiz-ai-box">
          <div className="quiz-ai-box-header">
            <div className="quiz-ai-box-title">
              <Sparkles size={15} />
              <strong>Phân tích chuyên sâu từ AI Study Coach</strong>
            </div>
            {aiResult.isFallback && (
              <span className="dlu-badge dlu-badge--orange">
                Chế độ dự phòng (Ground Truth DW)
              </span>
            )}
          </div>

          <div className="quiz-ai-grid">
            <div className="quiz-ai-item">
              <span className="quiz-ai-item-label">1. Vì sao chưa đạt điểm tối đa</span>
              <p>{aiResult.whyWrong}</p>
            </div>
            <div className="quiz-ai-item">
              <span className="quiz-ai-item-label">2. Khái niệm cốt lõi cần nhớ</span>
              <p>{aiResult.coreConcept}</p>
            </div>
            <div className="quiz-ai-item">
              <span className="quiz-ai-item-label">3. Vì sao đáp án đúng chính xác</span>
              <p>{aiResult.whyCorrect}</p>
            </div>
            <div className="quiz-ai-item quiz-ai-item--tip">
              <span className="quiz-ai-item-label">
                <Lightbulb size={13} /> 4. Mẹo ôn tập nhanh
              </span>
              <p>{aiResult.studyTip}</p>
            </div>
          </div>
        </div>
      )}
    </article>
  );
}
