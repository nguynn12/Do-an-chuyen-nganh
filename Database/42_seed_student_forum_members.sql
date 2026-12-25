-- Enable membership-based access for the two existing DLU boards only.
USE lms_datawarehouse;

START TRANSACTION;

INSERT INTO forum_board_member (Board_ID, User_Key)
SELECT b.Board_ID, u.User_Key
FROM forum_board b
CROSS JOIN Dim_User u
WHERE b.Slug IN ('khoa-demo', 'nganh-demo')
  AND b.Is_Demo = TRUE
  AND LOWER(u.Primary_Role) = 'student'
  AND u.Is_Active = 1
ON DUPLICATE KEY UPDATE User_Key = forum_board_member.User_Key;

UPDATE forum_board
SET Is_Demo = FALSE
WHERE Slug IN ('khoa-demo', 'nganh-demo') AND Is_Demo = TRUE;

COMMIT;
