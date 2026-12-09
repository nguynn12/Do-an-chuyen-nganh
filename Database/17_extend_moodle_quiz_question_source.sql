-- ============================================================
-- 17_extend_moodle_quiz_question_source.sql
-- BỔ SUNG MOODLE SOURCE GIẢ LẬP CHO CÂU HỎI & LƯỢT LÀM QUIZ
-- Tương thích 100% với mdl_quiz, mdl_grade_items, mdl_grade_grades
-- ============================================================

USE lms_moodle_source;

SET SQL_SAFE_UPDATES = 0;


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


-- ============================================================
-- 3. NẠP 80 CÂU HỎI CHUYÊN NGÀNH (20 CÂU / QUIZ x 4 MÔN)
-- Idempotent bằng ON DUPLICATE KEY UPDATE
-- ============================================================

INSERT INTO mdl_question_sim
(
    id,
    quiz_id,
    question_number,
    topic_tag,
    question_text,
    correct_answer,
    wrong_answer_sample,
    partial_answer_sample,
    max_mark,
    short_explanation
)
VALUES
-- ------------------------------------------------------------
-- QUIZ 3001: CS301 - CƠ SỞ DỮ LIỆU (Quiz SQL) - 20 CÂU
-- ------------------------------------------------------------
(300101, 3001, 1, 'Truy vấn SELECT & JOIN',
 'Loại JOIN nào trả về tất cả các dòng của bảng bên trái và các dòng khớp từ bảng bên phải (nếu không khớp trả về NULL)?',
 'LEFT OUTER JOIN (LEFT JOIN)',
 'INNER JOIN',
 'LEFT JOIN (chỉ nêu tên rút gọn, thiếu điều kiện trả về NULL khi không khớp)',
 0.50,
 'LEFT JOIN giữ toàn bộ bản ghi ở bảng bên trái và điền NULL cho các cột của bảng bên phải nếu không tìm thấy dòng khớp.'),

(300102, 3001, 2, 'Truy vấn SELECT & JOIN',
 'Mệnh đề nào được dùng để loại bỏ các bản ghi trùng lặp trong kết quả câu lệnh SELECT?',
 'SELECT DISTINCT',
 'SELECT UNIQUE ALL',
 'GROUP BY (có thể gộp trùng nhưng không phải từ khóa chuyên dụng cho SELECT đơn giản)',
 0.50,
 'Từ khóa DISTINCT đặt ngay sau SELECT giúp loại bỏ các dòng có giá trị trùng nhau hoàn toàn trên các cột được chọn.'),

(300103, 3001, 3, 'Truy vấn SELECT & JOIN',
 'Trong SQL, toán tử LIKE với mẫu ''A%'' sẽ khớp với chuỗi nào sau đây?',
 'Mọi chuỗi bắt đầu bằng ký tự A (có độ dài bất kỳ)',
 'Chỉ các chuỗi có đúng 2 ký tự bắt đầu bằng A',
 'Các chuỗi chứa ký tự A ở đầu (nhưng nhầm % chỉ khớp ít nhất 1 ký tự)',
 0.50,
 'Ký tự đại diện % trong LIKE khớp với 0, 1 hoặc nhiều ký tự bất kỳ; còn dấu gạch dưới _ mới khớp đúng 1 ký tự.'),

(300104, 3001, 4, 'Truy vấn SELECT & JOIN',
 'Sự khác biệt chính giữa UNION và UNION ALL trong SQL là gì?',
 'UNION tự động loại bỏ dòng trùng lặp, còn UNION ALL giữ lại toàn bộ kể cả dòng trùng',
 'UNION nhanh hơn UNION ALL vì không cần kiểm tra dữ liệu',
 'Cả hai đều gộp kết quả nhưng chưa chỉ rõ chi phí sắp xếp/khử trùng của UNION',
 0.50,
 'UNION thực hiện khử trùng lặp (tốn chi phí sắp xếp/hash), trong khi UNION ALL nối thẳng kết quả nên nhanh hơn.'),

(300105, 3001, 5, 'Hàm tổng hợp & GROUP BY',
 'Sự khác nhau cốt lõi giữa mệnh đề WHERE và HAVING trong câu truy vấn SQL là gì?',
 'WHERE lọc từng dòng trước khi gom nhóm; HAVING lọc các nhóm sau khi thực hiện GROUP BY',
 'WHERE chỉ dùng cho kiểu số còn HAVING chỉ dùng cho kiểu chuỗi',
 'HAVING dùng với hàm tổng hợp nhưng nhầm thứ tự thực thi so với WHERE',
 0.50,
 'WHERE lọc dữ liệu thô trước bước GROUP BY nên không dùng được với hàm tổng hợp như COUNT/AVG; HAVING lọc sau khi đã gom nhóm.'),

(300106, 3001, 6, 'Hàm tổng hợp & GROUP BY',
 'Hàm COUNT(column_name) khác gì so với COUNT(*) trong SQL?',
 'COUNT(column_name) bỏ qua các giá trị NULL, còn COUNT(*) đếm tất cả các dòng kể cả dòng chứa NULL',
 'COUNT(column_name) luôn trả về kết quả lớn hơn COUNT(*)',
 'COUNT(*) đếm tất cả các dòng nhưng chưa nêu rõ hành vi bỏ qua NULL của COUNT(column_name)',
 0.50,
 'COUNT(*) đếm tổng số bản ghi của bảng/nhóm, còn COUNT(cột) chỉ đếm những dòng mà cột đó khác NULL.'),

(300107, 3001, 7, 'Hàm tổng hợp & GROUP BY',
 'Khi bật chế độ ONLY_FULL_GROUP_BY trong MySQL, quy tắc nào bắt buộc phải tuân thủ?',
 'Mọi cột trong SELECT không nằm trong hàm tổng hợp phải xuất hiện trong mệnh đề GROUP BY',
 'Chỉ được chọn tối đa 2 cột trong mệnh đề SELECT',
 'Phải có GROUP BY cho cột chính nhưng thiếu các cột phụ không tổng hợp',
 0.50,
 'Chế độ ONLY_FULL_GROUP_BY đảm bảo tính xác định của kết quả: mọi cột không tổng hợp trong SELECT phải phụ thuộc hàm hoặc nằm trong GROUP BY.'),

(300108, 3001, 8, 'Hàm tổng hợp & GROUP BY',
 'Thứ tự thực thi logic đúng của các mệnh đề trong một câu SELECT là gì?',
 'FROM -> WHERE -> GROUP BY -> HAVING -> SELECT -> ORDER BY',
 'SELECT -> FROM -> WHERE -> GROUP BY -> ORDER BY -> HAVING',
 'FROM -> WHERE -> GROUP BY -> SELECT -> HAVING -> ORDER BY (đảo vị trí HAVING và SELECT)',
 0.50,
 'SQL xử lý nguồn dữ liệu (FROM), lọc dòng (WHERE), gom nhóm (GROUP BY), lọc nhóm (HAVING), chọn cột (SELECT) rồi mới sắp xếp (ORDER BY).'),

(300109, 3001, 9, 'Khóa & Ràng buộc toàn vẹn',
 'Khóa chính (PRIMARY KEY) trên một bảng quan hệ đảm bảo hai tính chất nào?',
 'Giá trị duy nhất (UNIQUE) và không được rỗng (NOT NULL)',
 'Cho phép chứa tối đa một giá trị NULL và không cần duy nhất',
 'Chỉ nêu tính duy nhất (UNIQUE), thiếu ràng buộc NOT NULL',
 0.50,
 'PRIMARY KEY định danh duy nhất mỗi bản ghi trong bảng nên bắt buộc vừa UNIQUE vừa NOT NULL.'),

