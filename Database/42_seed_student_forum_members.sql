-- ============================================================
-- 42_seed_student_forum_members.sql
-- KÍCH HOẠT KHU VỰC DIỄN ĐÀN & GHI DANH SINH VIÊN (IDEMPOTENT)
-- ============================================================

USE lms_datawarehouse;

SET SQL_SAFE_UPDATES = 0;

-- Chuyển 2 khu vực khoa/ngành sang chế độ chính thức (Is_Demo = 0)
-- để boardAccess trong forumRoutes.js cho phép thành viên forum_board_member truy cập
UPDATE forum_board
SET Is_Demo = FALSE
WHERE Slug IN ('khoa-demo', 'nganh-demo');

SET SQL_SAFE_UPDATES = 1;

-- Thêm toàn bộ sinh viên đang hoạt động vào các khu vực diễn đàn (Khoa & Ngành)
INSERT IGNORE INTO forum_board_member (Board_ID, User_Key)
SELECT
    b.Board_ID,
    u.User_Key
FROM forum_board b
CROSS JOIN Dim_User u
WHERE LOWER(u.Primary_Role) = 'student'
  AND u.Is_Active = 1;

-- Kiểm tra kết quả
SELECT
    b.Board_ID,
    b.Slug,
    b.Name,
    b.Scope,
    b.Is_Demo,
    COUNT(m.User_Key) AS Total_Members
FROM forum_board b
LEFT JOIN forum_board_member m
    ON m.Board_ID = b.Board_ID
GROUP BY b.Board_ID, b.Slug, b.Name, b.Scope, b.Is_Demo
ORDER BY b.Board_ID;
