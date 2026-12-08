import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowLeft, CheckCircle2, ChevronRight, Plus, Search, Send } from "lucide-react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { forumRequest } from "../services/forumApi";
import "../styles/StudentForum.css";

const categories = {
  "hoc-phan": "Học phần",
  "do-an": "Đồ án",
  "tai-lieu": "Tài liệu",
  "thuc-tap": "Thực tập",
};
const feedFilters = [["", "Gần đây"], ["unanswered", "Chưa có trả lời"], ["solved", "Đã giải quyết"]];
const dateFormat = new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium" });
const activityFormat = new Intl.DateTimeFormat("vi-VN", { day: "numeric", month: "numeric" });
const oldActivityFormat = new Intl.DateTimeFormat("vi-VN", { month: "numeric", year: "numeric" });
const blankDraft = { title: "", body: "", category: "hoc-phan" };

function displayDate(value) {
  return dateFormat.format(new Date(value.replace(" ", "T")));
}

function displayActivity(value) {
  const date = new Date(value.replace(" ", "T"));
  const now = new Date();
  if (date.toDateString() === now.toDateString()) return "Hôm nay";
  return (date.getFullYear() === now.getFullYear() ? activityFormat : oldActivityFormat).format(date);
}

function Notice({ children, error = false, retry }) {
  return (
    <div className={`forum-notice${error ? " forum-error" : ""}`} role={error ? "alert" : "status"}>
      <p>{children}</p>
      {retry && <button type="button" className="forum-secondary" onClick={retry}>Thử lại</button>}
    </div>
  );
}