(300110, 3001, 10, 'Khóa & Ràng buộc toàn vẹn',
 'Ràng buộc khóa ngoại (FOREIGN KEY) có vai trò chính là gì trong cơ sở dữ liệu quan hệ?',
 'Đảm bảo toàn vẹn tham chiếu giữa bảng con và bảng cha',
 'Tự động mã hóa dữ liệu nhạy cảm giữa hai bảng',
 'Liên kết hai bảng nhưng chưa nêu rõ cơ chế bảo vệ toàn vẹn tham chiếu',
 0.50,
 'FOREIGN KEY ngăn việc chèn giá trị không tồn tại ở bảng cha hoặc xóa bản ghi cha đang được bảng con tham chiếu.'),

(300111, 3001, 11, 'Khóa & Ràng buộc toàn vẹn',
 'Khi khai báo khóa ngoại với ON DELETE CASCADE, điều gì xảy ra nếu xóa một dòng ở bảng cha?',
 'Tất cả các dòng ở bảng con đang tham chiếu tới dòng đó sẽ tự động bị xóa theo',
 'Hệ quản trị CSDL sẽ chặn thao tác xóa và báo lỗi',
 'Cập nhật bảng con nhưng nhầm thành gán NULL (ON DELETE SET NULL)',
 0.50,
 'ON DELETE CASCADE lan truyền thao tác xóa từ bảng cha xuống toàn bộ bản ghi phụ thuộc ở bảng con.'),

(300112, 3001, 12, 'Khóa & Ràng buộc toàn vẹn',
 'Một bảng trong MySQL có thể có bao nhiêu khóa chính (PRIMARY KEY) và bao nhiêu ràng buộc UNIQUE?',
 'Tối đa 1 PRIMARY KEY (có thể gồm nhiều cột) và có thể có nhiều ràng buộc UNIQUE',
 'Có thể có nhiều PRIMARY KEY độc lập trên cùng một bảng',
 '1 PRIMARY KEY nhưng nhầm mỗi bảng chỉ có tối đa 1 UNIQUE',
 0.50,
 'Mỗi bảng chỉ có duy nhất một PRIMARY KEY (đơn hoặc tổ hợp nhiều cột), nhưng có thể định nghĩa nhiều cột/nhóm cột UNIQUE.'),

(300113, 3001, 13, 'Chuẩn hóa cơ sở dữ liệu',
 'Điều kiện bắt buộc để một quan hệ đạt dạng chuẩn 1 (1NF) là gì?',
 'Mọi thuộc tính chỉ chứa giá trị nguyên tố (atomic), không có nhóm lặp hay thuộc tính đa trị',
 'Không có phụ thuộc bắc cầu giữa các thuộc tính không khóa',
 'Không có dòng trùng lặp nhưng thiếu yêu cầu thuộc tính nguyên tố',
 0.50,
 'Dạng chuẩn 1NF yêu cầu mỗi ô dữ liệu chỉ lưu một giá trị đơn lẻ, không lưu danh sách hay nhóm cột lặp.'),

(300114, 3001, 14, 'Chuẩn hóa cơ sở dữ liệu',
 'Dạng chuẩn 2 (2NF) loại bỏ loại phụ thuộc hàm nào?',
 'Phụ thuộc hàm bộ phận (thuộc tính không khóa chỉ phụ thuộc vào một phần của khóa chính tổ hợp)',
 'Phụ thuộc hàm đầy đủ vào khóa chính',
 'Loại bỏ dư thừa dữ liệu nhưng nhầm sang phụ thuộc bắc cầu của 3NF',
 0.50,
 'Một bảng ở 1NF đạt 2NF khi mọi thuộc tính không khóa đều phụ thuộc đầy đủ vào toàn bộ khóa chính (không phụ thuộc bộ phận).'),

(300115, 3001, 15, 'Chuẩn hóa cơ sở dữ liệu',
 'Một bảng đạt dạng chuẩn 3 (3NF) khi đạt 2NF và thỏa mãn thêm điều kiện nào?',
 'Không tồn tại phụ thuộc bắc cầu từ thuộc tính không khóa này sang thuộc tính không khóa khác',
 'Mọi thuộc tính đều phải là khóa ngoại',
 'Không có phụ thuộc bộ phận và giảm lặp dữ liệu (chưa nêu chính xác phụ thuộc bắc cầu)',
 0.50,
 '3NF loại bỏ phụ thuộc bắc cầu (A -> B -> C với B, C không phải khóa) nhằm tránh bất thường khi thêm, sửa, xóa.'),

(300116, 3001, 16, 'Chuẩn hóa cơ sở dữ liệu',
 'Trong thiết kế Data Warehouse (lược đồ hình sao Star Schema), vì sao các bảng Dimension thường được phi chuẩn hóa (denormalized)?',
 'Để giảm số lượng phép JOIN và tăng tốc độ truy vấn phân tích (OLAP)',
 'Để tiết kiệm tối đa dung lượng lưu trữ ổ đĩa hơn dạng chuẩn 3NF',
 'Giúp truy vấn dễ viết hơn nhưng chưa nêu mục tiêu giảm JOIN cho OLAP',
 0.50,
 'Star Schema ưu tiên hiệu năng đọc/tổng hợp dữ liệu lớn nên chấp nhận dư thừa có kiểm soát ở bảng Dimension để giảm JOIN.'),

(300117, 3001, 17, 'Index & Transaction',
 'Nhược điểm chính khi tạo quá nhiều Index trên một bảng có tần suất ghi cao là gì?',
 'Làm chậm các thao tác INSERT, UPDATE, DELETE và tốn thêm dung lượng lưu trữ',
 'Làm chậm các câu truy vấn SELECT có điều kiện WHERE',
 'Tốn dung lượng lưu trữ nhưng quên ảnh hưởng tới tốc độ INSERT/UPDATE/DELETE',
 0.50,
 'Mỗi lần dữ liệu thay đổi, hệ quản trị CSDL phải cập nhật lại cấu trúc cây B-Tree của tất cả các Index liên quan.'),

(300118, 3001, 18, 'Index & Transaction',
 'Trong 4 tính chất ACID của Transaction, chữ "A" (Atomicity) có nghĩa là gì?',
 'Tính nguyên tử: mọi thao tác trong transaction hoặc thực hiện thành công hết, hoặc hủy bỏ (rollback) hoàn toàn',
 'Tính tự động: transaction tự động chạy định kỳ mỗi ngày',
 'Đảm bảo dữ liệu không mất nhưng nhầm với tính bền vững (Durability)',
 0.50,
 'Atomicity đảm bảo giao dịch diễn ra theo nguyên tắc "tất cả hoặc không có gì", tránh trạng thái dữ liệu dở dang khi có lỗi.'),

(300119, 3001, 19, 'Index & Transaction',
 'Với Composite Index (User_Key, Course_Key), truy vấn nào tận dụng được quy tắc tiền tố trái nhất (Leftmost Prefix)?',
 'WHERE User_Key = 5 AND Course_Key = 2 hoặc WHERE User_Key = 5',
 'Chỉ WHERE Course_Key = 2',
 'WHERE User_Key = 5 AND Course_Key = 2 (bỏ sót trường hợp chỉ lọc theo User_Key)',
 0.50,
 'B-Tree Composite Index (A, B) hỗ trợ tối ưu khi điều kiện lọc bắt đầu từ cột đầu tiên A hoặc cả (A, B), không tối ưu nếu chỉ lọc mỗi B.'),

(300120, 3001, 20, 'Index & Transaction',
 'Câu lệnh nào dùng để hoàn tác toàn bộ thay đổi chưa lưu trong một Transaction khi phát sinh lỗi?',
 'ROLLBACK',
 'COMMIT',
 'REVERT TRANSACTION (sai cú pháp chuẩn SQL)',
 0.50,
 'ROLLBACK khôi phục dữ liệu về trạng thái trước khi bắt đầu Transaction, trong khi COMMIT xác nhận lưu vĩnh viễn.'),

