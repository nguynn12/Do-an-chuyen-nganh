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
  ["unsubmitted", "Chưa nộp"],
  ["late", "Nộp trễ"],
  ["ontime", "Đúng hạn"],
  ["submitted", "Đã nộp"],
  ["graded", "Đã có điểm"],
];
const submissionLabels = {
  unsubmitted: ["Chưa nộp", "dlu-badge--red"],
  late: ["Nộp trễ", "dlu-badge--orange"],
  ontime: ["Đúng hạn", "dlu-badge--green"],
  submitted: ["Đã nộp", ""],
};
const priorities = { unsubmitted: 0, late: 1, ontime: 2, submitted: 2 };

function submissionState(item) {
  if (item.Submission_Status !== "submitted") return "unsubmitted";
  if (item.Is_Submitted_On_Time === 0) return "late";
  if (item.Is_Submitted_On_Time === 1) return "ontime";
  return "submitted";
}

function deadlineOrder(value) {
  if (!value) return Infinity;
  const [day, month, year] = value.split("/").map(Number);
  return Number.isFinite(year) ? year * 10000 + month * 100 + day : Infinity;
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
  const [searchQuery, setSearchQuery] = useState("");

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
  const courseItems = submissions
    .filter((item) => !selectedCourse || String(item.Course_Key ?? item.Course_Code) === selectedCourse)
    .map((item) => ({ ...item, state: submissionState(item) }));
  const counts = { ontime: 0, late: 0, unsubmitted: 0, graded: 0 };
  for (const item of courseItems) {
    if (item.state !== "submitted") counts[item.state] += 1;
    if (item.Is_Graded === 1) counts.graded += 1;
  }
  const term = searchQuery.trim().toLocaleLowerCase("vi");
  const filtered = courseItems.filter((item) => {
    const matchesText = !term || [item.Course_Name, item.Course_Code, item.Activity_Name]
      .some((value) => value?.toLocaleLowerCase("vi").includes(term));
    const matchesStatus = filterStatus === "all"
      || (filterStatus === "graded" ? item.Is_Graded === 1
        : filterStatus === "submitted" ? item.state !== "unsubmitted" : item.state === filterStatus);
    return matchesText && matchesStatus;
  }).sort((left, right) => priorities[left.state] - priorities[right.state]
    || (left.state === "unsubmitted" && right.state === "unsubmitted"
      ? deadlineOrder(left.Due_Date) - deadlineOrder(right.Due_Date) || 0
      : 0));

  if (error && !loading) {
    return (
      <StudentSectionPage section="progress" role="alert">
        <div className="welcome-card dlu-state-card">
          <div
            className="dlu-state-title"
            style={{ color: "var(--dlu-red, #c53030)" }}
          >
            Không thể tải dữ liệu bài nộp
          </div>
          <div className="dlu-state-desc">{error}</div>
          <button
            type="button"
            className="dlu-retry-btn"
            onClick={fetchData}
            style={{ marginTop: "16px" }}
          >
            Tải lại
          </button>
        </div>
      </StudentSectionPage>
    );
  }

  return (
    <StudentSectionPage section="progress">
      <StudentPageHeading section="progress" title="Bài nộp" />
      {!loading && (
        <dl className="student-submission-summary" aria-label="Tổng hợp bài nộp">
          <div><dt>Đúng hạn</dt><dd>{counts.ontime}</dd></div>
          <div><dt>Trễ hạn</dt><dd>{counts.late}</dd></div>
          <div><dt>Chưa nộp</dt><dd>{counts.unsubmitted}</dd></div>
          <div><dt>Đã có điểm</dt><dd>{counts.graded}</dd></div>
        </dl>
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
        </div>

        {loading ? (
          <div style={{ padding: "30px", textAlign: "center", color: "#4a5750" }}>
            Đang tải dữ liệu lịch sử nộp bài...
          </div>
        ) : (
          <StudentTableViewport label="Danh sách bài nộp" resetKey={`${selectedCourse}:${filterStatus}:${term}`}>
            <thead>
              <tr>
                <th>Khóa học</th>
                <th>Tên bài tập</th>
                <th>Hạn nộp (Deadline)</th>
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
                    Không tìm thấy bài nộp nào phù hợp với bộ lọc.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => {
                  const isSubmitted = item.state !== "unsubmitted";
                  const [statusLabel, badgeClass] = submissionLabels[item.state];

                  return (
                    <tr key={item.Submission_Key ?? `pending-${item.Activity_Key}`} data-submission-state={item.state}>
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
                          {item.Due_Date || "—"}
                        </span>
                      </td>
                      <td>
                        <span style={{ color: "#4a5750", fontSize: "11px" }}>
                          {item.Submit_Date || "Chưa nộp"}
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
                            ? `${Number(item.Grade)} đ`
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
