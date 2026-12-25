import { Router } from "express";
import pool from "../../config/database.js";
import { requireStrictStudentAuth } from "../../shared/middleware/authMiddleware.js";

const router = Router();
const pageSize = 20;
const categoryByScope = {
  major: ["hoc-phan", "do-an", "tai-lieu", "thuc-tap", "giai-dap"],
  faculty: ["hoc-phan", "do-an", "tai-lieu", "thuc-tap", "giai-dap", "hoat-dong"],
  school: ["hoc-phan", "tai-lieu", "giai-dap", "hoc-bong", "hoat-dong", "thao-luan"],
};
const categories = new Set(Object.values(categoryByScope).flat());
const boardAccess = `
  ((b.Is_Demo = 1 AND ?) OR (b.Is_Demo = 0 AND (
    b.Scope = 'school' OR EXISTS (
      SELECT 1 FROM forum_board_member m
      LEFT JOIN forum_major_faculty mf ON mf.Major_Board_ID = m.Board_ID
      WHERE m.User_Key = ? AND (m.Board_ID = b.Board_ID
        OR (b.Scope = 'faculty' AND mf.Faculty_Board_ID = b.Board_ID))
    )
  )))`;
const topicSelect = `
  t.Topic_ID AS id, t.Board_ID AS boardId, b.Name AS boardName, b.Is_Demo AS isDemo,
  COALESCE(u.Full_Name, (SELECT Display_Name FROM forum_sample_author WHERE Request_Key = t.Request_Key)) AS author, t.Title AS title, t.Category AS category,
  t.Reply_Count AS replyCount,
  (t.Author_Key = ?) AS isOwner,
  DATE_FORMAT(t.Last_Activity_At, '%Y-%m-%d %H:%i:%s') AS activityAt,
  DATE_FORMAT(t.Created_At, '%Y-%m-%d %H:%i:%s') AS createdAt`;
const replySelect = `
  r.Reply_ID AS id, r.Body AS body, COALESCE(u.Full_Name, (SELECT Display_Name FROM forum_sample_author WHERE Request_Key = r.Request_Key)) AS author,
  DATE_FORMAT(r.Created_At, '%Y-%m-%d %H:%i:%s') AS createdAt,
  (r.Author_Key = ?) AS isOwner,
  ((SELECT COUNT(*) FROM forum_reply_heart h WHERE h.Reply_ID = r.Reply_ID)
    + COALESCE((SELECT Heart_Count FROM forum_sample_reply_heart WHERE Reply_ID = r.Reply_ID), 0)) AS heartCount,
  EXISTS (SELECT 1 FROM forum_reply_heart h WHERE h.Reply_ID = r.Reply_ID AND h.User_Key = ?) AS liked`;

function formatTopic(row) {
  if (!row) return null;
  return { ...row, isOwner: Boolean(row.isOwner), isDemo: Boolean(row.isDemo) };
}

