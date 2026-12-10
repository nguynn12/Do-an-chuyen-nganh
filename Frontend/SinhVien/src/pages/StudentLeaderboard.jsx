import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, HelpCircle } from "lucide-react";
import StudentSectionPage from "../components/StudentSectionPage";
import StudentPageHeading from "../components/StudentPageHeading";
import StudentTableViewport from "../components/StudentTableViewport";
import { studentGet } from "../services/apiClient";
import "../styles/StudentLeaderboard.css";

const TABS = [
  { id: "all", label: "Tất cả", desc: "Xếp hạng tổng hợp 4 tiêu chí" },
  { id: "grade", label: "Điểm trung bình", desc: "So sánh điểm trung bình (thang 10)" },
  { id: "onTime", label: "Tỷ lệ nộp bài", desc: "So sánh tỷ lệ nộp bài đúng hạn (%)" },
  { id: "quiz", label: "Độ chính xác Quiz", desc: "So sánh tỷ lệ trả lời đúng câu hỏi Quiz (%)" },
];

function getMetricValue(entry, tabId) {
  if (tabId === "grade") return Number(entry.avgGrade || 0);
  if (tabId === "onTime") return Number(entry.onTimeRate || 0);
  if (tabId === "quiz") return Number(entry.quizAccuracy || 0);
  return Number(entry.compositeScore || 0);
}

function getMetricPercent(entry, tabId) {
  if (tabId === "grade") return Math.min(100, Math.round(Number(entry.avgGrade || 0) * 10));
  if (tabId === "onTime") return Math.min(100, Math.round(Number(entry.onTimeRate || 0)));
  if (tabId === "quiz") return Math.min(100, Math.round(Number(entry.quizAccuracy || 0)));
  return Math.min(100, Math.round(Number(entry.compositeScore || 0)));
}

function formatMetricValue(entry, tabId) {
  if (tabId === "grade") return `${Number(entry.avgGrade || 0).toFixed(2)}/10`;
  if (tabId === "onTime") return `${Number(entry.onTimeRate || 0)}%`;
  if (tabId === "quiz") return entry.quizAccuracy == null ? "—" : `${entry.quizAccuracy}%`;
  return `${Number(entry.compositeScore || 0).toFixed(1)}đ`;
}

function LeaderboardCells({ entry, criterion, hasQuiz }) {
  const hasMetric = criterion !== "quiz" || entry.quizAccuracy != null;
  return (
    <>
      <td>#{entry.tabRank}</td>
      <th scope="row">
        {entry.isMe ? (
          <>{entry.displayName}<span className="leaderboard-me-badge">Bạn</span></>
        ) : "Ẩn danh"}
      </th>
      <td>
        <div className="leaderboard-metric">
          <span className="leaderboard-bar-track" aria-hidden="true">
            <span className="leaderboard-bar-fill" style={{ width: hasMetric ? `${getMetricPercent(entry, criterion)}%` : "0%" }} />
          </span>
          <span className="leaderboard-bar-val">{formatMetricValue(entry, criterion)}</span>
        </div>
      </td>
      <td>{entry.compositeScore.toFixed(1)} / 100</td>
      <td>{entry.avgGrade.toFixed(2)} / 10</td>
      <td>{entry.onTimeRate}%</td>
      <td>{hasQuiz && entry.quizAccuracy != null ? `${entry.quizAccuracy}%` : "—"}</td>
      <td>{entry.hours} giờ</td>
    </>
  );
}

