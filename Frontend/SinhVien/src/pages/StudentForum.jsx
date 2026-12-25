import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AlertCircle, ArrowLeft, ChevronRight, Heart, MessageSquare, Plus, Search, Trash2 } from "lucide-react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { deleteForumReply, deleteForumTopic, forumRequest } from "../services/forumApi";
import "../styles/StudentForum.css";

const categories = {
  "hoc-phan": "Học phần",
  "do-an": "Đồ án",
  "tai-lieu": "Tài liệu",
  "thuc-tap": "Thực tập",
  "giai-dap": "Giải đáp",
  "hoc-bong": "Học bổng",
  "hoat-dong": "Hoạt động sinh viên",
  "thao-luan": "Thảo luận chung",
};
const categoryByScope = {
  major: ["hoc-phan", "do-an", "tai-lieu", "thuc-tap", "giai-dap"],
  faculty: ["hoc-phan", "do-an", "tai-lieu", "thuc-tap", "giai-dap", "hoat-dong"],
  school: ["hoc-phan", "tai-lieu", "giai-dap", "hoc-bong", "hoat-dong", "thao-luan"],
};
const scopeLabels = { major: "Ngành của tôi", faculty: "Khoa của tôi", school: "Toàn trường" };
const dateFormat = new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium" });
const activityFormat = new Intl.DateTimeFormat("vi-VN", { day: "numeric", month: "numeric" });
const oldActivityFormat = new Intl.DateTimeFormat("vi-VN", { month: "numeric", year: "numeric" });
const blankDraft = { title: "", body: "", category: "hoc-phan" };

function isSampleAuthor(author) {
  return typeof author === "string" && /\s*\(mẫu\)\s*$/.test(author);
}

function displayAuthor(author) {
  return author?.replace(/\s*\(mẫu\)\s*$/, "").trim() || "Tác giả không xác định";
}

function displayDate(value) {
  return dateFormat.format(new Date(value.replace(" ", "T")));
}

function displayActivity(value) {
  const date = new Date(value.replace(" ", "T"));
  const now = new Date();
  if (date.toDateString() === now.toDateString()) return "Hôm nay";
  return (date.getFullYear() === now.getFullYear() ? activityFormat : oldActivityFormat).format(date);
}

function useForumScroll(ready, load) {
  const scroll = useRef(null);
  const end = useRef(null);
  useEffect(() => {
    if (!ready || !scroll.current || !end.current) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) load();
    }, { root: scroll.current, rootMargin: "0px 0px 140px" });
    observer.observe(end.current);
    return () => observer.disconnect();
  }, [ready, load]);
  return [scroll, end];
}

function Notice({ children, title, error = false, retry }) {
  return (
    <div className={`forum-notice${error ? " forum-error" : ""}`} role={error ? "alert" : "status"}>
      {title && (
        <>
          <span className="forum-notice-icon">
            {error ? <AlertCircle size={19} aria-hidden="true" /> : <MessageSquare size={19} aria-hidden="true" />}
          </span>
          <strong>{title}</strong>
        </>
      )}
      <p>{children}</p>
      {retry && <button type="button" className="forum-secondary" onClick={retry}>Thử lại</button>}
    </div>
  );
}

function InlineDeleteControl({ label, confirmText, onConfirm, stopPropagation = false }) {
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  function guard(event, fn) {
    if (stopPropagation) event.stopPropagation();
    fn();
  }

  async function handleConfirm(event) {
    if (stopPropagation) event.stopPropagation();
    if (deleting) return;
    setDeleting(true);
    setError("");
    try {
      await onConfirm();
    } catch (err) {
      setError(err.message || "Không thể xóa. Vui lòng thử lại.");
      setDeleting(false);
    }
  }

  return (
    <span className="forum-delete-wrap" onClick={stopPropagation ? (e) => e.stopPropagation() : undefined}>
      {!confirming ? (
        <button
          type="button"
          className="forum-delete-btn"
          onClick={(e) => guard(e, () => { setError(""); setConfirming(true); })}
          aria-label={label}
        >
          <Trash2 size={13} aria-hidden="true" />
          <span>{label}</span>
        </button>
      ) : (
        <span className="forum-delete-confirm" role="group" aria-label={confirmText}>
          <span className="forum-delete-prompt">{confirmText}</span>
          <button
            type="button"
            className="forum-delete-yes"
            onClick={handleConfirm}
            disabled={deleting}
          >
            {deleting ? "Đang xóa…" : "Xóa"}
          </button>
          <button
            type="button"
            className="forum-delete-no"
            onClick={(e) => guard(e, () => { setConfirming(false); setError(""); })}
            disabled={deleting}
          >
            Hủy
          </button>
        </span>
      )}
      {error && <span className="forum-delete-error" role="alert">{error}</span>}
    </span>
  );
}

