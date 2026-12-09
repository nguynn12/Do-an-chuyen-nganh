CREATE TABLE IF NOT EXISTS forum_board (
    Board_ID INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    Slug VARCHAR(80) NOT NULL UNIQUE,
    Name VARCHAR(120) NOT NULL,
    Scope ENUM('faculty', 'major') NOT NULL,
    Is_Demo BOOLEAN NOT NULL DEFAULT FALSE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS forum_board_member (
    Board_ID INT UNSIGNED NOT NULL,
    User_Key INT NOT NULL,
    PRIMARY KEY (Board_ID, User_Key),
    KEY idx_forum_member_user (User_Key, Board_ID),
    FOREIGN KEY (Board_ID) REFERENCES forum_board (Board_ID),
    FOREIGN KEY (User_Key) REFERENCES Dim_User (User_Key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS forum_topic (
    Topic_ID INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    Board_ID INT UNSIGNED NOT NULL,
    Author_Key INT NULL,
    Title VARCHAR(160) NOT NULL,
    Body TEXT NOT NULL,
    Category ENUM('hoc-phan', 'do-an', 'tai-lieu', 'thuc-tap') NOT NULL,
    Request_Key CHAR(36) NOT NULL,
    Reply_Count INT UNSIGNED NOT NULL DEFAULT 0,
    Accepted_Reply_ID INT UNSIGNED NULL,
    Created_At DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    Last_Activity_At DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_forum_topic_request (Request_Key),
    KEY idx_forum_topic_feed (Board_ID, Last_Activity_At DESC, Topic_ID DESC),
    FOREIGN KEY (Board_ID) REFERENCES forum_board (Board_ID),
    FOREIGN KEY (Author_Key) REFERENCES Dim_User (User_Key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS forum_reply (
    Reply_ID INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    Topic_ID INT UNSIGNED NOT NULL,
    Author_Key INT NULL,
    Body TEXT NOT NULL,
    Request_Key CHAR(36) NOT NULL,
    Created_At DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_forum_reply_request (Request_Key),
    KEY idx_forum_reply_topic (Topic_ID, Reply_ID),
    FOREIGN KEY (Topic_ID) REFERENCES forum_topic (Topic_ID),
    FOREIGN KEY (Author_Key) REFERENCES Dim_User (User_Key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

INSERT IGNORE INTO forum_board (Slug, Name, Scope, Is_Demo) VALUES
    ('khoa-demo', 'Khoa CNTT · Demo', 'faculty', TRUE),
    ('nganh-demo', 'Ngành CNTT · Demo', 'major', TRUE);

INSERT IGNORE INTO forum_topic (Board_ID, Title, Body, Category, Request_Key)
SELECT Board_ID, 'Nhóm đồ án nên chia việc và quản lý code thế nào?',
       'Nhóm mình có ba người, cùng làm giao diện và API. Mọi người dùng cách nào để chia việc, review code và tránh ghi đè thay đổi của nhau?',
       'do-an', 'demo-faculty-topic-1' FROM forum_board WHERE Slug = 'khoa-demo'
UNION ALL
SELECT Board_ID, 'Nên bắt đầu tìm chỗ thực tập từ khi nào?',
       'Mình muốn chuẩn bị CV và một dự án để giới thiệu khi nộp hồ sơ. Các bạn có kinh nghiệm nào muốn chia sẻ không?',
       'thuc-tap', 'demo-faculty-topic-2' FROM forum_board WHERE Slug = 'khoa-demo'
UNION ALL
SELECT Board_ID, 'Giải thích chỉ mục ghép trong MySQL bằng ví dụ dễ hiểu?',
       'Mình hiểu chỉ mục một cột, nhưng còn vướng thứ tự các cột trong chỉ mục ghép. Mọi người có thể lấy ví dụ từ danh sách bài viết không?',
       'hoc-phan', 'demo-major-topic-1' FROM forum_board WHERE Slug = 'nganh-demo'
UNION ALL
SELECT Board_ID, 'Tài liệu luyện SQL có bài tập theo từng mức',
       'Mình đang ôn JOIN và GROUP BY. Bạn nào biết tài liệu có bộ dữ liệu nhỏ để tự chạy truy vấn thì cho mình xin gợi ý.',
       'tai-lieu', 'demo-major-topic-2' FROM forum_board WHERE Slug = 'nganh-demo';

INSERT IGNORE INTO forum_reply (Topic_ID, Body, Request_Key)
SELECT Topic_ID, 'Ví dụ chỉ mục (Board_ID, Last_Activity_At) phù hợp khi lọc theo khu vực rồi sắp xếp theo hoạt động. Bạn có thể so sánh kế hoạch thực thi với EXPLAIN trước và sau khi thêm chỉ mục.',
       'demo-major-reply-1' FROM forum_topic WHERE Request_Key = 'demo-major-topic-1';

UPDATE forum_topic t JOIN forum_reply r ON r.Topic_ID = t.Topic_ID AND r.Request_Key = 'demo-major-reply-1'
SET t.Reply_Count = GREATEST(t.Reply_Count, 1), t.Accepted_Reply_ID = COALESCE(t.Accepted_Reply_ID, r.Reply_ID)
WHERE t.Request_Key = 'demo-major-topic-1';
