import { Router } from "express";
import pool from "../../config/database.js";
import { requireStrictStudentAuth } from "../../shared/middleware/authMiddleware.js";

const router = Router();
const pageSize = 20;
const categories = new Set(["hoc-phan", "do-an", "tai-lieu", "thuc-tap"]);
const boardAccess = `
  ((b.Is_Demo = 1 AND ?) OR (b.Is_Demo = 0 AND EXISTS (
    SELECT 1 FROM forum_board_member m WHERE m.Board_ID = b.Board_ID AND m.User_Key = ?
  )))`;
const topicSelect = `
  t.Topic_ID AS id, t.Board_ID AS boardId, b.Name AS boardName, b.Is_Demo AS isDemo,
  t.Author_Key AS authorKey, u.Full_Name AS author, t.Title AS title, t.Category AS category,
  t.Reply_Count AS replyCount, t.Accepted_Reply_ID AS acceptedReplyId,
  DATE_FORMAT(t.Last_Activity_At, '%Y-%m-%d %H:%i:%s') AS activityAt,
  DATE_FORMAT(t.Created_At, '%Y-%m-%d %H:%i:%s') AS createdAt`;
const replySelect = `
  r.Reply_ID AS id, r.Body AS body, u.Full_Name AS author,
  DATE_FORMAT(r.Created_At, '%Y-%m-%d %H:%i:%s') AS createdAt`;

function accessArgs(userKey) {
  return [process.env.FORUM_DEMO_MODE === "true" ? 1 : 0, userKey];
}

function positiveId(input) {
  const value = Number(input);
  return /^\d+$/.test(String(input)) && Number.isSafeInteger(value) && value > 0 && value <= 4294967295 ? value : null;
}

function text(input, max) {
  const value = typeof input === "string" ? input.trim() : "";
  return value && value.length <= max ? value : null;
}

function requestKey(input) {
  return typeof input === "string" && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(input) ? input : null;
}

function accessibleTopic(db, topicId, userKey, lock = false) {
  return db.execute(`
    SELECT ${topicSelect}, t.Body AS body
    FROM forum_topic t JOIN forum_board b ON b.Board_ID = t.Board_ID
    LEFT JOIN Dim_User u ON u.User_Key = t.Author_Key
    WHERE t.Topic_ID = ? AND ${boardAccess}${lock ? " FOR UPDATE" : ""}
  `, [topicId, ...accessArgs(userKey)]).then(([[topic]]) => topic);
}

async function transaction(action) {
  const db = await pool.getConnection();
  try {
    await db.beginTransaction();
    const result = await action(db);
    await db.commit();
    return result;
  } catch (error) {
    await db.rollback();
    throw error;
  } finally {
    db.release();
  }
}

async function replyPage(topic, after = 0) {
  const [rows] = await pool.execute(`
    SELECT ${replySelect}
    FROM forum_reply r LEFT JOIN Dim_User u ON u.User_Key = r.Author_Key
    WHERE r.Topic_ID = ? AND r.Reply_ID > ? AND r.Reply_ID <> ?
    ORDER BY r.Reply_ID LIMIT 21
  `, [topic.id, after, topic.acceptedReplyId || 0]);
  const items = rows.slice(0, pageSize);
  return { items, next: rows.length > pageSize ? items.at(-1).id : null };
}

const notFound = (res) => res.status(404).json({ message: "Không tìm thấy nội dung diễn đàn." });
const invalid = (res, message) => res.status(400).json({ message });

router.use(requireStrictStudentAuth);

router.get("/boards", async (req, res) => {
  const [boards] = await pool.execute(`
    SELECT b.Board_ID AS id, b.Slug AS slug, b.Name AS name, b.Scope AS scope, b.Is_Demo AS isDemo
    FROM forum_board b WHERE ${boardAccess}
    ORDER BY b.Is_Demo, b.Scope, b.Board_ID
  `, accessArgs(req.student.userKey));
  res.json(boards);
});

