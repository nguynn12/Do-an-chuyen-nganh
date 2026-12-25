import { compareSubmissions, currentLmsDay, submissionDeadline, UPCOMING_DAYS } from "../services/submissionUrgency";
import { displayNumber, displayDate } from "../services/studentFormat";
import { StudentLoadState } from "../components/DataLoadError";
import StudentPageHeading from "../components/StudentPageHeading";
import StudentTableViewport from "../components/StudentTableViewport";
import StudentSectionPage from "../components/StudentSectionPage";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { studentGet } from "../services/apiClient";
import {
  AlertTriangle,
  Search,
  FileQuestion,
} from "lucide-react";

const filters = [
  ["all", "Tất cả"],
  ["overdue", "Quá hạn chưa nộp"],
  ["due-soon", "Sắp đến hạn"],
  ["unsubmitted", "Chưa nộp"],
  ["late", "Đã nộp trễ"],
  ["draft", "Bản nháp"],
  ["ontime", "Đúng hạn"],
  ["submitted", "Đã nộp"],
  ["graded", "Đã có điểm"],
];
const submissionLabels = {
  draft: ["Bản nháp", "student-badge-draft"],
  unsubmitted: ["Chưa nộp", ""],
  late: ["Đã nộp trễ", "dlu-badge--orange"],
  ontime: ["Đúng hạn", "dlu-badge--green"],
  submitted: ["Đã nộp · Chưa xác minh hạn", ""],
};

function submissionState(item) {
  if (item.Submission_Status === "draft") return "draft";
  if (item.Submission_Status !== "submitted") return "unsubmitted";
  if ([0, "0", false].includes(item.Is_Submitted_On_Time)) return "late";
  if ([1, "1", true].includes(item.Is_Submitted_On_Time)) return "ontime";
  return "submitted";
}

function deadlineLabel(deadline) {
  if (!deadline?.urgency) return null;
  if (deadline.urgency === "overdue") {
    return "Quá hạn " + Math.abs(deadline.daysLeft) + " ngày";
  }
  if (deadline.daysLeft === 0) return "Đến hạn hôm nay";
  if (deadline.daysLeft === 1) return "Đến hạn ngày mai";
  return "Còn " + deadline.daysLeft + " ngày";
}

function matchesStatus(item, filter) {
  const pending = item.state === "unsubmitted" || item.state === "draft";
  switch (filter) {
    case "all": return true;
    case "overdue":
    case "due-soon": return item.deadline?.urgency === filter;
    case "unsubmitted": return pending;
    case "submitted": return !pending;
    case "graded": return Number(item.Is_Graded) === 1;
    default: return item.state === filter;
  }
}

