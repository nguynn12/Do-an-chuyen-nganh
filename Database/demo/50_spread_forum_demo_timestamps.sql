-- Spread fictional discussions across the preceding six weeks.
-- Stable within the day this optional demo seed is run; never changes real posts or replies.
USE lms_datawarehouse;
START TRANSACTION;
CREATE TEMPORARY TABLE forum_demo_topic_time (
    Topic_ID INT UNSIGNED PRIMARY KEY,
    Posted_At DATETIME NOT NULL
) ENGINE=InnoDB;
INSERT INTO forum_demo_topic_time (Topic_ID, Posted_At)
SELECT t.Topic_ID,
    LEAST(
      DATE_ADD(DATE_SUB(TIMESTAMP(CURRENT_DATE()), INTERVAL (1 + CRC32(CONCAT(t.Request_Key, ':day')) MOD 42) DAY),
        INTERVAL (420 + CRC32(CONCAT(t.Request_Key, ':minute')) MOD 960) MINUTE),
      DATE_SUB(TIMESTAMP(CURRENT_DATE()), INTERVAL 16 HOUR),
      COALESCE(DATE_SUB((SELECT MIN(r.Created_At) FROM forum_reply r
        WHERE r.Topic_ID=t.Topic_ID AND r.Author_Key IS NOT NULL), INTERVAL 16 HOUR),
        TIMESTAMP(CURRENT_DATE()))
    )
FROM forum_topic t JOIN forum_sample_author a ON a.Request_Key=t.Request_Key
WHERE t.Author_Key IS NULL;
CREATE TEMPORARY TABLE forum_demo_reply_time (
    Reply_ID INT UNSIGNED PRIMARY KEY,
    Replied_At DATETIME NOT NULL
) ENGINE=InnoDB;
-- Cumulative independently varied delays guarantee chronological ordering.
INSERT INTO forum_demo_reply_time (Reply_ID, Replied_At)
SELECT r.Reply_ID, DATE_ADD(t.Posted_At,
  INTERVAL SUM(5 + CRC32(CONCAT(r.Request_Key, ':delay')) MOD 120)
       OVER (PARTITION BY r.Topic_ID ORDER BY r.Reply_ID ROWS UNBOUNDED PRECEDING) MINUTE)
FROM forum_reply r
JOIN forum_demo_topic_time t ON t.Topic_ID=r.Topic_ID
JOIN forum_sample_author a ON a.Request_Key=r.Request_Key
WHERE r.Author_Key IS NULL;
UPDATE forum_topic t JOIN forum_demo_topic_time d ON d.Topic_ID=t.Topic_ID
SET t.Created_At=d.Posted_At WHERE t.Author_Key IS NULL;
UPDATE forum_reply r JOIN forum_demo_reply_time d ON d.Reply_ID=r.Reply_ID
SET r.Created_At=d.Replied_At WHERE r.Author_Key IS NULL;
UPDATE forum_topic t JOIN forum_demo_topic_time d ON d.Topic_ID=t.Topic_ID
SET t.Last_Activity_At=GREATEST(t.Created_At, COALESCE(
  (SELECT MAX(r.Created_At) FROM forum_reply r WHERE r.Topic_ID=t.Topic_ID), t.Created_At))
WHERE t.Author_Key IS NULL;
DROP TEMPORARY TABLE forum_demo_reply_time;
DROP TEMPORARY TABLE forum_demo_topic_time;
COMMIT;
