-- Stable, varied counts for fictional comments only. Reruns do not add likes.
USE lms_datawarehouse;
INSERT IGNORE INTO forum_sample_reply_heart (Reply_ID, Heart_Count)
SELECT Reply_ID,
    CASE
        WHEN draw < 22 THEN 0
        WHEN draw < 55 THEN 1 + spread MOD 3
        WHEN draw < 83 THEN 4 + spread MOD 5
        WHEN draw < 97 THEN 9 + spread MOD 6
        ELSE 15 + spread MOD 8
    END
FROM (
    SELECT r.Reply_ID, CRC32(CONCAT(r.Request_Key, ':sample-heart')) MOD 100 AS draw,
           CRC32(CONCAT(r.Request_Key, ':sample-count')) AS spread
    FROM forum_reply r
    JOIN forum_sample_author a ON a.Request_Key=r.Request_Key
    WHERE r.Author_Key IS NULL
) AS sample_replies;