-- ------------------------------------------------------------
-- QUIZ 3002: WEB302 - LẬP TRÌNH WEB (Quiz JavaScript) - 20 CÂU
-- ------------------------------------------------------------
(300201, 3002, 1, 'Biến, Scope & Closure',
 'Sự khác biệt chính về phạm vi (scope) giữa từ khóa var và let trong JavaScript là gì?',
 'var có function-scope, còn let có block-scope ({})',
 'var chỉ dùng được cho số, còn let dùng cho mọi kiểu dữ liệu',
 'let không thể khai báo lại trong cùng block nhưng chưa nêu rõ function-scope của var',
 0.50,
 'let và const bị giới hạn trong khối lệnh {} (block-scope), trong khi var có phạm vi toàn hàm (function-scope) và dễ gây lỗi rò rỉ biến trong vòng lặp.'),

(300202, 3002, 2, 'Biến, Scope & Closure',
 'Closure trong JavaScript được hiểu chính xác là gì?',
 'Một hàm ghi nhớ và có thể truy cập các biến thuộc phạm vi bên ngoài (lexical scope) ngay cả khi hàm ngoài đã thực thi xong',
 'Cơ chế tự động đóng kết nối trình duyệt khi hàm chạy xong',
 'Hàm lồng trong hàm khác nhưng chưa nêu việc giữ tham chiếu biến sau khi hàm ngoài kết thúc',
 0.50,
 'Closure giúp hàm con bảo toàn môi trường từ vựng (lexical environment) của hàm cha, thường dùng để đóng gói dữ liệu private hoặc tạo factory function.'),

(300203, 3002, 3, 'Biến, Scope & Closure',
 'Kết quả của biểu thức `0 === "0"` và `0 == "0"` trong JavaScript lần lượt là gì?',
 'false và true',
 'true và true',
 'false và false (nhầm toán tử == không ép kiểu)',
 0.50,
 'Toán tử === so sánh nghiêm ngặt cả giá trị lẫn kiểu dữ liệu (number !== string), còn == thực hiện ép kiểu ngầm nên 0 == "0" trả về true.'),

(300204, 3002, 4, 'Biến, Scope & Closure',
 'Điều gì xảy ra nếu truy cập một biến khai báo bằng `let` trước dòng khai báo của nó (Temporal Dead Zone)?',
 'Phát sinh lỗi ReferenceError',
 'Trả về giá trị undefined giống như var',
 'Báo lỗi cú pháp SyntaxError (nhầm loại lỗi)',
 0.50,
 'Biến let/const vẫn được hoist nhưng nằm trong Temporal Dead Zone cho đến khi dòng khai báo được thực thi, truy cập sớm sẽ ném ReferenceError.'),

(300205, 3002, 5, 'DOM & Xử lý sự kiện',
 'Phương thức `event.preventDefault()` dùng để làm gì khi xử lý sự kiện submit của thẻ `<form>`?',
 'Ngăn hành vi mặc định của trình duyệt (tải lại trang khi submit form)',
 'Ngăn sự kiện nổi bọt (bubbling) lên các phần tử cha',
 'Dừng xử lý form nhưng nhầm lẫn với stopPropagation()',
 0.50,
 'preventDefault() chặn hành động mặc định của trình duyệt (như reload trang ở form hoặc mở link ở thẻ a), còn stopPropagation() mới chặn lan truyền sự kiện.'),

(300206, 3002, 6, 'DOM & Xử lý sự kiện',
 'Kỹ thuật Event Delegation trong DOM hoạt động dựa trên cơ chế nào?',
 'Event Bubbling: gắn một listener ở phần tử cha để xử lý sự kiện cho nhiều phần tử con',
 'Gắn riêng lẻ từng addEventListener vào từng phần tử con bằng vòng lặp',
 'Gắn listener ở phần tử cha nhưng chưa nêu cơ chế Event Bubbling và event.target',
 0.50,
 'Event Delegation tận dụng sự kiện nổi bọt lên phần tử cha, giúp giảm tiêu thụ bộ nhớ và tự động hoạt động với các phần tử con thêm động.'),

(300207, 3002, 7, 'DOM & Xử lý sự kiện',
 'Sự khác nhau giữa `document.querySelector()` và `document.querySelectorAll()` là gì?',
 'querySelector() trả về phần tử đầu tiên khớp selector; querySelectorAll() trả về NodeList chứa tất cả phần tử khớp',
 'querySelectorAll() chỉ tìm theo class, không hỗ trợ CSS selector phức tạp',
 'querySelectorAll() trả về nhiều phần tử nhưng nhầm kiểu trả về là Array thuần',
 0.50,
 'querySelector trả về 1 Element (hoặc null), còn querySelectorAll trả về tĩnh một NodeList (có forEach nhưng không có sẵn map/filter như Array).'),

(300208, 3002, 8, 'DOM & Xử lý sự kiện',
 'Vì sao nên hạn chế gán trực tiếp dữ liệu người dùng nhập vào thuộc tính `innerHTML`?',
 'Dễ phát sinh lỗ hổng bảo mật XSS (Cross-Site Scripting) nếu chuỗi chứa mã script độc hại',
 'Vì innerHTML không hiển thị được tiếng Việt có dấu',
 'Làm chậm render DOM nhưng bỏ sót nguy cơ bảo mật XSS',
 0.50,
 'innerHTML phân tích và thực thi chuỗi dưới dạng HTML; với dữ liệu văn bản thuần từ người dùng nên ưu tiên dùng textContent để tránh XSS.'),

(300209, 3002, 9, 'Bất đồng bộ (Promise & Async/Await)',
 'Một Promise trong JavaScript có 3 trạng thái nào?',
 'pending, fulfilled, rejected',
 'loading, success, error',
 'pending và resolved (thiếu trạng thái rejected)',
 0.50,
 'Promise bắt đầu ở trạng thái pending và chỉ chuyển một lần sang fulfilled (thành công) hoặc rejected (thất bại).'),

(300210, 3002, 10, 'Bất đồng bộ (Promise & Async/Await)',
 'Một hàm khai báo với từ khóa `async` luôn trả về kiểu giá trị gì?',
 'Luôn trả về một Promise (giá trị return sẽ được tự động bọc trong Promise.resolve)',
 'Trả về trực tiếp giá trị đồng bộ như hàm bình thường',
 'Chỉ trả về Promise khi bên trong có dùng từ khóa await',
 0.50,
 'Bất kỳ hàm async nào cũng luôn trả về một Promise, kể cả khi bạn chỉ return một số hoặc chuỗi thông thường.'),

(300211, 3002, 11, 'Bất đồng bộ (Promise & Async/Await)',
 'Để bắt lỗi khi sử dụng `await` trong hàm `async`, cách chuẩn là gì?',
 'Bọc khối lệnh await trong cấu trúc try { ... } catch (error) { ... }',
 'Dùng lệnh if (error) ngay sau dòng await',
 'Dùng .catch() ở ngoài hàm nhưng quên xử lý lỗi cục bộ bằng try/catch',
 0.50,
 'Khi Promise bị reject, lệnh await sẽ ném ra ngoại lệ, vì vậy cần try/catch để bắt và xử lý lỗi an toàn.'),

(300212, 3002, 12, 'Bất đồng bộ (Promise & Async/Await)',
 'Khi cần chạy song song 2 API độc lập và chờ cả hai hoàn tất, nên dùng phương thức nào?',
 'Promise.all([api1(), api2()])',
 'Gọi tuần tự await api1(); await api2();',
 'Promise.race([api1(), api2()]) (nhầm với lấy kết quả nhanh nhất)',
 0.50,
 'Promise.all khởi chạy song song tất cả Promise và trả về mảng kết quả khi mọi Promise đều thành công, giúp giảm tổng thời gian chờ.'),