export default function StudentLeaderboard() {
  const [selectedCourseKey, setSelectedCourseKey] = useState("all");
  const [activeTab, setActiveTab] = useState("all");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function loadLeaderboard() {
      try {
        setLoading(true);
        setError(null);
        const params = selectedCourseKey === "all" ? undefined : { courseKey: selectedCourseKey };
        const res = await studentGet("/leaderboard", { params, signal: controller.signal });
        if (!res?.success || !Array.isArray(res.entries)) throw new Error("Phản hồi bảng xếp hạng không hợp lệ.");
        if (!controller.signal.aborted) setData(res);
      } catch (err) {
        if (!controller.signal.aborted) setError(err.message || "Bạn có thể tải lại bảng xếp hạng.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void loadLeaderboard();
    return () => controller.abort();
  }, [selectedCourseKey, retry]);

  const sortedEntries = useMemo(() => {
    const list = data?.entries || [];
    const copy = [...list];
    copy.sort((a, b) => getMetricValue(b, activeTab) - getMetricValue(a, activeTab));
    return copy.map((item, idx) => ({
      ...item,
      tabRank: idx + 1,
    }));
  }, [data, activeTab]);

  const myTabEntry = useMemo(
    () => sortedEntries.find((item) => item.isMe) || null,
    [sortedEntries]
  );

  const activeTabMeta = TABS.find((t) => t.id === activeTab) || TABS[0];
  const mySummary = data?.mySummary || null;
  const classAverages = data?.classAverages || {};
  const hasQuiz = Boolean(data?.hasQuiz);
  const weakest = mySummary?.weakestCriterion || null;

  const classAvgDisplay = useMemo(() => {
    if (activeTab === "grade") return `${classAverages.avgGrade ?? 0}/10`;
    if (activeTab === "onTime") return `${classAverages.onTimeRate ?? 0}%`;
    if (activeTab === "quiz") return hasQuiz ? `${classAverages.quizAccuracy ?? 0}%` : "Chưa có dữ liệu";
    return `${classAverages.compositeScore ?? 0}/100`;
  }, [activeTab, classAverages, hasQuiz]);

  return (
    <StudentSectionPage section="progress">
      <div className="leaderboard-page">
        <StudentPageHeading section="progress" title="Bảng xếp hạng ẩn danh" actions={
          <div className="leaderboard-filter-box">
            <label htmlFor="leaderboard-course-select">Phạm vi môn học</label>
            <select
              id="leaderboard-course-select"
              value={selectedCourseKey}
              onChange={(e) => setSelectedCourseKey(e.target.value)}
            >
              <option value="all">Tất cả môn học (Toàn diện)</option>
              {(data?.courses || []).map((c) => (
                <option key={c.courseKey} value={String(c.courseKey)}>
                  {c.code ? `${c.code} — ${c.name}` : c.name}
                </option>
              ))}
            </select>
          </div>
        } />

        {loading ? (
          <div className="welcome-card dlu-state-card" role="status" aria-live="polite">
            <div className="dlu-state-spinner" aria-hidden="true" />
            <div className="dlu-state-title">Đang tổng hợp bảng xếp hạng ẩn danh...</div>
          </div>
        ) : error ? (
          <div className="welcome-card dlu-state-card" role="alert">
            <div className="dlu-state-title" style={{ color: "var(--status-danger)" }}>
              Không thể tải bảng xếp hạng
            </div>
            <div className="dlu-state-desc">{error}</div>
            <button type="button" className="dlu-retry-btn" onClick={() => setRetry((attempt) => attempt + 1)}>
              Thử lại
            </button>
          </div>
        ) : (
          <>
            {mySummary && (
              <section className="leaderboard-kpis" aria-label="Tóm tắt thứ hạng của bạn">
                <div className="leaderboard-kpi-card">
                  <span className="leaderboard-kpi-label">Thứ hạng hiện tại ({activeTabMeta.label})</span>
                  <strong className="leaderboard-kpi-value">
                    Hạng {myTabEntry?.tabRank ?? mySummary.rank} / {mySummary.totalStudents}
                  </strong>
                  <span className="leaderboard-kpi-sub">
                    Top {Math.max(1, Math.round(((myTabEntry?.tabRank ?? mySummary.rank) / mySummary.totalStudents) * 100))}% lớp
                  </span>
                </div>

                <div className="leaderboard-kpi-card">
                  <span className="leaderboard-kpi-label">Điểm toàn diện của bạn</span>
                  <strong className="leaderboard-kpi-value">{mySummary.compositeScore} / 100</strong>
                  <span className="leaderboard-kpi-sub">
                    Trung bình lớp: {classAverages.compositeScore ?? 0} / 100
                  </span>
                </div>

                <div className="leaderboard-kpi-card">
                  <span className="leaderboard-kpi-label">Chi tiết 4 tiêu chí của bạn</span>
                  <strong className="leaderboard-kpi-value" style={{ fontSize: "15px", lineHeight: 1.5 }}>
                    TB: {mySummary.avgGrade}/10 · Đúng hạn: {mySummary.onTimeRate}%
                  </strong>
                  <span className="leaderboard-kpi-sub">
                    Quiz: {hasQuiz ? `${mySummary.quizAccuracy ?? 0}%` : "Chưa có"} · Giờ học: {mySummary.hours}h
                  </span>
                </div>

                {weakest && (
                  <div className="leaderboard-kpi-card is-warning">
                    <span className="leaderboard-kpi-label" style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                      <AlertTriangle size={14} aria-hidden="true" /> Điểm đang thiếu hụt nhất
                    </span>
                    <strong className="leaderboard-kpi-value" style={{ fontSize: "17px" }}>
                      {weakest.label} ({weakest.detail})
                    </strong>
                    <button
                      type="button"
                      className="leaderboard-kpi-action"
                      onClick={() => setActiveTab(weakest.tab)}
                    >
                      Xem biểu đồ tiêu chí này →
                    </button>
                  </div>
                )}
              </section>
            )}

            <div className="leaderboard-tabs-bar">
              <div className="leaderboard-tabs" role="tablist" aria-label="Tiêu chí bảng xếp hạng ẩn danh">
                {TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === tab.id}
                    className={`leaderboard-tab ${activeTab === tab.id ? "is-active" : ""}`}
                    onClick={() => setActiveTab(tab.id)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="leaderboard-weights-note">
                {hasQuiz
                  ? "Tỷ trọng: 40% Điểm TB · 25% Đúng hạn · 20% Quiz · 15% Chuyên cần"
                  : "Môn chưa có Quiz — Tự động chia lại: 50% Điểm TB · 31.25% Đúng hạn · 18.75% Chuyên cần"}
              </div>
            </div>

            {activeTab === "quiz" && !hasQuiz ? (
              <div className="leaderboard-panel">
                <div className="leaderboard-empty">
                  <HelpCircle size={24} style={{ margin: "0 auto 8px", display: "block" }} aria-hidden="true" />
                  Phạm vi môn học này chưa có dữ liệu Quiz. Hệ thống đã tự động chia lại tỷ lệ trên 3 tiêu chí còn lại ở tab <strong>Tất cả</strong> để bạn không bị thiệt điểm.
                </div>
              </div>
            ) : sortedEntries.length === 0 ? (
              <div className="leaderboard-panel">
                <div className="leaderboard-empty">Chưa có dữ liệu sinh viên để xếp hạng trong phạm vi này.</div>
              </div>
            ) : (
              <section className="leaderboard-panel" aria-label="Chi tiết bảng xếp hạng ẩn danh">
                <div className="leaderboard-panel-head">
                  <h2>Thứ hạng theo tiêu chí ({sortedEntries.length} sinh viên)</h2>
                  <span>Trung bình lớp: {classAvgDisplay}</span>
                </div>
                <StudentTableViewport
                  label="Bảng xếp hạng ẩn danh"
                  tableClassName="leaderboard-table"
                  resetKey={`${selectedCourseKey}:${activeTab}`}
                  pinnedCells={myTabEntry ? <LeaderboardCells entry={myTabEntry} criterion={activeTab} hasQuiz={hasQuiz} /> : null}
                >
                  <thead>
                    <tr>
                      <th scope="col">Hạng</th>
                      <th scope="col">Sinh viên</th>
                      <th scope="col" title={activeTabMeta.desc}>Tiến độ</th>
                      <th scope="col">Điểm toàn diện</th>
                      <th scope="col">Điểm TB</th>
                      <th scope="col">Đúng hạn</th>
                      <th scope="col">Chính xác Quiz</th>
                      <th scope="col">Chuyên cần</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedEntries.map((entry) => (
                      <tr
                        key={entry.isMe ? "me" : entry.rank}
                        className={entry.isMe ? "is-me" : ""}
                        data-own-row={entry.isMe || undefined}
                      >
                        <LeaderboardCells entry={entry} criterion={activeTab} hasQuiz={hasQuiz} />
                      </tr>
                    ))}
                  </tbody>
                </StudentTableViewport>
              </section>
            )}
          </>
        )}
      </div>
    </StudentSectionPage>
  );
}
