USE lms_moodle_source;

-- =========================================================
-- 1. CÂU HỎI
-- =========================================================
CREATE TABLE IF NOT EXISTS mdl_question (
    id BIGINT NOT NULL,
    quizid BIGINT NOT NULL,
    question_number INT NOT NULL,
    name VARCHAR(255) NOT NULL,
    questiontext TEXT NOT NULL,
    knowledge_topic VARCHAR(150) NOT NULL,
    difficulty VARCHAR(20) NOT NULL DEFAULT 'medium',
    defaultmark DECIMAL(10,2) NOT NULL DEFAULT 1.00,

    PRIMARY KEY (id),

    CONSTRAINT fk_question_quiz
        FOREIGN KEY (quizid)
        REFERENCES mdl_quiz(id),

    CONSTRAINT uq_quiz_question_number
        UNIQUE (quizid, question_number)
);

-- =========================================================
-- 2. ĐÁP ÁN CỦA TỪNG CÂU
-- fraction = 1: đáp án đúng
-- fraction = 0: đáp án sai
-- =========================================================
CREATE TABLE IF NOT EXISTS mdl_question_answers (
    id BIGINT NOT NULL,
    questionid BIGINT NOT NULL,
    answer VARCHAR(1000) NOT NULL,
    fraction DECIMAL(10,5) NOT NULL DEFAULT 0,

    PRIMARY KEY (id),

    CONSTRAINT fk_answer_question
        FOREIGN KEY (questionid)
        REFERENCES mdl_question(id)
);

-- =========================================================
-- 3. LƯỢT LÀM QUIZ CỦA SINH VIÊN
-- =========================================================
CREATE TABLE IF NOT EXISTS mdl_quiz_attempts (
    id BIGINT NOT NULL,
    quiz BIGINT NOT NULL,
    userid BIGINT NOT NULL,
    attempt INT NOT NULL DEFAULT 1,
    timestart BIGINT NOT NULL,
    timefinish BIGINT NOT NULL,
    state VARCHAR(20) NOT NULL DEFAULT 'finished',
    sumgrades DECIMAL(10,2) DEFAULT 0,

    PRIMARY KEY (id),

    CONSTRAINT fk_quiz_attempt_quiz
        FOREIGN KEY (quiz)
        REFERENCES mdl_quiz(id),

    CONSTRAINT fk_quiz_attempt_user
        FOREIGN KEY (userid)
        REFERENCES mdl_user(id),

    CONSTRAINT uq_quiz_user_attempt
        UNIQUE (quiz, userid, attempt)
);

-- =========================================================
-- 4. CÂU TRẢ LỜI CỦA SINH VIÊN
-- Đây là bảng quan trọng nhất cho Power BI
-- =========================================================
CREATE TABLE IF NOT EXISTS mdl_question_attempts (
    id BIGINT NOT NULL,
    quiz_attempt_id BIGINT NOT NULL,
    questionid BIGINT NOT NULL,
    selected_answer_id BIGINT NULL,
    is_correct TINYINT(1) NOT NULL DEFAULT 0,
    mark DECIMAL(10,2) NOT NULL DEFAULT 0,
    response_time_seconds INT DEFAULT NULL,

    PRIMARY KEY (id),

    CONSTRAINT fk_question_attempt_quiz_attempt
        FOREIGN KEY (quiz_attempt_id)
        REFERENCES mdl_quiz_attempts(id),

    CONSTRAINT fk_question_attempt_question
        FOREIGN KEY (questionid)
        REFERENCES mdl_question(id),

    CONSTRAINT fk_question_attempt_answer
        FOREIGN KEY (selected_answer_id)
        REFERENCES mdl_question_answers(id),

    CONSTRAINT uq_attempt_question
        UNIQUE (quiz_attempt_id, questionid)
);