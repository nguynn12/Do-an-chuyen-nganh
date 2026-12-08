import { useEffect, useMemo, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { getCourseRisk, getCourseSegments } from "../../services/teacherApi";
import StudentSupportDialog from "./StudentSupportDialog";
import { getStudentRiskFlags } from "./SimpleRiskList";
import SegmentsScatterSection, { getSegmentLabel } from "./SegmentsScatterSection";

const QUICK_FLAGS = {
  grade: "Điểm thấp", submission: "Nộp trễ nhiều", incomplete: "Nộp ít bài", engagement: "Ít tương tác",
};

const RISK_LEVEL_LABELS = { cao: "Cao", "trung bình": "Cần theo dõi", thấp: "Thấp" };
const LEVEL_BY_SEGMENT = new Map([
  ["Chăm & giỏi", "thấp"],
  ["Chăm nhưng điểm thấp", "trung bình"],
  ["Ít tham gia nhưng điểm cao", "trung bình"],
  ["Nguy cơ cao", "cao"],
]);

function summarizeRiskReasons(modelReasons = [], quickFlags = []) {
  const reasons = new Map(quickFlags.map(flag => [
    flag.label, { label: flag.label, detail: flag.detail },
  ]));
  for (const detail of modelReasons ?? []) {
    const label = /nộp trễ/i.test(detail) ? QUICK_FLAGS.submission
      : /^Ít tương tác/i.test(detail) ? QUICK_FLAGS.engagement
      : /^Lâu không hoạt động/i.test(detail) ? "Lâu không hoạt động"
      : /^Điểm gần đây giảm/i.test(detail) ? "Điểm gần đây giảm"
      : detail;
    const previous = reasons.get(label);
    reasons.set(label, { label, detail: previous ? `${detail} · ${previous.detail}` : detail });
  }
  return [...reasons.values()];
}

export default function EarlyWarningRiskSection({ courseId, cohort, onSelectStudent, onRiskSummary, classStudents = [] }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [supportSelection, setSupportSelection] = useState(null);

  // Bộ lọc
  const [selectedLevelFilter, setSelectedLevelFilter] = useState("all");
  const [selectedFlags, setSelectedFlags] = useState([]);
  const [selectedSegment, setSelectedSegment] = useState("");
  const [segmentResult, setSegmentResult] = useState(null);
  const [showFilters, setShowFilters] = useState(false);
  const [showChart, setShowChart] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setSegmentResult(null);
    if (courseId) getCourseSegments(courseId, cohort)
      .then(data => { if (!cancelled) setSegmentResult({ data }); })
      .catch(() => { if (!cancelled) setSegmentResult({ error: "Không tải được dữ liệu tham gia và học lực." }); });
    return () => { cancelled = true; };
  }, [courseId, cohort]);

  const segmentsByUser = useMemo(() => new Map(
    (segmentResult?.data?.students ?? []).map(s => [String(s.userKey), s.segment])
  ), [segmentResult]);
  const levelByUser = useMemo(() => new Map(
    [...segmentsByUser].map(([key, segment]) => [key, LEVEL_BY_SEGMENT.get(segment)])
  ), [segmentsByUser]);
  useEffect(() => {
    const count = data?.students?.filter(student => {
      const level = levelByUser.get(String(student.userKey));
      return level === "cao" || level === "trung bình";
    }).length;
    onRiskSummary?.(segmentResult?.data && count != null ? { courseId, cohort, count } : null);
  }, [courseId, cohort, data, levelByUser, segmentResult, onRiskSummary]);
  const segmentOptions = [...new Set([...segmentsByUser.values()].filter(Boolean))];
  const flagsByUser = useMemo(() => new Map(classStudents
    .map(student => [String(student.userKey), getStudentRiskFlags(student)])), [classStudents]);
  const [searchTerm, setSearchTerm] = useState("");
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [courseId, cohort, searchTerm, selectedLevelFilter, selectedFlags, selectedSegment, pageSize]);

  useEffect(() => {
    let isCancelled = false;

    async function loadRiskData() {
      if (!courseId) return;
      try {
        setLoading(true);
        setError(null);
        const res = await getCourseRisk(courseId, cohort);
        if (!isCancelled) {
          setData(res);
        }
      } catch (err) {
        if (!isCancelled) {
          console.error("Lỗi nạp dữ liệu cảnh báo rủi ro:", err);
          setError(err.message || "Không thể tải dữ liệu cảnh báo sớm.");
        }
      } finally {
        if (!isCancelled) setLoading(false);
      }
    }

    loadRiskData();
    return () => {
      isCancelled = true;
    };
  }, [courseId, cohort]);

  // Sinh viên sau lọc
  const filteredStudents = useMemo(() => {
    if (!data?.students) return [];
    return data.students.filter((s) => {
      const userKey = String(s.userKey);
      const matchLevel =
        selectedLevelFilter === "all" || levelByUser.get(userKey) === selectedLevelFilter;
      const matchSearch =
        !searchTerm.trim() ||
        s.name?.toLowerCase().includes(searchTerm.toLowerCase().trim()) ||
        s.username?.toLowerCase().includes(searchTerm.toLowerCase().trim()) ||
        s.email?.toLowerCase().includes(searchTerm.toLowerCase().trim());
      const flags = flagsByUser.get(userKey) ?? [];
      return matchLevel && matchSearch &&
        selectedFlags.every(type => flags.some(flag => flag.type === type)) &&
        (!selectedSegment || segmentsByUser.get(userKey) === selectedSegment);
    });
  }, [data, selectedLevelFilter, searchTerm, selectedFlags, selectedSegment, flagsByUser, segmentsByUser, levelByUser]);
  const matchingStudentKeys = useMemo(() => new Set(
    filteredStudents.map(student => String(student.userKey))
  ), [filteredStudents]);
  const pageCount = Math.max(1, Math.ceil(filteredStudents.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const pageStart = (currentPage - 1) * pageSize;
  const visibleStudents = filteredStudents.slice(pageStart, pageStart + pageSize);

  // Cuộn đến dòng sinh viên
  const handleViewDetail = (student) => {
    if (onSelectStudent) {
      onSelectStudent(student);
    }
    const element = document.getElementById(`student-row-${student.userKey}`);
    if (element) {
      element.scrollIntoView({ behavior: "smooth", block: "center" });
      element.style.outline = "2px solid #dc2626";
      setTimeout(() => {
        element.style.outline = "none";
      }, 2500);
    }
  };

  if (loading) {
    return (
      <div className="early-warning-card" style={{ padding: "32px", textAlign: "center", background: "#ffffff", borderRadius: "20px", border: "1px solid rgba(220, 38, 38, 0.15)", marginBottom: "28px" }}>
        <div style={{ color: "#37883e", fontWeight: "600", marginBottom: "8px" }}>
          Đang tính toán điểm cảnh báo sớm và phân tích rủi ro...
        </div>
        <div style={{ fontSize: "13px", color: "#6b7280" }}>
          Đang tổng hợp cờ trễ hạn, mức độ không hoạt động và xu hướng điểm số từ Data Warehouse
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div
        className="early-warning-card"
        style={{
          padding: "24px",
          background: "#fef2f2",
          border: "1px solid #fecaca",
          borderRadius: "16px",
          color: "#991b1b",
          marginBottom: "28px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "10px", fontWeight: "600" }}>
          <AlertTriangle size={20} /> Không thể hiển thị dữ liệu cảnh báo sớm
        </div>
        <div style={{ fontSize: "13px", marginTop: "6px" }}>{error}</div>
      </div>
    );
  }

  const { students } = data;
  const groupStudents = selectedSegment
    ? students.filter(student => segmentsByUser.get(String(student.userKey)) === selectedSegment)
    : students;
  const levels = [
    ["all", "Tất cả", groupStudents.length],
    ...Object.entries({ cao: "Rủi ro cao", "trung bình": "Cần theo dõi", thấp: "Rủi ro thấp" })
      .map(([key, label]) => [key, label, segmentResult?.data
        ? groupStudents.filter(student => levelByUser.get(String(student.userKey)) === key).length
        : null]),
  ];

  return (
    <section className="compact-risk-section" aria-label="Bảng theo dõi rủi ro">
      <div className="compact-risk-toolbar">
        <div className="compact-risk-levels" role="group" aria-label="Lọc mức rủi ro">
          {levels.map(([key, label, count]) => <button key={key} type="button"
            disabled={count == null}
            aria-pressed={selectedLevelFilter === key} onClick={() => setSelectedLevelFilter(key)}>
            {label} <strong>{count ?? "—"}</strong>
          </button>)}
        </div>
        <input type="search" aria-label="Tìm sinh viên" placeholder="Tìm sinh viên…"
          value={searchTerm} onChange={event => setSearchTerm(event.target.value)} />
      </div>

      <div className="compact-risk-tools">
        <button type="button" aria-expanded={showFilters} aria-controls="risk-extra-filters"
          onClick={() => setShowFilters(value => !value)}>
          Lọc thêm{selectedFlags.length + Number(Boolean(selectedSegment)) > 0 &&
            ` (${selectedFlags.length + Number(Boolean(selectedSegment))})`}
        </button>
        <button type="button" aria-expanded={showChart} aria-controls="risk-charts"
          onClick={() => setShowChart(value => !value)}>
          {showChart ? "Đóng biểu đồ" : "Xem biểu đồ"}
        </button>
        <span role="status">{filteredStudents.length}/{groupStudents.length} sinh viên
          {selectedSegment ? ` · ${getSegmentLabel(selectedSegment)}` : ""}</span>
      </div>

      <div id="risk-extra-filters" hidden={!showFilters}>
        <div className="class-overview-options unified-risk-filters">
          {Object.entries(QUICK_FLAGS).map(([key, label]) => (
            <label key={key}><input type="checkbox" checked={selectedFlags.includes(key)}
              onChange={event => {
                const checked = event.currentTarget.checked;
                setSelectedFlags(current => checked ? [...current, key] : current.filter(type => type !== key));
              }} /> {label}</label>
          ))}
          <label>Tham gia &amp; học lực <select value={selectedSegment} disabled={!segmentOptions.length}
            onChange={event => setSelectedSegment(event.target.value)}>
            <option value="">{segmentResult?.error ? "Chưa tải được nhóm" : "Tất cả nhóm"}</option>
            {segmentOptions.map(segment => <option key={segment} value={segment}>{getSegmentLabel(segment)}</option>)}
          </select></label>
        </div>
      </div>

      <div id="risk-charts" hidden={!showChart}>
        {showChart && <SegmentsScatterSection data={segmentResult?.data} loading={!segmentResult}
          error={segmentResult?.error} onSelectStudent={handleViewDetail}
          selectedSegment={selectedSegment} onSegmentChange={setSelectedSegment}
          matchingStudentKeys={matchingStudentKeys} />}
      </div>

      <div className="class-record-scroll">
        <table className="class-record-table compact-risk-table">
          <thead><tr>
            <th scope="col">Sinh viên</th><th scope="col">Rủi ro</th>
            <th scope="col">Tình hình học tập</th><th scope="col">Thao tác</th>
          </tr></thead>
          <tbody>
            {filteredStudents.length === 0 && <tr><td colSpan={4}>Không có sinh viên khớp bộ lọc.</td></tr>}
            {visibleStudents.map(student => {
              const key = String(student.userKey);
              const reasons = summarizeRiskReasons(student.riskReasons, flagsByUser.get(key));
              const level = levelByUser.get(key);
              const segment = segmentsByUser.get(key);
              return <tr key={key} id={`risk-student-row-${key}`}>
                <td><strong>{student.name ?? student.fullName}</strong><br /><small>{student.username}</small></td>
                <td><span className="compact-risk-level" data-level={level}>
                  {RISK_LEVEL_LABELS[level] ?? "Chưa xác định"}
                </span></td>
                <td>
                  <div className="compact-risk-reasons">
                    {segment && <span>{getSegmentLabel(segment)}</span>}
                    {student.avgGrade10 != null && <strong>Điểm TB {Number(student.avgGrade10).toLocaleString("vi-VN", { maximumFractionDigits: 1 })}/10</strong>}
                    {!segment && student.avgGrade10 == null && <small>Chưa có dữ liệu học lực</small>}
                  </div>
                  <small>{reasons.length ? `${reasons.length} dấu hiệu cần xem trong chi tiết` : "Chưa ghi nhận cảnh báo"}</small>
                </td>
                <td>
                  <details className="compact-risk-row-details">
                    <summary>Xem chi tiết</summary>
                    {reasons.length > 0 && <ul>{reasons.map(reason => <li key={reason.label}>{reason.detail}</li>)}</ul>}
                    <div>Điểm TB: {student.avgGrade10 ?? "—"}/10</div>
                    <div>Đã nộp: {student.submittedCount ?? "—"}/{student.totalAssignments ?? "—"}</div>
                    <div>Đúng hạn trong số bài đã nộp: {student.onTimeRate == null ? "—" : `${student.onTimeRate}%`}</div>
                    <div>Thời gian LMS: {Number.isFinite(student.engagementHours) ?
                      `${Math.round(student.engagementHours * 60)} phút` : "—"}</div>
                    <div>Nhóm: {getSegmentLabel(segmentsByUser.get(key)) ?? "Chưa có nhóm"}</div>
                    <div>Điểm cảnh báo hành vi: {student.riskScore ?? "—"}</div>
                    <button type="button" className="class-record-action" onClick={() => handleViewDetail(student)}>Mở hồ sơ</button>
                    <button type="button" className="student-support-trigger"
                      onClick={() => setSupportSelection({ courseId, cohort, student })}>Theo dõi hỗ trợ</button>
                  </details>
                </td>
              </tr>;
            })}
          </tbody>
        </table>
      </div>
      {filteredStudents.length > 0 && (
        <nav className="compact-risk-pagination" aria-label="Phân trang sinh viên">
          <label>
            Sinh viên mỗi trang
            <select value={pageSize} onChange={event => setPageSize(Number(event.target.value))}>
              {[10, 20, 50].map(size => <option key={size} value={size}>{size}</option>)}
            </select>
          </label>
          <span role="status">{pageStart + 1}–{pageStart + visibleStudents.length} / {filteredStudents.length} sinh viên</span>
          <div>
            <button type="button" className="class-record-action" disabled={currentPage === 1}
              onClick={() => setPage(currentPage - 1)}>Trang trước</button>
            <span>Trang {currentPage}/{pageCount}</span>
            <button type="button" className="class-record-action" disabled={currentPage === pageCount}
              onClick={() => setPage(currentPage + 1)}>Trang sau</button>
          </div>
        </nav>
      )}
      {data.referenceDate && <small className="compact-risk-reference">Mốc dữ liệu môn · {data.referenceDate}</small>}
      {supportSelection && supportSelection.courseId === courseId && supportSelection.cohort === cohort && (
        <StudentSupportDialog courseId={courseId} student={supportSelection.student}
          onClose={() => setSupportSelection(null)} />
      )}
    </section>
  );
}
