-- Add the school-wide forum and explicit major-to-faculty relationships.
USE lms_datawarehouse;
ALTER TABLE forum_board MODIFY Scope ENUM('faculty','major','school') NOT NULL;
ALTER TABLE forum_topic MODIFY Category ENUM('hoc-phan','do-an','tai-lieu','thuc-tap','giai-dap','hoc-bong','hoat-dong','thao-luan') NOT NULL;
CREATE TABLE IF NOT EXISTS forum_major_faculty (
    Major_Board_ID INT UNSIGNED PRIMARY KEY,
    Faculty_Board_ID INT UNSIGNED NOT NULL,
    FOREIGN KEY (Major_Board_ID) REFERENCES forum_board(Board_ID),
    FOREIGN KEY (Faculty_Board_ID) REFERENCES forum_board(Board_ID)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
INSERT IGNORE INTO forum_board (Slug, Name, Scope, Is_Demo)
VALUES ('toan-truong','Toàn trường','school',FALSE);
-- Preserve existing board IDs, memberships, topics and replies.
UPDATE forum_board SET Name='Khoa CNTT' WHERE Slug='khoa-demo';
UPDATE forum_board SET Name='Ngành CNTT' WHERE Slug='nganh-demo';
INSERT IGNORE INTO forum_major_faculty (Major_Board_ID, Faculty_Board_ID)
SELECT m.Board_ID, f.Board_ID FROM forum_board m CROSS JOIN forum_board f
WHERE m.Slug='nganh-demo' AND f.Slug='khoa-demo';
