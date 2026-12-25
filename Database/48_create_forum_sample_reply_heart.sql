-- Demonstration reaction counts are independent of real student reactions.
USE lms_datawarehouse;
CREATE TABLE IF NOT EXISTS forum_sample_reply_heart (
    Reply_ID INT UNSIGNED PRIMARY KEY,
    Heart_Count INT UNSIGNED NOT NULL,
    FOREIGN KEY (Reply_ID) REFERENCES forum_reply(Reply_ID) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