(300213, 3002, 13, 'ES6 & Thao tác Mảng/Object',
 'Sự khác biệt giữa `Array.prototype.map()` và `Array.prototype.forEach()` là gì?',
 'map() trả về một mảng mới với các phần tử đã biến đổi; forEach() chỉ duyệt và trả về undefined',
 'forEach() tạo mảng mới còn map() thay đổi trực tiếp mảng gốc',
 'map() dùng để biến đổi mảng nhưng chưa nêu rõ forEach() trả về undefined',
 0.50,
 'map() phục vụ biến đổi dữ liệu bất biến (immutable) và trả về mảng mới có cùng độ dài, còn forEach() chỉ dùng cho tác vụ phụ (side effects).'),

(300214, 3002, 14, 'ES6 & Thao tác Mảng/Object',
 'Phép toán Spread `{ ...obj }` thực hiện kiểu sao chép nào đối với một Object có thuộc tính lồng nhau?',
 'Shallow copy (sao chép nông: các object con bên trong vẫn dùng chung tham chiếu)',
 'Deep copy hoàn toàn mọi cấp độ lồng nhau',
 'Sao chép các thuộc tính cấp 1 nhưng nhầm object con cũng được tách độc lập',
 0.50,
 'Toán tử spread chỉ sao chép giá trị ở tầng ngoài cùng; nếu muốn sao chép sâu cần dùng structuredClone() hoặc thư viện chuyên dụng.'),

(300215, 3002, 15, 'ES6 & Thao tác Mảng/Object',
 'Arrow Function (`() => {}`) khác hàm truyền thống ở điểm nào về từ khóa `this`?',
 'Arrow Function không có `this` riêng mà kế thừa `this` từ lexical scope bao quanh nó',
 'Arrow Function luôn trỏ `this` về đối tượng gọi hàm',
 'Cú pháp ngắn hơn nhưng không nêu sự khác biệt về lexical `this`',
 0.50,
 'Do không tự bind `this`, Arrow Function rất hữu ích trong callback nhưng không nên dùng làm phương thức cần `this` động của object/constructor.'),

(300216, 3002, 16, 'ES6 & Thao tác Mảng/Object',
 'Trong ES6, Destructuring `const { name, age = 20 } = user;` có ý nghĩa gì?',
 'Trích xuất thuộc tính name và age từ user; nếu user.age là undefined thì gán giá trị mặc định 20',
 'Gán cứng age = 20 bất kể giá trị trong user là bao nhiêu',
 'Trích xuất thuộc tính nhưng nhầm giá trị mặc định áp dụng cả khi user.age = null',
 0.50,
 'Giá trị mặc định trong destructuring chỉ được kích hoạt khi thuộc tính đó là undefined (không kích hoạt với null hay 0).'),

(300217, 3002, 17, 'HTTP, Fetch & REST API',
 'Với hàm `fetch(url)` trong trình duyệt, điều gì xảy ra khi server trả về mã lỗi HTTP 404 hoặc 500?',
 'Promise của fetch vẫn resolve (không reject); cần kiểm tra `response.ok` để phát hiện lỗi HTTP',
 'fetch tự động reject Promise và nhảy vào khối catch',
 'Trả về response nhưng quên kiểm tra thuộc tính response.ok / response.status',
 0.50,
 'fetch() chỉ reject khi gặp lỗi mạng hoặc request bị hủy; các mã HTTP 4xx/5xx vẫn resolve nên bắt buộc phải kiểm tra if (!res.ok).'),

(300218, 3002, 18, 'HTTP, Fetch & REST API',
 'Trong chuẩn REST API, phương thức HTTP nào thường dùng để cập nhật một phần (partial update) tài nguyên?',
 'PATCH',
 'GET',
 'PUT (thường dùng để thay thế toàn bộ tài nguyên hơn là cập nhật từng phần)',
 0.50,
 'POST tạo mới, PUT thay thế toàn bộ tài nguyên, PATCH cập nhật một phần, và DELETE dùng để xóa tài nguyên.'),

(300219, 3002, 19, 'HTTP, Fetch & REST API',
 'Mã trạng thái HTTP `401 Unauthorized` và `403 Forbidden` khác nhau như thế nào?',
 '401 là chưa xác thực (thiếu/sai token đăng nhập); 403 là đã xác thực nhưng không đủ quyền truy cập',
 '401 là lỗi server còn 403 là không tìm thấy đường dẫn',
 'Cả hai đều là lỗi quyền truy cập nhưng chưa phân biệt bước xác thực (AuthN) và phân quyền (AuthZ)',
 0.50,
 '401 yêu cầu người dùng đăng nhập/cung cấp thông tin xác thực hợp lệ; 403 từ chối dù đã biết danh tính vì vai trò không được phép.'),

(300220, 3002, 20, 'HTTP, Fetch & REST API',
 'Lỗi CORS (Cross-Origin Resource Sharing) xảy ra khi nào và được cấu hình cho phép ở phía nào?',
 'Xảy ra khi trình duyệt chặn request khác origin (domain/port/protocol); cần cấu hình header Access-Control-Allow-Origin ở phía Server',
 'Là lỗi cú pháp JavaScript ở Frontend và phải tắt bằng code React',
 'Xảy ra khi khác port nhưng nhầm cách xử lý nằm hoàn toàn ở Frontend',
 0.50,
 'CORS là cơ chế bảo mật của trình duyệt; Server phải phản hồi các header CORS hợp lệ để cho phép Frontend ở origin khác gọi API.'),