router.get("/topics", async (req, res) => {
  const userKey = req.student.userKey;
  const boardId = positiveId(req.query.board);
  if (!boardId) return invalid(res, "Khu vực diễn đàn không hợp lệ.");

  const [[board]] = await pool.execute(`
    SELECT b.Board_ID FROM forum_board b WHERE b.Board_ID = ? AND ${boardAccess}
  `, [boardId, ...accessArgs(userKey)]);
  if (!board) return notFound(res);

  const filters = ["t.Board_ID = ?", boardAccess];
  const args = [boardId, ...accessArgs(userKey)];
  const query = text(req.query.q, 120);
  if (query) {
    const match = `%${query.replace(/[!%_]/g, "!$&")}%`;
    filters.push("(t.Title LIKE ? ESCAPE '!' OR t.Body LIKE ? ESCAPE '!')");
    args.push(match, match);
  }
  if (categories.has(req.query.category)) {
    filters.push("t.Category = ?");
    args.push(req.query.category);
  }
  if (req.query.status === "unanswered") filters.push("t.Reply_Count = 0");
  if (req.query.status === "solved") filters.push("t.Accepted_Reply_ID IS NOT NULL");
  if (req.query.before !== undefined || req.query.beforeId !== undefined) {
    const before = typeof req.query.before === "string" && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(req.query.before)
      ? req.query.before : null;
    const id = positiveId(req.query.beforeId);
    if (!before || !id) return invalid(res, "Vị trí tải tiếp không hợp lệ.");
    filters.push("(t.Last_Activity_At < ? OR (t.Last_Activity_At = ? AND t.Topic_ID < ?))");
    args.push(before, before, id);
  }

  const [rows] = await pool.execute(`
    SELECT ${topicSelect}, LEFT(t.Body, 155) AS excerpt
    FROM forum_topic t JOIN forum_board b ON b.Board_ID = t.Board_ID
    LEFT JOIN Dim_User u ON u.User_Key = t.Author_Key
    WHERE ${filters.join(" AND ")}
    ORDER BY t.Last_Activity_At DESC, t.Topic_ID DESC LIMIT 21
  `, args);
  const items = rows.slice(0, pageSize);
  const last = items.at(-1);
  res.json({ items, next: rows.length > pageSize ? { before: last.activityAt, beforeId: last.id } : null });
});

router.post("/topics", async (req, res) => {
  const userKey = req.student.userKey;
  const { boardId: boardValue, title: titleValue, body: bodyValue, category, requestId } = req.body || {};
  const boardId = positiveId(boardValue);
  const title = text(titleValue, 160);
  const body = text(bodyValue, 8000);
  const key = requestKey(requestId);
  if (!boardId || !title || !body || !key || !categories.has(category)) {
    return invalid(res, "Hãy nhập tiêu đề, nội dung và chọn chủ đề hợp lệ.");
  }

  try {
    const [result] = await pool.execute(`
      INSERT INTO forum_topic (Board_ID, Author_Key, Title, Body, Category, Request_Key)
      SELECT b.Board_ID, ?, ?, ?, ?, ? FROM forum_board b
      WHERE b.Board_ID = ? AND ${boardAccess}
    `, [userKey, title, body, category, key, boardId, ...accessArgs(userKey)]);
    if (!result.affectedRows) return notFound(res);
    return res.status(201).json({ id: result.insertId });
  } catch (error) {
    if (error.code !== "ER_DUP_ENTRY") throw error;
    const [[existing]] = await pool.execute(`
      SELECT t.Topic_ID AS id FROM forum_topic t JOIN forum_board b ON b.Board_ID = t.Board_ID
      WHERE t.Request_Key = ? AND t.Author_Key = ? AND t.Board_ID = ? AND ${boardAccess}
    `, [key, userKey, boardId, ...accessArgs(userKey)]);
    if (!existing) return res.status(409).json({ message: "Lượt gửi này đã được sử dụng." });
    return res.json(existing);
  }
});