function formatReply(row) {
  if (!row) return null;
  return {
    ...row,
    isOwner: Boolean(row.isOwner),
    liked: Boolean(row.liked),
    heartCount: Number(row.heartCount || 0),
  };
}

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
  `, [userKey, topicId, ...accessArgs(userKey)]).then(([[topic]]) => formatTopic(topic));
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

async function replyPage(topicId, userKey, after = 0) {
  const [rows] = await pool.execute(`
    SELECT ${replySelect}
    FROM forum_reply r LEFT JOIN Dim_User u ON u.User_Key = r.Author_Key
    WHERE r.Topic_ID = ? AND r.Reply_ID > ?
    ORDER BY r.Reply_ID LIMIT 21
  `, [userKey, userKey, topicId, after]);
  const items = rows.slice(0, pageSize).map(formatReply);
  return { items, next: rows.length > pageSize ? items.at(-1).id : null };
}

const notFound = (res) => res.status(404).json({ message: "Không tìm thấy nội dung diễn đàn." });
const invalid = (res, message) => res.status(400).json({ message });

router.use(requireStrictStudentAuth);

router.get("/boards", async (req, res) => {
  const [boards] = await pool.execute(`
    SELECT b.Board_ID AS id, b.Slug AS slug, b.Name AS name, b.Scope AS scope, b.Is_Demo AS isDemo
    FROM forum_board b WHERE ${boardAccess}
    ORDER BY b.Is_Demo, FIELD(b.Scope, 'major', 'faculty', 'school'), b.Board_ID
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
  if (req.query.before !== undefined || req.query.beforeId !== undefined) {
    const before = typeof req.query.before === "string" && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(req.query.before)
      ? req.query.before : null;
    const id = positiveId(req.query.beforeId);
    if (!before || !id) return invalid(res, "Vị trí tải tiếp không hợp lệ.");
    filters.push("(t.Last_Activity_At < ? OR (t.Last_Activity_At = ? AND t.Topic_ID < ?))");
    args.push(before, before, id);
  }

  const [rows] = await pool.execute(`
    SELECT ${topicSelect}
    FROM forum_topic t JOIN forum_board b ON b.Board_ID = t.Board_ID
    LEFT JOIN Dim_User u ON u.User_Key = t.Author_Key
    WHERE ${filters.join(" AND ")}
    ORDER BY t.Last_Activity_At DESC, t.Topic_ID DESC LIMIT 21
  `, [userKey, ...args]);
  const items = rows.slice(0, pageSize).map(formatTopic);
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

  const [[board]] = await pool.execute(`
    SELECT b.Scope AS scope FROM forum_board b WHERE b.Board_ID = ? AND ${boardAccess}
  `, [boardId, ...accessArgs(userKey)]);
  if (!board) return notFound(res);
  if (!categoryByScope[board.scope]?.includes(category)) {
    return invalid(res, "Chuyên mục không thuộc khu vực diễn đàn này.");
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
  const userKey = req.student.userKey;
  const topic = await accessibleTopic(pool, positiveId(req.params.id), userKey);
  if (!topic) return notFound(res);
  res.json({ topic, replies: await replyPage(topic.id, userKey) });
});

router.get("/topics/:id/replies", async (req, res) => {
  const userKey = req.student.userKey;
  const topic = await accessibleTopic(pool, positiveId(req.params.id), userKey);
  if (!topic) return notFound(res);
  res.json(await replyPage(topic.id, userKey, positiveId(req.query.after) || 0));
});

