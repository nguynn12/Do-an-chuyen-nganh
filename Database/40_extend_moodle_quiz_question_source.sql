-- ============================================================
-- 40_extend_moodle_quiz_question_source.sql
-- Lược đồ cho nguồn câu hỏi Quiz. Dữ liệu mô phỏng nằm trong Database/demo.
-- Tương thích 100% với mdl_quiz, mdl_grade_items, mdl_grade_grades
-- ============================================================

USE lms_moodle_source;



-- ============================================================
-- 1. TẠO BẢNG NGÂN HÀNG CÂU HỎI QUIZ (MÔ PHỎNG mdl_question)
-- Grain: 1 dòng = 1 câu hỏi thuộc 1 bài Quiz
-- ============================================================

CREATE TABLE IF NOT EXISTS mdl_question_sim (
    id BIGINT PRIMARY KEY,
    quiz_id BIGINT NOT NULL,
    question_number SMALLINT NOT NULL,
    topic_tag VARCHAR(100) NOT NULL,
    question_text TEXT NOT NULL,
    correct_answer TEXT NOT NULL,
    wrong_answer_sample TEXT NOT NULL,
    partial_answer_sample TEXT NOT NULL,
    max_mark DECIMAL(5,2) NOT NULL DEFAULT 0.50,
    short_explanation TEXT NOT NULL,

    UNIQUE KEY uq_question_sim_quiz_num (quiz_id, question_number),

    CONSTRAINT fk_question_sim_quiz
        FOREIGN KEY (quiz_id)
        REFERENCES mdl_quiz(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================================
-- 2. TẠO BẢNG LƯỢT TRẢ LỜI CÂU HỎI (MÔ PHỎNG mdl_question_attempts)
-- Grain: 1 dòng = 1 câu trả lời của 1 sinh viên cho 1 câu hỏi Quiz
-- ============================================================

CREATE TABLE IF NOT EXISTS mdl_question_attempt_sim (
    id BIGINT PRIMARY KEY,
    userid BIGINT NOT NULL,
    quiz_id BIGINT NOT NULL,
    question_id BIGINT NOT NULL,
    question_number SMALLINT NOT NULL,
    student_answer TEXT NULL,
    attempt_status VARCHAR(20) NOT NULL,
    earned_mark DECIMAL(5,2) NOT NULL DEFAULT 0.00,
    max_mark DECIMAL(5,2) NOT NULL DEFAULT 0.50,
    timemodified BIGINT NOT NULL,

    UNIQUE KEY uq_attempt_sim_user_quiz_q (userid, quiz_id, question_number),

    CONSTRAINT fk_attempt_sim_user
        FOREIGN KEY (userid)
        REFERENCES mdl_user(id),

    CONSTRAINT fk_attempt_sim_quiz
        FOREIGN KEY (quiz_id)
        REFERENCES mdl_quiz(id),

    CONSTRAINT fk_attempt_sim_question
        FOREIGN KEY (question_id)
        REFERENCES mdl_question_sim(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