function TopicRow({ topic, query, rememberScroll }) {
  return (
    <tr className="forum-topic-row">
      <td>
        <Link className="forum-topic-link" to={{ pathname: `/dien-dan/${topic.id}`, search: query }} state={{ fromForum: true }} onClick={rememberScroll}>
          {topic.title}
        </Link>
        <div className="forum-topic-meta">
          <span className={`forum-category forum-category--${topic.category}`}>{categories[topic.category]}</span>
          <span>{topic.author || "Bài mẫu"}</span>
          {topic.acceptedReplyId && <span className="forum-solved"><CheckCircle2 size={13} aria-hidden="true" /> Đã giải quyết</span>}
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
  const status = params.get("trang-thai") || "";
  const category = params.get("chu-de") || "";
  const feedKey = JSON.stringify([board?.id, query.trim(), status, category, feedRetry, refresh]);
  const currentFeed = feed?.key === feedKey ? feed : null;
  const visibleFeed = currentFeed || (feed?.boardId === board?.id && !feed?.error ? feed : null);

  useEffect(() => {
    const controller = new AbortController();
    forumRequest("/boards", { signal: controller.signal })
      .then(setBoards)
      .catch((error) => { if (!controller.signal.aborted) setBoardError(error.message); });
    return () => controller.abort();
  }, [boardRetry]);

  useEffect(() => {
    if (!board?.id) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      forumRequest("/topics", {
        params: { board: board.id, q: query.trim(), status, category },
        signal: controller.signal,
      }).then((result) => {
        if (!controller.signal.aborted) setFeed({ ...result, key: feedKey, boardId: board.id });
      }).catch((error) => {
        if (!controller.signal.aborted) setFeed({ key: feedKey, boardId: board.id, error: error.message });
      });
    }, query ? 300 : 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [board?.id, category, feedKey, query, status]);

  useEffect(() => () => moreRequest.current?.abort(), [feedKey]);

  useEffect(() => {
    if (composeOpen && !hidden) titleInput.current?.focus();
  }, [composeOpen, hidden]);

  function changeParam(name, value, replace = false) {
    setMoreError("");
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    setParams(next, { replace });
  }

  async function loadMore() {
    const controller = new AbortController();
    moreRequest.current = controller;
    setMoreError("");
    setMoreBusy(true);
    try {
      const result = await forumRequest("/topics", {
        params: { board: board.id, q: query.trim(), status, category, ...currentFeed.next },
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
      setMoreBusy(false);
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

  return (
    <div hidden={hidden}>
      <main className="page-full forum-page">
        <div className="forum-shell">
          <header className="forum-heading">
            <h1>Diễn đàn sinh viên</h1>
            {board && <button type="button" className="forum-primary" aria-expanded={composeOpen} aria-controls="forum-composer" onClick={() => setComposeOpen(!composeOpen)}><Plus size={18} aria-hidden="true" /> Đặt câu hỏi</button>}
          </header>

          {boardError ? <Notice error retry={() => { setBoardError(""); setBoardRetry((value) => value + 1); }}>{boardError}</Notice> : !boards ? (
            <Notice>Đang tải khu vực diễn đàn…</Notice>
          ) : !board ? <Notice>Tài khoản của bạn chưa được thêm vào khu vực khoa hoặc ngành.</Notice> : (
            <>
              <div className="forum-board-bar">
                <nav className="forum-boards" aria-label="Khu vực diễn đàn">
                  {boards.map((item) => (
                    <button type="button" key={item.id} aria-pressed={item.id === board.id} onClick={() => changeParam("khu-vuc", item.slug)}>
                      {boards.filter((entry) => entry.scope === item.scope).length > 1
                        ? item.name
                        : item.scope === "faculty" ? "Khoa của tôi" : "Ngành của tôi"}
                    </button>
                  ))}
                </nav>
                <span className="forum-board-name">{board.name}</span>
              </div>

              <section id="forum-composer" className="forum-panel forum-composer" hidden={!composeOpen} aria-labelledby="forum-compose-title">
                <h2 id="forum-compose-title">Đặt câu hỏi</h2>
                <p className="forum-muted">Đăng trong {board.name}</p>
                <form onSubmit={createTopic}>
                  <label>Tiêu đề<input ref={titleInput} value={draft.title} onChange={(event) => changeDraft("title", event.target.value)} maxLength={160} placeholder="Bạn đang cần giải đáp điều gì?" required disabled={posting} /></label>
                  <label>Chủ đề<select value={draft.category} onChange={(event) => changeDraft("category", event.target.value)} disabled={posting}>{Object.entries(categories).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
                  <label>Nội dung<textarea value={draft.body} onChange={(event) => changeDraft("body", event.target.value)} maxLength={8000} rows={5} placeholder="Mô tả điều bạn đã thử và phần bạn còn vướng." required disabled={posting} /></label>
                  {postError && <p className="forum-form-error" role="alert">{postError}</p>}
                  <div className="forum-form-actions">
                    <button className="forum-secondary" type="button" onClick={() => setComposeOpen(false)}>Đóng</button>
                    <button className="forum-primary" type="submit" disabled={!draft.title.trim() || !draft.body.trim() || posting}><Send size={16} aria-hidden="true" /> {posting ? "Đang gửi…" : "Đăng câu hỏi"}</button>
                  </div>
                </form>
              </section>

              <section className="forum-panel forum-feed" aria-label="Danh sách câu hỏi" aria-busy={!currentFeed}>
                <div className="forum-toolbar">
                  <div className="forum-search">
                    <Search size={18} aria-hidden="true" />
                    <input type="search" aria-label="Tìm câu hỏi" placeholder="Tìm câu hỏi…" maxLength={120} value={query} onChange={(event) => changeParam("q", event.target.value, true)} />
                  </div>
                  <select className="forum-category-select" aria-label="Lọc theo chủ đề" value={category} onChange={(event) => changeParam("chu-de", event.target.value)}>
                    <option value="">Tất cả chủ đề</option>
                    {Object.entries(categories).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </div>
                <div className="forum-filters" aria-label="Lọc câu hỏi theo trạng thái" role="group">
                  {feedFilters.map(([value, label]) => <button key={value} type="button" aria-pressed={status === value} onClick={() => changeParam("trang-thai", value)}>{label}</button>)}
                </div>
                {currentFeed?.error ? <Notice error retry={() => setFeedRetry((value) => value + 1)}>{currentFeed.error}</Notice> : !visibleFeed ? <Notice>Đang tải câu hỏi…</Notice> : visibleFeed.items.length === 0 ? (
                  <Notice>{query || status || category ? "Không tìm thấy câu hỏi phù hợp với bộ lọc." : "Chưa có câu hỏi trong khu vực này."}</Notice>
                ) : (
                  <table className="forum-topic-list" aria-label="Chủ đề trong diễn đàn">
                    <thead>
                      <tr><th scope="col">Chủ đề</th><th scope="col">Trả lời</th><th scope="col" aria-label="Hoạt động cuối"><span className="forum-activity-wide">Hoạt động cuối</span><span className="forum-activity-narrow">Cập nhật</span></th></tr>
                    </thead>
                    <tbody>
                      {visibleFeed.items.map((topic) => <TopicRow key={topic.id} topic={topic} query={search} rememberScroll={rememberScroll} />)}
                    </tbody>
                  </table>
                )}
                {currentFeed?.next && <div className="forum-more"><button type="button" className="forum-secondary" onClick={loadMore} disabled={moreBusy}>{moreBusy ? "Đang tải…" : "Xem thêm câu hỏi"}</button></div>}
                {moreError && <Notice error>{moreError}</Notice>}
              </section>
            </>
          )}
        </div>
      </main>
    </div>
  );
}

function Reply({ reply, accepted, canAccept, busy, accept }) {
  return (
    <article className={`forum-reply${accepted ? " forum-answer-accepted" : ""}`}>
      {accepted && <p className="forum-accepted-label"><CheckCircle2 size={17} aria-hidden="true" /> Câu trả lời được chấp nhận</p>}
      <div className="forum-post-meta"><strong>{reply.author || "Bài mẫu"}</strong><time dateTime={reply.createdAt.replace(" ", "T")}>{displayDate(reply.createdAt)}</time></div>
      <p className="forum-post-body">{reply.body}</p>
      {canAccept && !accepted && <button type="button" className="forum-secondary" onClick={() => accept(reply)} disabled={busy}>Chấp nhận câu trả lời</button>}
    </article>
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
  const replyKey = useRef(null);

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
        const duplicate = previous.accepted?.id === reply.id || previous.replies.items.some((item) => item.id === reply.id);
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

  function accept(reply) {
    void apply(async () => {
      await forumRequest(`/topics/${id}/accepted-reply`, { method: "PUT", body: { replyId: reply.id } });
      setThread((previous) => ({
        ...previous,
        topic: { ...previous.topic, acceptedReplyId: reply.id },
        accepted: reply,
        replies: {
          ...previous.replies,
          items: [...previous.replies.items.filter((item) => item.id !== reply.id), ...(previous.accepted ? [previous.accepted] : [])].sort((a, b) => a.id - b.id),
        },
      }));
      onWrite();
    });
  }

  function loadReplies() {
    void apply(async () => {
      const result = await forumRequest(`/topics/${id}/replies`, { params: { after: thread.replies.next } });
      setThread((previous) => {
        const known = new Set(previous.replies.items.map((item) => item.id));
        return { ...previous, replies: { ...result, items: [...previous.replies.items, ...result.items.filter((item) => !known.has(item.id))].sort((a, b) => a.id - b.id) } };
      });
    });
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
        {error ? <Notice error retry={() => { setError(""); setRetry((value) => value + 1); }}>{error}</Notice> : !thread ? <Notice>Đang tải câu hỏi…</Notice> : (
          <div className="forum-thread-sheet">
            <article className="forum-question">
              <h1>{thread.topic.title}</h1>
              <div className="forum-question-meta">
                <span className={`forum-category forum-category--${thread.topic.category}`}>{categories[thread.topic.category]}</span>
                <div className="forum-post-meta"><strong>{thread.topic.author || "Bài mẫu"}</strong><time dateTime={thread.topic.createdAt.replace(" ", "T")}>{displayDate(thread.topic.createdAt)}</time></div>
              </div>
              <p className="forum-post-body">{thread.topic.body}</p>
            </article>
            <section className="forum-replies" aria-labelledby="forum-replies-title">
              <div className="forum-replies-header">
                <h2 id="forum-replies-title">{thread.topic.replyCount} câu trả lời</h2>
                <a className="forum-reply-link" href="#viet-tra-loi">Trả lời</a>
              </div>
              {thread.accepted && <Reply reply={thread.accepted} accepted />}
              {thread.topic.replyCount === 0 && <p className="forum-muted">Chưa có câu trả lời. Bạn có thể trả lời bên dưới.</p>}
              {thread.replies.items.map((reply) => <Reply key={reply.id} reply={reply} canAccept={thread.canAccept} accept={accept} busy={busy} />)}
              {thread.replies.next && <button type="button" className="forum-secondary" onClick={loadReplies} disabled={busy}>Xem thêm câu trả lời</button>}
            </section>
            {actionError && <Notice error>{actionError}</Notice>}
            <section id="viet-tra-loi" className="forum-composer forum-thread-composer" aria-labelledby="forum-reply-title">
              <h2 id="forum-reply-title">Viết câu trả lời</h2>
              <form onSubmit={submitReply}>
                <label className="forum-reply-label"><span>Nội dung</span><textarea value={body} onChange={(event) => { replyKey.current = null; setBody(event.target.value); }} rows={5} maxLength={8000} placeholder="Chia sẻ cách giải hoặc tài liệu bạn thấy hữu ích." required disabled={busy} /></label>
                <div className="forum-form-actions"><button type="submit" className="forum-primary" disabled={busy || !body.trim()}><Send size={16} aria-hidden="true" /> Gửi trả lời</button></div>
              </form>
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