export default function StudentSubmissions() {
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [params, setParams] = useSearchParams();
  const selectedStatus = params.get("trang-thai");
  const filterStatus = filters.some(([value]) => value === selectedStatus) ? selectedStatus : "all";
  const selectedCourse = params.get("mon-hoc") ?? "";

  function setFilter(name, value) {
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      if (value) next.set(name, value);
      else next.delete(name);
      return next;
    }, { replace: true });
  }
  const searchQuery = params.get("tim") ?? "";
  const setSearchQuery = (value) => setFilter("tim", value);

  const fetchData = () => {
    setLoading(true);
    setError(null);
    studentGet("/submissions")
      .then((data) => {
        if (data?.data) {
          setSubmissions(data.data);
        } else {
          setError(data?.message || "Không thể tải dữ liệu bài nộp từ máy chủ.");
        }
      })
      .catch((err) => {
        console.error("Lỗi getStudentSubmissions:", err);
        setError(err.message || "Không thể tải dữ liệu bài nộp từ máy chủ.");
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchData();
  }, []);

  const courseOptions = [...new Map(submissions.map((item) => [
    String(item.Course_Key ?? item.Course_Code),
    item.Course_Name,
  ])).entries()].sort((first, second) => (first[1] ?? "").localeCompare(second[1] ?? "", "vi"));
  const today = currentLmsDay();
  const courseItems = submissions
    .filter((item) => !selectedCourse || String(item.Course_Key ?? item.Course_Code) === selectedCourse)
    .map((item) => {
      const state = submissionState(item);
      return { ...item, state, deadline: submissionDeadline(item, state, today) };
    });
  const term = searchQuery.trim().toLocaleLowerCase("vi");
  const searched = courseItems.filter((item) =>
    !term || [item.Course_Name, item.Course_Code, item.Activity_Name]
      .some((value) => value?.toLocaleLowerCase("vi").includes(term))
  );
  const filtered = searched.filter((item) => matchesStatus(item, filterStatus)).sort(compareSubmissions);

  if (error && !loading) {
    return (
      <StudentSectionPage section="progress">
        <StudentPageHeading section="progress" title="Bài nộp" />
        <StudentLoadState state="error" onRetry={fetchData}>{error}</StudentLoadState>
      </StudentSectionPage>
    );
  }

  return (
    <StudentSectionPage section="progress">
      <StudentPageHeading section="progress" title="Bài nộp" />
      {!loading && (
        <dl className="student-submission-summary" aria-label="Tổng hợp bài nộp">
          <div data-priority="overdue"><dt>Quá hạn chưa nộp</dt><dd>{searched.filter((item) => matchesStatus(item, "overdue")).length}</dd></div>
          <div data-priority="due-soon"><dt>Đến hạn trong {UPCOMING_DAYS} ngày</dt><dd>{searched.filter((item) => matchesStatus(item, "due-soon")).length}</dd></div>
          <div><dt>Bản nháp</dt><dd>{searched.filter((item) => item.state === "draft").length}</dd></div>
          <div><dt>Đã nộp trễ</dt><dd>{searched.filter((item) => item.state === "late").length}</dd></div>
        </dl>
      )}

      {!loading && searched.some((item) => item.state === "submitted") && (
        <p className="student-result-count">Ngày nộp hoặc hạn nộp chưa xác minh được hiển thị bằng dấu gạch. Các bài này không được tính là nộp trễ.</p>
      )}
      <div className="student-table-card">
        <div className="student-submission-toolbar">
          <div className="student-submission-filters" aria-label="Lọc trạng thái bài nộp">
            {filters.map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={value === filterStatus ? "btn-dlu-primary" : "btn-dlu-secondary"}
                aria-pressed={value === filterStatus}
                onClick={() => setFilter("trang-thai", value === "all" ? "" : value)}
              >
                {label}
              </button>
            ))}
          </div>
          <label className="student-submission-course">
            <span>Môn học</span>
            <select value={selectedCourse} onChange={(event) => setFilter("mon-hoc", event.target.value)}>
              <option value="">Tất cả môn học</option>
              {courseOptions.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
            </select>
          </label>
          <label className="student-submission-search">
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              aria-label="Tìm bài tập hoặc môn học"
              placeholder="Tìm bài tập hoặc môn học"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
            />
          </label>
          {(filterStatus !== "all" || selectedCourse || searchQuery) && (
            <button type="button" className="dlu-retry-btn" onClick={() => setParams({}, { replace: true })}>Xóa bộ lọc</button>
          )}
        </div>

        {!loading && <p className="student-result-count" role="status">{filtered.length} bài tập</p>}
        {loading ? (
          <StudentLoadState title="Đang tải bài nộp" />
        ) : (
          <StudentTableViewport label="Danh sách bài nộp" resetKey={`${selectedCourse}:${filterStatus}:${term}`}>
            <thead>
              <tr>
                <th>Khóa học</th>
                <th>Tên bài tập</th>
                <th>Hạn nộp</th>
                <th>Ngày nộp thực tế</th>
                <th>Trạng thái</th>
                <th>Điểm số</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan="6"
                    style={{
                      textAlign: "center",
                      color: "#4a5750",
                      padding: "24px",
                    }}
                  >
                    {submissions.length ? "Không có bài tập phù hợp với bộ lọc." : "Chưa có bài tập trong các học phần."}
                  </td>
                </tr>
              ) : (
                filtered.map((item) => {
                  const isSubmitted = !["unsubmitted", "draft"].includes(item.state);
                  const [statusLabel, badgeClass] = submissionLabels[item.state];
                  const urgency = item.deadline?.urgency;
                  const dueLabel = deadlineLabel(item.deadline);

                  return (
                    <tr key={item.Submission_Key ?? `pending-${item.Activity_Key}`} data-submission-state={item.state} data-submission-urgency={urgency}>
                      <td>
                        <div style={{ fontWeight: "700", color: "#17221d" }}>
                          {item.Course_Code}
                        </div>
                        <div style={{ fontSize: "11px", color: "#4a5750" }}>
                          {item.Course_Name}
                        </div>
                      </td>
                      <td>
                        <div style={{ fontWeight: "600", color: "#17221d" }}>
                          {item.Activity_Name}
                        </div>
                      </td>
                      <td>
                        <span style={{ color: "#4a5750", fontSize: "11px" }}>
                          {displayDate(item.Due_Date)}
                        </span>
                        {dueLabel && <span className="student-deadline-note">{dueLabel}</span>}
                      </td>
                      <td>
                        <span style={{ color: "#4a5750", fontSize: "11px" }}>
                          {isSubmitted ? displayDate(item.Submit_Date) : "—"}
                        </span>
                      </td>
                      <td>
                        <span className={`dlu-badge ${badgeClass}`.trim()}>{statusLabel}</span>
                      </td>
                      <td>
                        <strong
                          style={{
                            color:
                              item.Grade !== null && Number(item.Grade) >= 7
                                ? "#37883e"
                                : item.Grade !== null && Number(item.Grade) >= 5
                                ? "#e66d1e"
                                : item.Grade !== null
                                ? "#dc2626"
                                : "#66736b",
                          }}
                        >
                          {item.Grade !== null
                            ? displayNumber(item.Grade, " đ")
                            : isSubmitted
                            ? "Chờ chấm"
                            : "—"}
                        </strong>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </StudentTableViewport>
        )}
      </div>
    </StudentSectionPage>
  );
}
