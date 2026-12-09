CREATE OR REPLACE VIEW web_grade_item_override AS
SELECT w.Course_Key, w.User_Key,
       CAST(SUBSTRING(j.Item_ID, 6) AS UNSIGNED) AS Item_Key,
       CAST(JSON_UNQUOTE(JSON_EXTRACT(w.Snapshot, CONCAT('$.scores."',j.Item_ID,'"'))) AS DECIMAL(10,4)) AS Score_10,
       w.Updated_At
FROM web_grade_confirmation w
JOIN JSON_TABLE(JSON_KEYS(w.Snapshot, '$.scores'), '$[*]'
  COLUMNS (Item_ID VARCHAR(100) PATH '$')) AS j
WHERE w.Group_Code IN ('chuyen_can','giua_ky','cuoi_ky')
  AND j.Item_ID REGEXP '^item_[0-9]+$';