router.post("/topics/:id/replies", async (req, res) => {
  const userKey = req.student.userKey;
  const topicId = positiveId(req.params.id);
  const body = text(req.body?.body, 8000);
  const key = requestKey(req.body?.requestId);
  if (!body || !key) return invalid(res, "Hãy nhập nội dung bình luận hợp lệ.");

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
    `, [userKey, userKey, key, topicId, userKey]);
    return { reply: formatReply(reply) };
  });
  if (!result) return notFound(res);
  if (!result.reply) return res.status(409).json({ message: "Lượt gửi này đã được sử dụng." });
  return res.json(result.reply);
});

router.put("/topics/:id/replies/:replyId/heart", async (req, res) => {
  const userKey = req.student.userKey;
  const topicId = positiveId(req.params.id);
  const replyId = positiveId(req.params.replyId);
  const liked = req.body?.liked;
  if (!topicId || !replyId || typeof liked !== "boolean") return invalid(res, "Lượt thả tim không hợp lệ.");

  const result = await transaction(async (db) => {
    const [[reply]] = await db.execute(`
      SELECT r.Reply_ID FROM forum_reply r
      JOIN forum_topic t ON t.Topic_ID = r.Topic_ID
      JOIN forum_board b ON b.Board_ID = t.Board_ID
      WHERE r.Topic_ID = ? AND r.Reply_ID = ? AND ${boardAccess}
      FOR UPDATE OF r
    `, [topicId, replyId, ...accessArgs(userKey)]);
    if (!reply) return null;

    if (liked) {
      await db.execute(`
        INSERT INTO forum_reply_heart (Reply_ID, User_Key) VALUES (?, ?)
        ON DUPLICATE KEY UPDATE User_Key = forum_reply_heart.User_Key
      `, [replyId, userKey]);
    } else {
      await db.execute("DELETE FROM forum_reply_heart WHERE Reply_ID = ? AND User_Key = ?", [replyId, userKey]);
    }
    const [[count]] = await db.execute(`
      SELECT (SELECT COUNT(*) FROM forum_reply_heart WHERE Reply_ID = ?)
        + COALESCE((SELECT Heart_Count FROM forum_sample_reply_heart WHERE Reply_ID = ?), 0) AS heartCount
    `, [replyId, replyId]);
    return { liked, heartCount: Number(count.heartCount) };
  });
  if (!result) return notFound(res);
  return res.json(result);
});

router.delete("/topics/:topicId", async (req, res) => {
  const userKey = req.student.userKey;
  const topicId = positiveId(req.params.topicId);
  if (!topicId) return invalid(res, "Mã chủ đề không hợp lệ.");

  const result = await transaction(async (db) => {
    const [[topic]] = await db.execute(`
      SELECT t.Topic_ID, t.Author_Key
      FROM forum_topic t
      JOIN forum_board b ON b.Board_ID = t.Board_ID
      WHERE t.Topic_ID = ? AND ${boardAccess}
      FOR UPDATE OF t
    `, [topicId, ...accessArgs(userKey)]);

    if (!topic) return { status: 404 };
    if (topic.Author_Key === null || Number(topic.Author_Key) !== Number(userKey)) {
      return { status: 403 };
    }

    await db.execute(`
      DELETE h FROM forum_reply_heart h
      INNER JOIN forum_reply r ON r.Reply_ID = h.Reply_ID
      WHERE r.Topic_ID = ?
    `, [topicId]);
    await db.execute("UPDATE forum_topic SET Accepted_Reply_ID = NULL WHERE Topic_ID = ?", [topicId]);
    await db.execute("DELETE FROM forum_reply WHERE Topic_ID = ?", [topicId]);
    await db.execute("DELETE FROM forum_topic WHERE Topic_ID = ?", [topicId]);

    return { status: 200, deletedTopicId: topicId };
  });

  if (result.status === 404) return notFound(res);
  if (result.status === 403) {
    return res.status(403).json({ message: "Bạn không có quyền gỡ bài đăng của người khác." });
  }
  return res.json({ success: true, deletedTopicId: result.deletedTopicId });
});

router.delete("/replies/:replyId", async (req, res) => {
  const userKey = req.student.userKey;
  const replyId = positiveId(req.params.replyId);
  if (!replyId) return invalid(res, "Mã bình luận không hợp lệ.");

  const result = await transaction(async (db) => {
    const [[reply]] = await db.execute(`
      SELECT r.Reply_ID, r.Topic_ID, r.Author_Key, t.Accepted_Reply_ID
      FROM forum_reply r
      JOIN forum_topic t ON t.Topic_ID = r.Topic_ID
      JOIN forum_board b ON b.Board_ID = t.Board_ID
      WHERE r.Reply_ID = ? AND ${boardAccess}
      FOR UPDATE OF r
    `, [replyId, ...accessArgs(userKey)]);

    if (!reply) return { status: 404 };
    if (reply.Author_Key === null || Number(reply.Author_Key) !== Number(userKey)) {
      return { status: 403 };
    }

    await db.execute("DELETE FROM forum_reply_heart WHERE Reply_ID = ?", [replyId]);
    if (Number(reply.Accepted_Reply_ID) === replyId) {
      await db.execute("UPDATE forum_topic SET Accepted_Reply_ID = NULL WHERE Topic_ID = ?", [reply.Topic_ID]);
    }
    await db.execute("DELETE FROM forum_reply WHERE Reply_ID = ?", [replyId]);
    await db.execute(`
      UPDATE forum_topic t
      SET
        t.Reply_Count = (SELECT COUNT(*) FROM forum_reply r2 WHERE r2.Topic_ID = t.Topic_ID),
        t.Last_Activity_At = COALESCE(
          (SELECT MAX(r2.Created_At) FROM forum_reply r2 WHERE r2.Topic_ID = t.Topic_ID),
          t.Created_At
        )
      WHERE t.Topic_ID = ?
    `, [reply.Topic_ID]);

    const [[updated]] = await db.execute(
      "SELECT Reply_Count AS replyCount FROM forum_topic WHERE Topic_ID = ?",
      [reply.Topic_ID]
    );
    return {
      status: 200,
      deletedReplyId: replyId,
      topicId: Number(reply.Topic_ID),
      replyCount: Number(updated?.replyCount || 0),
    };
  });

  if (result.status === 404) return notFound(res);
  if (result.status === 403) {
    return res.status(403).json({ message: "Bạn không có quyền gỡ bình luận của người khác." });
  }
  return res.json({
    success: true,
    deletedReplyId: result.deletedReplyId,
    topicId: result.topicId,
    replyCount: result.replyCount,
  });
});

router.use((error, _req, res, _next) => {
  console.error("Lỗi diễn đàn sinh viên:", error.code || error.name);
  res.status(500).json({ message: "Diễn đàn đang gặp lỗi. Vui lòng thử lại." });
});

export default router;