router.get("/topics/:id", async (req, res) => {
  const topic = await accessibleTopic(pool, positiveId(req.params.id), req.student.userKey);
  if (!topic) return notFound(res);
  const [[[accepted]], replies] = await Promise.all([
    topic.acceptedReplyId
      ? pool.execute(`SELECT ${replySelect} FROM forum_reply r LEFT JOIN Dim_User u ON u.User_Key = r.Author_Key
                       WHERE r.Topic_ID = ? AND r.Reply_ID = ?`, [topic.id, topic.acceptedReplyId])
      : Promise.resolve([[]]),
    replyPage(topic),
  ]);
  res.json({ topic, accepted: accepted || null, replies, canAccept: topic.authorKey === req.student.userKey });
});

router.get("/topics/:id/replies", async (req, res) => {
  const topic = await accessibleTopic(pool, positiveId(req.params.id), req.student.userKey);
  if (!topic) return notFound(res);
  res.json(await replyPage(topic, positiveId(req.query.after) || 0));
});

router.post("/topics/:id/replies", async (req, res) => {
  const userKey = req.student.userKey;
  const topicId = positiveId(req.params.id);
  const body = text(req.body?.body, 8000);
  const key = requestKey(req.body?.requestId);
  if (!body || !key) return invalid(res, "Hãy nhập nội dung trả lời hợp lệ.");

  const result = await transaction(async (db) => {
    const topic = await accessibleTopic(db, topicId, userKey, true);
    if (!topic) return null;
    try {
      await db.execute("INSERT INTO forum_reply (Topic_ID, Author_Key, Body, Request_Key) VALUES (?, ?, ?, ?)", [topicId, userKey, body, key]);
      await db.execute("UPDATE forum_topic SET Reply_Count = Reply_Count + 1, Last_Activity_At = NOW() WHERE Topic_ID = ?", [topicId]);
    } catch (error) {
      if (error.code !== "ER_DUP_ENTRY") throw error;
    }
    const [[reply]] = await db.execute(`
      SELECT ${replySelect} FROM forum_reply r LEFT JOIN Dim_User u ON u.User_Key = r.Author_Key
      WHERE r.Request_Key = ? AND r.Topic_ID = ? AND r.Author_Key = ?
    `, [key, topicId, userKey]);
    return { reply };
  });
  if (!result) return notFound(res);
  if (!result.reply) return res.status(409).json({ message: "Lượt gửi này đã được sử dụng." });
  return res.json(result.reply);
});

router.put("/topics/:id/accepted-reply", async (req, res) => {
  const userKey = req.student.userKey;
  const topicId = positiveId(req.params.id);
  const replyId = positiveId(req.body?.replyId);
  if (!replyId) return invalid(res, "Câu trả lời không hợp lệ.");

  const outcome = await transaction(async (db) => {
    const topic = await accessibleTopic(db, topicId, userKey, true);
    if (!topic) return 404;
    if (topic.authorKey !== userKey) return 403;
    const [[reply]] = await db.execute("SELECT Reply_ID FROM forum_reply WHERE Topic_ID = ? AND Reply_ID = ?", [topicId, replyId]);
    if (!reply) return 404;
    await db.execute("UPDATE forum_topic SET Accepted_Reply_ID = ? WHERE Topic_ID = ?", [replyId, topicId]);
    return 200;
  });
  if (outcome === 404) return notFound(res);
  if (outcome === 403) return res.status(403).json({ message: "Chỉ người đặt câu hỏi mới có thể chấp nhận câu trả lời." });
  return res.json({ acceptedReplyId: replyId });
});

router.use((error, _req, res, _next) => {
  console.error("Lỗi diễn đàn sinh viên:", error.code || error.name);
  res.status(500).json({ message: "Diễn đàn đang gặp lỗi. Vui lòng thử lại." });
});

export default router;