function TopicRow({ topic, query, rememberScroll, onDeleteTopic }) {
  return (
    <tr className="forum-topic-row">
      <td>
        <Link className="forum-topic-link" to={{ pathname: `/dien-dan/${topic.id}`, search: query }} state={{ fromForum: true }} onClick={rememberScroll}>
          {topic.title}
        </Link>
        <div className="forum-topic-meta">
          <span className={`forum-category forum-category--${topic.category}`}>{categories[topic.category]}</span>
          <span>{displayAuthor(topic.author)}</span>
          {topic.isOwner && (
            <InlineDeleteControl
              label="Gỡ bài"
              confirmText="Xóa bài viết và toàn bộ bình luận?"
              stopPropagation
              onConfirm={() => onDeleteTopic(topic.id)}
            />
          )}
        </div>
      </td>
      <td className="forum-reply-count" data-empty={topic.replyCount === 0 || undefined}>{topic.replyCount}</td>
      <td className="forum-activity"><time dateTime={topic.activityAt.replace(" ", "T")} title={displayDate(topic.activityAt)}>{displayActivity(topic.activityAt)}</time></td>
    </tr>
  );
}

function ForumList({ hidden, rememberScroll, refresh }) {
  const [params, setParams] = useSearchParams();
  const { search } = useLocation();
  const navigate = useNavigate();
  const [boards, setBoards] = useState(null);
  const [boardError, setBoardError] = useState("");
  const [boardRetry, setBoardRetry] = useState(0);
  const [feed, setFeed] = useState(null);
  const [feedRetry, setFeedRetry] = useState(0);
  const [moreBusy, setMoreBusy] = useState(false);
  const [moreError, setMoreError] = useState("");
  const [composeOpen, setComposeOpen] = useState(false);
  const [draft, setDraft] = useState(blankDraft);
  const [posting, setPosting] = useState(false);
  const [postError, setPostError] = useState("");
  const titleInput = useRef(null);
  const draftKey = useRef(null);
  const moreRequest = useRef(null);
  const board = boards?.find((item) => item.slug === params.get("khu-vuc")) || boards?.[0];
  const query = params.get("q") || "";
  const availableCategories = categoryByScope[board?.scope] || [];
  const category = availableCategories.includes(params.get("chu-de")) ? params.get("chu-de") : "";
  const feedKey = JSON.stringify([board?.id, query.trim(), category, feedRetry, refresh]);
  const currentFeed = feed?.key === feedKey ? feed : null;
  const visibleFeed = currentFeed || (feed?.boardId === board?.id && !feed?.error ? feed : null);
  const [feedScroll, feedEnd] = useForumScroll(Boolean(!hidden && currentFeed?.next && !moreBusy && !moreError), loadMore);

  useEffect(() => {
    const controller = new AbortController();
    forumRequest("/boards", { signal: controller.signal })
      .then((result) => {
        if (!Array.isArray(result)) throw new Error("Dữ liệu khu vực diễn đàn trả về không hợp lệ.");
        if (!controller.signal.aborted) setBoards(result);
      })
      .catch((error) => { if (!controller.signal.aborted) setBoardError(error.message); });
    return () => controller.abort();
  }, [boardRetry]);

  useEffect(() => {
    if (!board?.id) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      forumRequest("/topics", {
        params: { board: board.id, q: query.trim(), category },
        signal: controller.signal,
      }).then((result) => {
        if (!controller.signal.aborted) setFeed({ ...result, key: feedKey, boardId: board.id });
      }).catch((error) => {
        if (!controller.signal.aborted) setFeed({ key: feedKey, boardId: board.id, error: error.message });
      });
    }, query ? 300 : 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [board?.id, category, feedKey, query]);

  useLayoutEffect(() => {
    if (feedScroll.current) feedScroll.current.scrollTop = 0;
  }, [board?.id, category, query, feedScroll]);

  useEffect(() => () => moreRequest.current?.abort(), [feedKey]);

  useEffect(() => {
    if (composeOpen && !hidden) titleInput.current?.focus();
  }, [composeOpen, hidden]);

  function changeParam(name, value, replace = false) {
    setMoreError("");
    const next = new URLSearchParams(params);
    if (name === "khu-vuc") {
      next.delete("chu-de");
      setDraft(blankDraft);
      draftKey.current = null;
      setComposeOpen(false);
      setPostError("");
    }
    if (value) next.set(name, value);
    else next.delete(name);
    setParams(next, { replace });
  }

  async function loadMore() {
    if (!currentFeed?.next || (moreRequest.current && !moreRequest.current.signal.aborted)) return;
    const controller = new AbortController();
    moreRequest.current = controller;
    setMoreError("");
    setMoreBusy(true);
    try {
      const result = await forumRequest("/topics", {
        params: { board: board.id, q: query.trim(), category, ...currentFeed.next },
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      setFeed((previous) => {
        if (previous?.key !== feedKey) return previous;
        const known = new Set(previous.items.map((item) => item.id));
        return { ...previous, items: [...previous.items, ...result.items.filter((item) => !known.has(item.id))], next: result.next };
      });
    } catch (error) {
      if (!controller.signal.aborted) setMoreError(error.message);
    } finally {
      if (moreRequest.current === controller) {
        moreRequest.current = null;
        setMoreBusy(false);
      }
    }
  }

  async function createTopic(event) {
    event.preventDefault();
    if (!draft.title.trim() || !draft.body.trim() || posting) return;
    draftKey.current ??= crypto.randomUUID();
    setPosting(true);
    setPostError("");
    try {
      const result = await forumRequest("/topics", { method: "POST", body: { ...draft, boardId: board.id, requestId: draftKey.current } });
      setDraft(blankDraft);
      draftKey.current = null;
      setComposeOpen(false);
      setFeedRetry((value) => value + 1);
      rememberScroll();
      navigate({ pathname: `/dien-dan/${result.id}`, search }, { state: { fromForum: true } });
    } catch (error) {
      setPostError(error.message);
    } finally {
      setPosting(false);
    }
  }

  function changeDraft(field, value) {
    draftKey.current = null;
    setDraft((previous) => ({ ...previous, [field]: value }));
  }

  async function handleDeleteTopicFromList(topicId) {
    await deleteForumTopic(topicId);
    setFeed((previous) => {
      if (!previous?.items) return previous;
      return {
        ...previous,
        items: previous.items.filter((item) => item.id !== topicId),
      };
    });
  }

  return (
    <div hidden={hidden}>
      <main className="page-full forum-page">
        <div className="forum-shell">
          <header className="forum-heading">
            <h1>Diễn đàn sinh viên</h1>
            {board && <button type="button" className="forum-primary" aria-expanded={composeOpen} aria-controls="forum-composer" onClick={() => setComposeOpen(!composeOpen)}><Plus size={16} aria-hidden="true" /> Đăng chủ đề</button>}
          </header>

          {boardError ? (
            <Notice error title="Chưa tải được khu vực diễn đàn"
              retry={() => { setBoardError(""); setBoardRetry((value) => value + 1); }}>
              {boardError}
            </Notice>
          ) : !boards ? (
            <Notice>Đang tải khu vực diễn đàn…</Notice>
          ) : !board ? (
            <Notice title="Bạn chưa được cấp khu vực"
              retry={() => setBoardRetry((value) => value + 1)}>
              Khu vực sẽ xuất hiện khi tài khoản được cấp quyền.
            </Notice>
          ) : (
            <>
              <div className="forum-board-bar">
                <nav className="forum-boards" aria-label="Khu vực diễn đàn">
                  {boards.map((item) => (
                    <button type="button" key={item.id} aria-pressed={item.id === board.id} disabled={posting} onClick={() => { if (item.id !== board.id) changeParam("khu-vuc", item.slug); }}>
                      {boards.filter((entry) => entry.scope === item.scope).length > 1
                        ? item.name
                        : scopeLabels[item.scope] || item.name}
                    </button>
                  ))}
                </nav>
              </div>

              <section id="forum-composer" className="forum-panel forum-composer" hidden={!composeOpen} aria-labelledby="forum-compose-title">
                <h2 id="forum-compose-title">Chủ đề mới</h2>
                <p className="forum-muted">{board.name}</p>
                <form onSubmit={createTopic}>
                  <label>Tiêu đề<input ref={titleInput} value={draft.title} onChange={(event) => changeDraft("title", event.target.value)} maxLength={160} required disabled={posting} /></label>
                  <label>Chuyên mục<select value={draft.category} onChange={(event) => changeDraft("category", event.target.value)} disabled={posting}>{availableCategories.map((value) => <option key={value} value={value}>{categories[value]}</option>)}</select></label>
                  <label>Nội dung<textarea value={draft.body} onChange={(event) => changeDraft("body", event.target.value)} maxLength={8000} rows={5} required disabled={posting} /></label>
                  {postError && <p className="forum-form-error" role="alert">{postError}</p>}
                  <div className="forum-form-actions">
                    <button className="forum-secondary" type="button" onClick={() => setComposeOpen(false)}>Đóng</button>
                    <button className="forum-primary" type="submit" disabled={!draft.title.trim() || !draft.body.trim() || posting}>{posting ? "Đang đăng…" : "Đăng"}</button>
                  </div>
                </form>
              </section>

              <section className="forum-panel forum-feed" aria-label="Danh sách chủ đề" aria-busy={!currentFeed}>
                <div className="forum-toolbar">
                  <div className="forum-search">
                    <Search size={18} aria-hidden="true" />
                    <input type="search" aria-label="Tìm chủ đề" placeholder="Tìm chủ đề…" maxLength={120} value={query} onChange={(event) => changeParam("q", event.target.value, true)} />
                  </div>
                  <select className="forum-category-select" aria-label="Lọc theo chuyên mục" value={category} onChange={(event) => changeParam("chu-de", event.target.value)}>
                    <option value="">Tất cả chuyên mục</option>
                    {availableCategories.map((value) => <option key={value} value={value}>{categories[value]}</option>)}
                  </select>
                </div>
                <div ref={feedScroll} className="student-list-scroll" role="region" aria-label="Chủ đề diễn đàn" tabIndex={0}>
                {currentFeed?.error ? (
                  <Notice error title="Chưa tải được chủ đề" retry={() => setFeedRetry((value) => value + 1)}>
                    {currentFeed.error}
                  </Notice>
                ) : !visibleFeed ? <Notice>Đang tải chủ đề…</Notice> : visibleFeed.items.length === 0 ? (
                  <Notice title={query || category ? "Không có chủ đề phù hợp" : "Khu vực chưa có chủ đề"}>
                    {query || category ? "Hãy đổi từ khóa hoặc chuyên mục." : "Bạn có thể bắt đầu bằng cách đăng một chủ đề."}
                  </Notice>
                ) : (
                  <table className="forum-topic-list" aria-label="Chủ đề trong diễn đàn">
                    <thead>
                      <tr><th scope="col">Chủ đề</th><th scope="col">Bình luận</th><th scope="col">Cập nhật</th></tr>
                    </thead>
                    <tbody>
                      {visibleFeed.items.map((topic) => (
                        <TopicRow
                          key={topic.id}
                          topic={topic}
                          query={search}
                          rememberScroll={rememberScroll}
                          onDeleteTopic={handleDeleteTopicFromList}
                        />
                      ))}
                    </tbody>
                  </table>
                )}
                {currentFeed?.next && <div ref={feedEnd} className="forum-more" aria-live="polite">{moreBusy ? "Đang tải thêm chủ đề…" : null}</div>}
                {moreError && <Notice error title="Chưa tải thêm được chủ đề" retry={loadMore}>{moreError}</Notice>}
                </div>
                {visibleFeed?.items.some((topic) => isSampleAuthor(topic.author)) && (
                  <p className="forum-demo-note">Danh sách có bài viết minh họa.</p>
                )}
              </section>
            </>
          )}
        </div>
      </main>
    </div>
  );
}

function Comment({ reply, onHeart, onDeleteReply }) {
  const [optimistic, setOptimistic] = useState(null);
  const [error, setError] = useState("");
  const pending = useRef(false);
  const liked = optimistic ?? Boolean(reply.liked);
  const heartCount = Math.max(0, (Number(reply.heartCount) || 0) + Number(liked) - Number(Boolean(reply.liked)));
  const author = displayAuthor(reply.author);
  const initials = author.split(/\s+/).slice(-2).map((word) => Array.from(word)[0]).join("").toLocaleUpperCase("vi");

  async function toggleHeart() {
    if (pending.current) return;
    pending.current = true;
    setError("");
    setOptimistic(!liked);
    try {
      await onHeart(reply.id, !liked);
    } catch (err) {
      setError(err.message);
    } finally {
      pending.current = false;
      setOptimistic(null);
    }
  }

  return (
    <li className="forum-comment">
      <span className="forum-comment-avatar" aria-hidden="true">{initials}</span>
      <div className="forum-comment-content">
        <div className="forum-post-meta forum-comment-header">
          <span className="forum-comment-author-meta">
            <strong>{author}</strong>
            <time dateTime={reply.createdAt.replace(" ", "T")}>{displayDate(reply.createdAt)}</time>
          </span>
          {reply.isOwner && (
            <InlineDeleteControl
              label="Gỡ"
              confirmText="Xóa bình luận này?"
              onConfirm={() => onDeleteReply(reply.id)}
            />
          )}
        </div>
        <p className="forum-post-body">{reply.body}</p>
        <button
          type="button"
          className="forum-heart"
          aria-label={`Thả tim, ${heartCount} lượt tim`}
          aria-pressed={liked}
          aria-disabled={optimistic !== null}
          onClick={toggleHeart}
        >
          <Heart size={16} aria-hidden="true" />
          <span>{heartCount}</span>
        </button>
        {error && <p className="forum-form-error" role="alert">{error}</p>}
      </div>
    </li>
  );
}

function ForumThread({ id, onWrite }) {
  const { search, state } = useLocation();
  const navigate = useNavigate();
  const [thread, setThread] = useState(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [replyPageError, setReplyPageError] = useState(false);
  const replyKey = useRef(null);
  const replyLoading = useRef(false);
  const [repliesScroll, repliesEnd] = useForumScroll(Boolean(thread?.replies.next && !busy && !replyPageError), loadReplies);

  useEffect(() => {
    const controller = new AbortController();
    forumRequest(`/topics/${id}`, { signal: controller.signal }).then(setThread).catch((err) => {
      if (!controller.signal.aborted) setError(err.message);
    });
    return () => controller.abort();
  }, [id, retry]);

  async function apply(action) {
    setBusy(true);
    setActionError("");
    try {
      await action();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function submitReply(event) {
    event.preventDefault();
    if (!body.trim() || busy) return;
    replyKey.current ??= crypto.randomUUID();
    void apply(async () => {
      const reply = await forumRequest(`/topics/${id}/replies`, { method: "POST", body: { body, requestId: replyKey.current } });
      setThread((previous) => {
        const duplicate = previous.replies.items.some((item) => item.id === reply.id);
        if (duplicate) return previous;
        return {
          ...previous,
          topic: { ...previous.topic, replyCount: previous.topic.replyCount + 1 },
          replies: { ...previous.replies, items: [...previous.replies.items, reply] },
        };
      });
      setBody("");
      replyKey.current = null;
      onWrite();
    });
  }

  async function setHeart(replyId, liked) {
    const result = await forumRequest(`/topics/${id}/replies/${replyId}/heart`, { method: "PUT", body: { liked } });
    setThread((previous) => ({
      ...previous,
      replies: {
        ...previous.replies,
        items: previous.replies.items.map((item) => item.id === replyId ? { ...item, ...result } : item),
      },
    }));
  }

  async function handleDeleteCurrentTopic() {
    await deleteForumTopic(thread.topic.id);
    onWrite();
    navigate({ pathname: "/dien-dan", search }, { replace: true });
  }

  async function handleDeleteReply(replyId) {
    const result = await deleteForumReply(replyId);
    setThread((previous) => {
      if (!previous) return previous;
      const nextCount =
        typeof result?.replyCount === "number"
          ? result.replyCount
          : Math.max(0, previous.topic.replyCount - 1);
      return {
        ...previous,
        topic: { ...previous.topic, replyCount: nextCount },
        replies: {
          ...previous.replies,
          items: previous.replies.items.filter((item) => item.id !== replyId),
        },
      };
    });
    onWrite();
  }

  function loadReplies() {
    if (!thread?.replies.next || replyLoading.current || busy) return;
    replyLoading.current = true;
    setReplyPageError(false);
    void apply(async () => {
      let result;
      try {
        result = await forumRequest(`/topics/${id}/replies`, { params: { after: thread.replies.next } });
      } catch {
        setReplyPageError(true);
        return;
      }
      setThread((previous) => {
        const known = new Set(previous.replies.items.map((item) => item.id));
        return { ...previous, replies: { ...result, items: [...previous.replies.items, ...result.items.filter((item) => !known.has(item.id))].sort((a, b) => a.id - b.id) } };
      });
    }).finally(() => { replyLoading.current = false; });
  }

  return (
    <main className="page-full forum-page">
      <div className="forum-shell forum-thread">
        <nav className="forum-breadcrumb" aria-label="Đường dẫn diễn đàn">
          <Link className="forum-back" to={{ pathname: "/dien-dan", search }} onClick={(event) => {
            if (state?.fromForum && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
              event.preventDefault();
              navigate(-1);
            }
          }}><ArrowLeft size={16} aria-hidden="true" /> Diễn đàn</Link>
          {thread && <><ChevronRight size={14} aria-hidden="true" /><span>{thread.topic.boardName}</span></>}
        </nav>
        {error ? (
          <Notice error title="Chưa mở được chủ đề" retry={() => { setError(""); setRetry((value) => value + 1); }}>
            {error}
          </Notice>
        ) : !thread ? <Notice>Đang tải chủ đề…</Notice> : (
          <div className="forum-thread-sheet">
            <article className="forum-question">
              <h1>{thread.topic.title}</h1>
              <div className="forum-question-meta">
                <span className={`forum-category forum-category--${thread.topic.category}`}>{categories[thread.topic.category]}</span>
                <div className="forum-post-meta"><strong>{displayAuthor(thread.topic.author)}</strong><time dateTime={thread.topic.createdAt.replace(" ", "T")}>{displayDate(thread.topic.createdAt)}</time></div>
                {thread.topic.isOwner && (
                  <InlineDeleteControl
                    label="Gỡ bài"
                    confirmText="Xóa bài viết và toàn bộ bình luận?"
                    onConfirm={handleDeleteCurrentTopic}
                  />
                )}
              </div>
              <p className="forum-post-body">{thread.topic.body}</p>
              {(isSampleAuthor(thread.topic.author) || thread.replies.items.some((reply) => isSampleAuthor(reply.author))) && (
                <p className="forum-demo-note">Chủ đề có nội dung minh họa.</p>
              )}
            </article>
            <section className="forum-comments" aria-labelledby="forum-comments-title">
              <h2 id="forum-comments-title">Bình luận <span>{thread.topic.replyCount}</span></h2>
              <form className="forum-comment-form" onSubmit={submitReply}>
                <textarea aria-label="Viết bình luận" value={body} onChange={(event) => { replyKey.current = null; setBody(event.target.value); }} rows={2} maxLength={8000} placeholder="Viết bình luận…" required disabled={busy} />
                <div className="forum-form-actions"><button type="submit" className="forum-primary" disabled={busy || !body.trim()}>Gửi</button></div>
              </form>
              {actionError && <Notice error>{actionError}</Notice>}
              <div ref={repliesScroll} className="student-list-scroll" role="region" aria-label="Bình luận" tabIndex={0}>
              {thread.replies.items.length > 0 ? (
                <ul className="forum-comment-list">
                  {thread.replies.items.map((reply) => (
                    <Comment
                      key={reply.id}
                      reply={reply}
                      onHeart={setHeart}
                      onDeleteReply={handleDeleteReply}
                    />
                  ))}
                </ul>
              ) : <Notice title="Chưa có bình luận">Bạn có thể gửi bình luận đầu tiên.</Notice>}
              {replyPageError && (
                <Notice error title="Chưa tải thêm được bình luận" retry={busy ? undefined : loadReplies}>
                  Các bình luận đã tải vẫn có thể xem được.
                </Notice>
              )}
              {thread.replies.next && <div ref={repliesEnd} className="forum-more" aria-live="polite">{busy && replyLoading.current ? "Đang tải thêm bình luận…" : null}</div>}
              </div>
            </section>
          </div>
        )}
      </div>
    </main>
  );
}

export default function StudentForum() {
  const { topicId } = useParams();
  const { state } = useLocation();
  const scroll = useRef(0);
  const [refresh, setRefresh] = useState(0);
  useLayoutEffect(() => {
    window.scrollTo(0, topicId ? 0 : scroll.current);
  }, [topicId]);

  return (
    <>
      {(!topicId || state?.fromForum) && <ForumList hidden={Boolean(topicId)} refresh={refresh} rememberScroll={() => { scroll.current = window.scrollY; }} />}
      {topicId && <ForumThread id={topicId} key={topicId} onWrite={() => setRefresh((value) => value + 1)} />}
    </>
  );
}