-- ------------------------------------------------------------
-- QUIZ 3003: GAME401 - PHÁT TRIỂN GAME NÂNG CAO (Quiz Unity - C# & Unity) - 20 CÂU
-- ------------------------------------------------------------
(300301, 3003, 1, 'C# Cú pháp & Kiểu dữ liệu',
 'Trong C#, kiểu dữ liệu nào thuộc nhóm Value Type (lưu giá trị trực tiếp trên Stack)?',
 'int, float, bool, struct',
 'string, class, Array',
 'int và float (nhưng nhầm string cũng là Value Type)',
 0.50,
 'Trong C#, các kiểu nguyên thủy số học, bool và struct là Value Type; còn class, string và mảng là Reference Type lưu trên Heap.'),

(300302, 3003, 2, 'C# Cú pháp & Kiểu dữ liệu',
 'Trong C#, vì sao phép chia `int result = 5 / 2;` trả về `2` thay vì `2.5`?',
 'Vì cả hai toán hạng đều là số nguyên (int) nên C# thực hiện phép chia lấy phần nguyên',
 'Vì C# tự động làm tròn xuống cho mọi phép chia kể cả kiểu float',
 'Do biến result kiểu int nhưng quên rằng bản thân biểu thức 5 / 2 đã cắt phần thập phân trước khi gán',
 0.50,
 'Muốn có kết quả 2.5f cần ít nhất một toán hạng là số thực (ví dụ 5f / 2 hoặc (float)5 / 2).'),

(300303, 3003, 3, 'C# Cú pháp & Kiểu dữ liệu',
 'Từ khóa `ref` và `out` khi truyền tham số vào hàm trong C# khác nhau ở điểm nào?',
 'Biến truyền với `ref` phải được khởi tạo trước khi gọi hàm; biến truyền với `out` bắt buộc phải được gán giá trị bên trong hàm',
 'Cả hai đều truyền tham trị và không làm thay đổi biến gốc',
 'Cả hai đều truyền tham chiếu nhưng nhầm điều kiện khởi tạo trước khi gọi hàm',
 0.50,
 'ref dùng để đọc và sửa biến đã có giá trị sẵn; out dùng để hàm trả thêm dữ liệu ra ngoài (như TryParse) nên phải gán trước khi thoát hàm.'),

(300304, 3003, 4, 'C# Cú pháp & Kiểu dữ liệu',
 'Trong C#, tại sao nối chuỗi nhiều lần trong vòng lặp nên dùng `StringBuilder` thay vì toán tử `+` trên `string`?',
 'Vì `string` là bất biến (immutable), mỗi lần nối bằng `+` đều cấp phát một đối tượng chuỗi mới trên Heap gây tốn GC',
 'Vì toán tử `+` không hoạt động bên trong vòng lặp for',
 'StringBuilder chạy nhanh hơn nhưng chưa giải thích được tính bất biến (immutable) của string',
 0.50,
 'Trong Game/Unity, cấp phát nhiều string rác trong vòng lặp gây Garbage Collection spike làm giật khung hình (FPS drop).'),

(300305, 3003, 5, 'C# Cấu trúc điều khiển & Mảng',
 'Sự khác biệt giữa vòng lặp `while` và `do-while` trong C# là gì?',
 'do-while kiểm tra điều kiện sau nên luôn chạy thân vòng lặp ít nhất 1 lần; while kiểm tra điều kiện trước',
 'while chạy nhanh hơn do-while gấp đôi',
 'do-while chạy ít nhất 1 lần nhưng nhầm cú pháp không cần dấu chấm phẩy sau while()',
 0.50,
 'do-while phù hợp khi cần thực thi ít nhất một lượt (như hiển thị menu) rồi mới quyết định có lặp tiếp hay không.'),

(300306, 3003, 6, 'C# Cấu trúc điều khiển & Mảng',
 'Điều gì xảy ra nếu truy cập phần tử `arr[5]` của một mảng `int[] arr = new int[5];` trong C#?',
 'Chương trình ném ngoại lệ IndexOutOfRangeException vì chỉ số hợp lệ chỉ từ 0 đến 4',
 'Trả về giá trị mặc định 0',
 'Mảng tự động mở rộng kích thước thành 6 phần tử',
 0.50,
 'Mảng trong C# đánh chỉ số từ 0 đến Length - 1 và có kích thước cố định sau khi khởi tạo.'),

(300307, 3003, 7, 'C# Cấu trúc điều khiển & Mảng',
 'Trong C#, điểm khác biệt chính giữa mảng `T[]` và `List<T>` là gì?',
 'Mảng có kích thước cố định; `List<T>` có kích thước động và hỗ trợ các phương thức Add/Remove tiện lợi',
 'List<T> chỉ lưu được kiểu chuỗi string',
 'List<T> co giãn kích thước nhưng nhầm List<T> luôn truy cập phần tử theo index chậm hơn O(1)',
 0.50,
 'List<T> dùng mảng nội bộ tự nhân đôi dung lượng khi đầy, vẫn truy cập theo chỉ số với độ phức tạp O(1).'),

(300308, 3003, 8, 'C# Cấu trúc điều khiển & Mảng',
 'Lệnh `continue` bên trong vòng lặp `for` có tác dụng gì?',
 'Bỏ qua phần còn lại của lần lặp hiện tại và chuyển sang bước tăng biến đếm cho lần lặp kế tiếp',
 'Thoát hẳn khỏi toàn bộ vòng lặp for ngay lập tức',
 'Bỏ qua câu lệnh hiện tại nhưng nhầm sẽ bỏ qua luôn bước cập nhật biến đếm (i++)',
 0.50,
 'break thoát hoàn toàn khỏi vòng lặp, còn continue chỉ kết thúc sớm lượt lặp hiện tại và tiếp tục vòng lặp mới.'),

(300309, 3003, 9, 'C# Lập trình hướng đối tượng (OOP)',
 'Để ghi đè (override) một phương thức của lớp cha trong C#, cặp từ khóa nào phải được dùng đúng?',
 'Lớp cha khai báo `virtual` (hoặc `abstract`), lớp con khai báo `override`',
 'Lớp cha khai báo `static`, lớp con khai báo `new`',
 'Lớp con dùng `override` nhưng quên lớp cha phải khai báo `virtual`',
 0.50,
 'C# mặc định không cho override nếu phương thức ở lớp cha không đánh dấu virtual/abstract/override; từ khóa new chỉ ẩn phương thức (hiding).'),

(300310, 3003, 10, 'C# Lập trình hướng đối tượng (OOP)',
 'Sự khác nhau quan trọng giữa `interface` và `abstract class` trong C# là gì?',
 'Một lớp có thể triển khai nhiều `interface` nhưng chỉ được kế thừa duy nhất một `abstract class`',
 'abstract class không thể chứa phương thức có thân hàm',
 'interface dùng để đa kế thừa nhưng nhầm abstract class không thể có constructor',
 0.50,
 'C# hỗ trợ đơn kế thừa class nhưng cho phép đa triển khai interface để đạt tính đa hình linh hoạt.'),

(300311, 3003, 11, 'C# Lập trình hướng đối tượng (OOP)',
 'Mức truy cập `protected` trong C# cho phép những thành phần nào truy cập?',
 'Chỉ bên trong chính lớp đó và các lớp con kế thừa từ nó',
 'Mọi lớp trong cùng project',
 'Chỉ bên trong lớp đó (nhầm với private)',
 0.50,
 'protected bảo vệ dữ liệu khỏi truy cập bên ngoài nhưng vẫn cho phép lớp dẫn xuất sử dụng lại.'),

(300312, 3003, 12, 'C# Lập trình hướng đối tượng (OOP)',
 'Tính đóng gói (Encapsulation) trong C# thường được thực hiện tốt nhất bằng cơ chế nào?',
 'Ẩn trường dữ liệu bằng `private` và kiểm soát truy cập thông qua Properties (`get`/`set`)',
 'Khai báo tất cả biến là `public` để dễ truy cập từ mọi nơi',
 'Dùng `private` cho biến nhưng chưa kết hợp Properties hoặc phương thức kiểm tra hợp lệ',
 0.50,
 'Encapsulation giúp bảo vệ trạng thái hợp lệ của đối tượng và che giấu chi tiết cài đặt bên trong.'),

(300313, 3003, 13, 'Unity Lifecycle & MonoBehaviour',
 'Trong vòng đời MonoBehaviour của Unity, thứ tự gọi chính xác giữa `Awake()`, `OnEnable()` và `Start()` là gì?',
 'Awake() -> OnEnable() -> Start()',
 'Start() -> Awake() -> OnEnable()',
 'Awake() -> Start() -> OnEnable() (đảo thứ tự OnEnable và Start)',
 0.50,
 'Awake() chạy đầu tiên khi đối tượng khởi tạo (dùng gán tham chiếu nội bộ), tiếp đến OnEnable(), rồi Start() chạy trước frame Update đầu tiên.'),

(300314, 3003, 14, 'Unity Lifecycle & MonoBehaviour',
 'Khi nào nên viết logic trong `FixedUpdate()` thay vì `Update()` trong Unity?',
 'Khi xử lý vật lý (Rigidbody.AddForce, vận tốc vật lý) vì FixedUpdate chạy theo chu kỳ thời gian cố định',
 'Khi đọc input bấm phím GetKeyDown của người chơi',
 'Khi cần chạy ổn định hơn nhưng nhầm FixedUpdate chạy mỗi khung hình render',
 0.50,
 'Update() phụ thuộc tốc độ khung hình (FPS) nên phù hợp đọc Input/Camera; FixedUpdate() đồng bộ với bước mô phỏng vật lý cố định.'),

(300315, 3003, 15, 'Unity Lifecycle & MonoBehaviour',
 'Mục đích của việc nhân tốc độ di chuyển với `Time.deltaTime` trong hàm `Update()` là gì?',
 'Giúp tốc độ di chuyển độc lập với tốc độ khung hình (FPS) trên các máy tính khác nhau',
 'Làm nhân vật di chuyển nhanh gấp 60 lần',
 'Giảm giật lag nhưng chưa giải thích được tính độc lập với FPS',
 0.50,
 'Time.deltaTime là thời gian trôi qua giữa 2 frame liên tiếp, giúp vật thể đi đúng quãng đường theo đơn vị mét/giây dù chạy ở 30 hay 144 FPS.'),

(300316, 3003, 16, 'Unity Lifecycle & MonoBehaviour',
 'Thuộc tính `[SerializeField]` đặt trước một biến `private` trong script Unity có tác dụng gì?',
 'Hiển thị và cho phép chỉnh sửa biến đó trên cửa sổ Inspector mà vẫn giữ tính đóng gói `private`',
 'Biến biến đó thành `public` để mọi script khác gọi được',
 'Lưu biến vào ổ đĩa khi tắt game (nhầm với PlayerPrefs)',
 0.50,
 '[SerializeField] là best practice trong Unity giúp Designer chỉnh thông số ở Inspector mà không phá vỡ Encapsulation.'),

(300317, 3003, 17, 'Unity Physics, Prefab & Tối ưu',
 'Điều kiện tối thiểu để sự kiện va chạm `OnCollisionEnter` được kích hoạt giữa 2 GameObject trong Unity là gì?',
 'Cả hai đều có Collider (không tích IsTrigger) và ít nhất một đối tượng có Rigidbody',
 'Chỉ cần gắn Collider cho cả hai đối tượng là đủ',
 'Cần Collider và Rigidbody nhưng quên điều kiện IsTrigger phải tắt',
 0.50,
 'Nếu bật IsTrigger, Unity sẽ gọi OnTriggerEnter thay vì OnCollisionEnter và không có phản lực va chạm vật lý.'),

(300318, 3003, 18, 'Unity Physics, Prefab & Tối ưu',
 'Kỹ thuật Object Pooling trong lập trình game Unity giải quyết vấn đề hiệu năng nào?',
 'Tái sử dụng đối tượng (như đạn, hiệu ứng) thay vì liên tục Instantiate/Destroy gây rác bộ nhớ và giật khung hình',
 'Tăng độ phân giải texture tự động theo camera',
 'Giảm thời gian tạo đối tượng nhưng chưa nêu vai trò hạn chế Garbage Collection',
 0.50,
 'Instantiate và Destroy liên tục tạo áp lực lớn lên CPU và Garbage Collector; Object Pooling giữ sẵn các đối tượng ở trạng thái ẩn để tái dùng.'),

(300319, 3003, 19, 'Unity Physics, Prefab & Tối ưu',
 'Vì sao KHÔNG nên gọi `GetComponent<T>()` liên tục bên trong hàm `Update()`?',
 'GetComponent tốn chi phí tìm kiếm mỗi frame; nên cache tham chiếu một lần trong `Awake()` hoặc `Start()`',
 'Vì Unity cấm gọi GetComponent trong Update và sẽ báo lỗi biên dịch',
 'Gây tốn bộ nhớ RAM (nhầm bản chất chính là tốn CPU tìm kiếm mỗi frame)',
 0.50,
 'Caching component trong Awake/Start là nguyên tắc tối ưu cơ bản giúp vòng lặp Update nhẹ và ổn định FPS.'),

(300320, 3003, 20, 'Unity Physics, Prefab & Tối ưu',
 'Lợi ích lớn nhất của Prefab trong quy trình phát triển game bằng Unity là gì?',
 'Tạo mẫu đối tượng tái sử dụng nhiều lần; khi chỉnh sửa Prefab gốc, tất cả bản sao (instance) có thể cập nhật đồng bộ',
 'Tự động nén dung lượng file âm thanh trong dự án',
 'Dùng để copy-paste đối tượng nhưng chưa nêu cơ chế đồng bộ cập nhật từ Prefab gốc',
 0.50,
 'Prefab giúp chuẩn hóa các thành phần lặp lại (quái vật, vật phẩm, UI) và bảo trì hàng loạt cực kỳ nhanh chóng.'),

-- ------------------------------------------------------------
-- QUIZ 3004: AI401 - TRÍ TUỆ NHÂN TẠO (Quiz Trí tuệ nhân tạo) - 20 CÂU
-- ------------------------------------------------------------
(300401, 3004, 1, 'Tìm kiếm không có thông tin (BFS/DFS)',
 'Thuật toán tìm kiếm theo chiều rộng (BFS) sử dụng cấu trúc dữ liệu hàng đợi nào để lưu biên tìm kiếm (frontier)?',
 'Queue (FIFO - vào trước ra trước)',
 'Stack (LIFO - vào sau ra trước)',
 'Priority Queue (nhầm với UCS / A*)',
 0.50,
 'BFS mở rộng các nút theo từng lớp độ sâu tăng dần nên sử dụng Queue (FIFO), còn DFS sử dụng Stack (LIFO).'),

(300402, 3004, 2, 'Tìm kiếm không có thông tin (BFS/DFS)',
 'Khi mọi bước đi đều có chi phí bằng nhau (= 1), thuật toán nào đảm bảo tìm được đường đi ngắn nhất (tối ưu)?',
 'BFS (Breadth-First Search)',
 'DFS (Depth-First Search)',
 'Cả BFS và DFS đều luôn tìm được đường ngắn nhất',
 0.50,
 'BFS duyệt theo độ sâu tăng dần nên nút đích đầu tiên gặp được chắc chắn có số bước ít nhất; DFS có thể đi sâu vào nhánh dài hơn.'),

(300403, 3004, 3, 'Tìm kiếm không có thông tin (BFS/DFS)',
 'Ưu điểm nổi bật nhất của tìm kiếm sâu dần (IDS - Iterative Deepening Search) so với BFS là gì?',
 'Giữ được tính đầy đủ và tối ưu như BFS nhưng độ phức tạp bộ nhớ chỉ là O(b*d) thay vì O(b^d)',
 'Luôn có độ phức tạp thời gian nhỏ hơn DFS rất nhiều',
 'Tiết kiệm bộ nhớ hơn BFS nhưng nhầm IDS không đảm bảo tính tối ưu khi chi phí bước bằng nhau',
 0.50,
 'IDS lặp DFS với giới hạn độ sâu tăng dần 0, 1, 2..., vừa tránh bùng nổ bộ nhớ như BFS vừa không bị kẹt ở nhánh vô hạn như DFS.'),

(300404, 3004, 4, 'Tìm kiếm không có thông tin (BFS/DFS)',
 'Thuật toán Uniform Cost Search (UCS) chọn nút tiếp theo để mở rộng dựa trên tiêu chí nào?',
 'Nút có tổng chi phí đường đi thực tế g(n) từ trạng thái ban đầu là nhỏ nhất',
 'Nút có hàm ước lượng heuristic h(n) nhỏ nhất',
 'Nút ở độ sâu nhỏ nhất (nhầm với BFS)',
 0.50,
 'UCS mở rộng theo chi phí tích lũy g(n) nhỏ nhất bằng Priority Queue, tương đương thuật toán Dijkstra trên đồ thị trạng thái.'),

(300405, 3004, 5, 'Tìm kiếm Heuristic & A*',
 'Hàm đánh giá f(n) của thuật toán tìm kiếm A* được định nghĩa như thế nào?',
 'f(n) = g(n) + h(n), với g(n) là chi phí thực từ gốc đến n và h(n) là ước lượng từ n đến đích',
 'f(n) = h(n) (chỉ xét khoảng cách ước lượng tới đích)',
 'f(n) = g(n) + h(n) nhưng nhầm vai trò giữa g(n) và h(n)',
 0.50,
 'A* kết hợp chi phí đã đi g(n) và chi phí ước lượng còn lại h(n) để vừa định hướng nhanh tới đích vừa đảm bảo tối ưu.'),

(300406, 3004, 6, 'Tìm kiếm Heuristic & A*',
 'Một hàm heuristic h(n) được gọi là chấp nhận được (admissible) khi thỏa mãn điều kiện nào?',
 'h(n) <= h*(n) với mọi nút n (không bao giờ ước lượng vượt quá chi phí thực tế tối ưu đến đích)',
 'h(n) >= h*(n) với mọi nút n',
 'h(n) luôn dương và nhỏ hơn g(n)',
 0.50,
 'Tính admissible (ước lượng lạc quan) đảm bảo A* (Tree Search) không bao giờ bỏ lỡ lời giải tối ưu.'),

(300407, 3004, 7, 'Tìm kiếm Heuristic & A*',
 'Điểm yếu lớn nhất của thuật toán Greedy Best-First Search (chỉ dùng f(n) = h(n)) là gì?',
 'Không đảm bảo tìm ra lời giải tối ưu và có thể rơi vào vòng lặp nếu không kiểm tra trạng thái đã thăm',
 'Không sử dụng được hàm heuristic',
 'Chạy chậm hơn BFS trong mọi trường hợp',
 0.50,
 'Greedy Best-First Search chỉ nhìn vào h(n) gần đích trước mắt mà bỏ qua chi phí g(n) đã đi nên không đảm bảo tối ưu.'),

(300408, 3004, 8, 'Tìm kiếm Heuristic & A*',
 'Trong bài toán tìm đường trên lưới 2D chỉ cho đi 4 hướng (lên, xuống, trái, phải), khoảng cách nào là heuristic admissible tốt nhất?',
 'Khoảng cách Manhattan: |x1 - x2| + |y1 - y2|',
 'Khoảng cách Euclid nhân 2',
 'Khoảng cách Euclid (admissible nhưng kém chặt hơn Manhattan cho bài toán đi 4 hướng)',
 0.50,
 'Manhattan distance phản ánh chính xác số bước tối thiểu trên lưới 4 hướng khi không có vật cản, vừa admissible vừa có giá trị cao hơn Euclid nên cắt tỉa tốt hơn.'),

(300409, 3004, 9, 'Tìm kiếm đối kháng & Minimax',
 'Mục tiêu của thuật toán cắt tỉa Alpha-Beta (Alpha-Beta Pruning) trong cây trò chơi là gì?',
 'Loại bỏ các nhánh không ảnh hưởng đến quyết định cuối cùng, cho kết quả giống hệt Minimax nhưng nhanh hơn nhiều',
 'Tìm nước đi gần đúng chấp nhận sai số so với Minimax',
 'Giảm số nút duyệt nhưng nhầm kết quả nước đi có thể khác Minimax',
 0.50,
 'Alpha-Beta Pruning là kỹ thuật cắt tỉa chính xác: luôn trả về cùng nước đi tối ưu như Minimax nhưng giảm mạnh số trạng thái phải xét.'),

(300410, 3004, 10, 'Tìm kiếm đối kháng & Minimax',
 'Trong cắt tỉa Alpha-Beta, giá trị `alpha` và `beta` đại diện cho điều gì?',
 'alpha là giá trị tốt nhất (lớn nhất) MAX đã đảm bảo được; beta là giá trị tốt nhất (nhỏ nhất) MIN đã đảm bảo được',
 'alpha là độ sâu tối đa của cây; beta là hệ số phân nhánh',
 'Biết là cận trên/dưới nhưng đảo ngược vai trò giữa alpha và beta',
 0.50,
 'Khi beta <= alpha, nhánh hiện tại chắc chắn không được đối thủ chọn nên có thể cắt tỉa ngay.'),

(300411, 3004, 11, 'Tìm kiếm đối kháng & Minimax',
 'Vì sao trong các trò chơi phức tạp như Cờ vua, người ta không thể chạy Minimax đến tận nút lá (kết thúc ván)?',
 'Vì không gian trạng thái quá lớn (bùng nổ tổ hợp), phải giới hạn độ sâu và dùng hàm lượng giá (Evaluation Function)',
 'Vì Minimax chỉ áp dụng được cho trò chơi có tối đa 3 nước đi',
 'Do tốn thời gian nhưng không nêu giải pháp dùng hàm lượng giá ở độ sâu giới hạn',
 0.50,
 'Minimax giới hạn độ sâu kết hợp hàm heuristic đánh giá thế cờ (Cutoff Test + Eval) giúp AI phản hồi trong thời gian thực.'),

(300412, 3004, 12, 'Tìm kiếm đối kháng & Minimax',
 'Hiệu quả cắt tỉa của Alpha-Beta đạt mức tốt nhất khi thứ tự duyệt các nước đi như thế nào?',
 'Các nước đi tốt nhất được xét trước tiên',
 'Duyệt các nước đi theo thứ tự ngẫu nhiên hoàn toàn',
 'Các nước đi tệ nhất được xét trước tiên',
 0.50,
 'Với thứ tự nút lý tưởng, độ phức tạp thời gian của Alpha-Beta giảm từ O(b^m) xuống còn O(b^(m/2)), tức có thể nhìn sâu gấp đôi trong cùng thời gian.'),

(300413, 3004, 13, 'Học máy cơ bản (ML Fundamentals)',
 'Sự khác biệt cốt lõi giữa Học có giám sát (Supervised Learning) và Học không giám sát (Unsupervised Learning) là gì?',
 'Supervised Learning huấn luyện trên dữ liệu đã gắn nhãn đầu ra; Unsupervised Learning tìm cấu trúc/cụm trên dữ liệu chưa có nhãn',
 'Supervised Learning chỉ dùng cho ảnh còn Unsupervised chỉ dùng cho văn bản',
 'Supervised Learning cần dữ liệu có nhãn nhưng nhầm thuật toán K-Means thuộc Supervised',
 0.50,
 'Phân loại (Classification) và Hồi quy (Regression) thuộc Học có giám sát; Gom cụm (K-Means) và Giảm chiều (PCA) thuộc Học không giám sát.'),

(300414, 3004, 14, 'Học máy cơ bản (ML Fundamentals)',
 'Thuật toán nào sau đây là thuật toán Hồi quy (Regression) dự đoán giá trị liên tục?',
 'Linear Regression',
 'K-Means Clustering',
 'Logistic Regression (dù có tên Regression nhưng dùng cho bài toán phân loại nhị phân)',
 0.50,
 'Linear Regression dự đoán đầu ra liên tục (như giá nhà, điểm số), còn Logistic Regression dự đoán xác suất thuộc lớp (Classification).'),

(300415, 3004, 15, 'Học máy cơ bản (ML Fundamentals)',
 'Trong thuật toán K-Nearest Neighbors (KNN), tham số `K` biểu thị điều gì?',
 'Số lượng điểm dữ liệu lân cận gần nhất được dùng để bỏ phiếu phân loại hoặc tính trung bình dự đoán',
 'Số lượng lớp đầu ra của tập dữ liệu',
 'Số lần lặp tối đa trong quá trình huấn luyện mô hình',
 0.50,
 'KNN là thuật toán lazy learning; K quá nhỏ dễ bị nhiễu (overfitting), K quá lớn làm mờ ranh giới giữa các lớp (underfitting).'),

(300416, 3004, 16, 'Học máy cơ bản (ML Fundamentals)',
 'Trong thuật toán Gradient Descent, tốc độ học (Learning Rate) quá lớn có thể gây ra hiện tượng gì?',
 'Bước nhảy vượt qua điểm cực tiểu, khiến hàm mất mát dao động mạnh hoặc phân kỳ (không hội tụ)',
 'Mô hình hội tụ chính xác hơn và nhanh gấp 10 lần',
 'Chỉ làm mô hình chạy chậm lại (nhầm với tác động của Learning Rate quá nhỏ)',
 0.50,
 'Learning Rate quá nhỏ gây hội tụ chậm; quá lớn gây overshoot/phân kỳ. Cần chọn giá trị phù hợp hoặc dùng lịch giảm Learning Rate.'),

(300417, 3004, 17, 'Đánh giá mô hình & Overfitting',
 'Hiện tượng Overfitting (Quá khớp) trong Machine Learning có biểu hiện đặc trưng nào?',
 'Mô hình đạt độ chính xác rất cao trên tập huấn luyện (Train) nhưng kém hẳn trên tập kiểm thử (Test/Validation)',
 'Mô hình có độ chính xác thấp trên cả tập Train và tập Test',
 'Mô hình dự đoán sai trên tập Test nhưng chưa đối chiếu với hiệu năng cao trên tập Train',
 0.50,
 'Overfitting xảy ra khi mô hình học thuộc cả nhiễu của tập huấn luyện, làm mất khả năng tổng quát hóa trên dữ liệu mới.'),

(300418, 3004, 18, 'Đánh giá mô hình & Overfitting',
 'Biện pháp nào sau đây KHÔNG giúp giảm Overfitting?',
 'Tăng độ phức tạp mô hình và giảm kích thước tập dữ liệu huấn luyện',
 'Sử dụng Regularization (L1/L2), Dropout hoặc thu thập thêm dữ liệu',
 'Sử dụng Cross-Validation (chủ yếu dùng để đánh giá đáng tin cậy hơn là trực tiếp triệt tiêu overfitting)',
 0.50,
 'Để giảm Overfitting cần đơn giản hóa mô hình, thêm Regularization, tăng dữ liệu huấn luyện hoặc dùng Early Stopping.'),

(300419, 3004, 19, 'Đánh giá mô hình & Overfitting',
 'Với bài toán phân loại dữ liệu mất cân bằng nặng (ví dụ 99% bình thường, 1% gian lận), vì sao không nên chỉ nhìn vào Accuracy?',
 'Mô hình đoán tất cả là "bình thường" vẫn đạt 99% Accuracy nhưng hoàn toàn vô dụng trong việc phát hiện gian lận; nên xem Precision, Recall và F1-Score',
 'Vì công thức Accuracy không tính được khi có 2 lớp',
 'Accuracy dễ gây hiểu nhầm nhưng chưa đề xuất đúng bộ chỉ số Precision/Recall/F1-Score',
 0.50,
 'Trong bài toán mất cân bằng lớp, Precision, Recall, F1-Score và ROC-AUC phản ánh đúng khả năng phát hiện lớp thiểu số quan trọng.'),

(300420, 3004, 20, 'Đánh giá mô hình & Overfitting',
 'Vai trò của tập Validation (tách riêng khỏi Train và Test) trong quy trình huấn luyện AI là gì?',
 'Dùng để tinh chỉnh siêu tham số (hyperparameters) và chọn mô hình tốt nhất mà không làm rò rỉ dữ liệu tập Test',
 'Dùng để huấn luyện trực tiếp trọng số mạng nơ-ron',
 'Dùng để kiểm tra cuối cùng thay thế hoàn toàn tập Test',
 0.50,
 'Tập Test phải được giữ kín hoàn toàn đến bước đánh giá cuối cùng nhằm phản ánh trung thực hiệu năng mô hình ngoài thực tế.')

ON DUPLICATE KEY UPDATE
    topic_tag = VALUES(topic_tag),
    question_text = VALUES(question_text),
    correct_answer = VALUES(correct_answer),
    wrong_answer_sample = VALUES(wrong_answer_sample),
    partial_answer_sample = VALUES(partial_answer_sample),
    max_mark = VALUES(max_mark),
    short_explanation = VALUES(short_explanation);


-- ============================================================
-- 4. SINH DỮ LIỆU LƯỢT TRẢ LỜI (24 LƯỢT THI x 20 CÂU = 480 DÒNG)
-- ĐẢM BẢO SUM(earned_mark) KHỚP 100.00% VỚI mdl_grade_grades.finalgrade
-- ============================================================

DELETE FROM mdl_question_attempt_sim;

INSERT INTO mdl_question_attempt_sim
(
    id,
    userid,
    quiz_id,
    question_id,
    question_number,
    student_answer,
    attempt_status,
    earned_mark,
    max_mark,
    timemodified
)
WITH ranked_questions AS (
    SELECT
        gg.userid,
        gi.iteminstance AS quiz_id,
        gg.finalgrade,
        gg.timemodified,
        q.id AS question_id,
        q.question_number,
        q.correct_answer,
        q.wrong_answer_sample,
        q.partial_answer_sample,
        q.max_mark,

        -- Số câu đúng trọn điểm (0.50đ/câu) và phần điểm lẻ (0.00 / 0.10 / 0.20 / 0.30 / 0.40)
        FLOOR(gg.finalgrade / 0.50) AS full_correct_cnt,
        ROUND(gg.finalgrade - FLOOR(gg.finalgrade / 0.50) * 0.50, 2) AS rem_mark,

        -- Thứ tự phân bổ câu hỏi xác định riêng cho từng (sinh viên, bài quiz)
        ROW_NUMBER() OVER (
            PARTITION BY gg.userid, gi.iteminstance
            ORDER BY MOD(q.question_number * 7 + gg.userid * 3 + gi.iteminstance, 20), q.question_number
        ) AS q_rank
    FROM mdl_grade_grades gg
    INNER JOIN mdl_grade_items gi
        ON gi.id = gg.itemid
       AND gi.itemmodule = 'quiz'
    INNER JOIN mdl_question_sim q
        ON q.quiz_id = gi.iteminstance
),
classified_attempts AS (
    SELECT
        rq.*,
        CASE WHEN rq.rem_mark > 0 THEN 1 ELSE 0 END AS has_partial,
        (20 - rq.full_correct_cnt - CASE WHEN rq.rem_mark > 0 THEN 1 ELSE 0 END) AS zero_cnt,
        FLOOR((20 - rq.full_correct_cnt - CASE WHEN rq.rem_mark > 0 THEN 1 ELSE 0 END) / 3) AS skipped_cnt
    FROM ranked_questions rq
)
SELECT
    -- Natural ID duy nhất, ổn định qua mọi lần chạy lại
    (ca.userid * 1000) + ((ca.quiz_id - 3000) * 100) + ca.question_number AS id,
    ca.userid,
    ca.quiz_id,
    ca.question_id,
    ca.question_number,

    CASE
        WHEN ca.q_rank <= ca.full_correct_cnt THEN ca.correct_answer
        WHEN ca.has_partial = 1 AND ca.q_rank = ca.full_correct_cnt + 1 THEN ca.partial_answer_sample
        WHEN ca.q_rank <= ca.full_correct_cnt + ca.has_partial + (ca.zero_cnt - ca.skipped_cnt) THEN ca.wrong_answer_sample
        ELSE NULL
    END AS student_answer,

    CASE
        WHEN ca.q_rank <= ca.full_correct_cnt THEN 'Correct'
        WHEN ca.has_partial = 1 AND ca.q_rank = ca.full_correct_cnt + 1 THEN 'Partial'
        WHEN ca.q_rank <= ca.full_correct_cnt + ca.has_partial + (ca.zero_cnt - ca.skipped_cnt) THEN 'Wrong'
        ELSE 'Skipped'
    END AS attempt_status,

    CASE
        WHEN ca.q_rank <= ca.full_correct_cnt THEN ca.max_mark
        WHEN ca.has_partial = 1 AND ca.q_rank = ca.full_correct_cnt + 1 THEN ca.rem_mark
        ELSE 0.00
    END AS earned_mark,

    ca.max_mark,
    ca.timemodified
FROM classified_attempts ca;

SET SQL_SAFE_UPDATES = 1;


-- ============================================================
-- 5. KIỂM TRA NHANH TẠI NGUỒN MOODLE SOURCE
-- ============================================================

SELECT
    'mdl_question_sim' AS Table_Name,
    COUNT(*) AS Total_Rows
FROM mdl_question_sim
UNION ALL
SELECT
    'mdl_question_attempt_sim',
    COUNT(*)
FROM mdl_question_attempt_sim;

SELECT
    attempt_status,
    COUNT(*) AS Total_Rows
FROM mdl_question_attempt_sim
GROUP BY attempt_status
ORDER BY attempt_status;
