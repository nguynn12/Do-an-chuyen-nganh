import StudentTableViewport from "../components/StudentTableViewport";
import StudentPageHeading from "../components/StudentPageHeading";
import StudentSectionPage from "../components/StudentSectionPage";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlertCircle } from "lucide-react";
import { studentGet } from "../services/apiClient";
import "../styles/StudentDashboard.css";

function metric(value, suffix) {
  return value == null || !Number.isFinite(Number(value)) ? "—" : `${value}${suffix}`;
}

export default function StudentBehavior() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedCourseId, setSelectedCourseId] = useState("");

  const fetchData = async (courseId = "") => {
    try {
      setLoading(true);
      setError(null);
      const query = courseId ? `?courseId=${courseId}` : "";
      const res = await studentGet(`/behavior-profile${query}`);
      setData(res);
      if (res?.currentCourse?.courseKey && !selectedCourseId) {
        setSelectedCourseId(String(res.currentCourse.courseKey));
      }
    } catch (err) {
      console.error("Lỗi nạp hồ sơ hành vi sinh viên:", err);
      setError(err.message || "Không thể tải hồ sơ hành vi học tập.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData(selectedCourseId);
  }, [selectedCourseId]);

  if (loading && !data) {
    return (
      <StudentSectionPage section="analysis" role="status" aria-live="polite">
        <div className="welcome-card" style={{ textAlign: "center", padding: "40px" }}>
          <div style={{ fontSize: "16px", fontWeight: "700", color: "#37883e" }}>
            Đang tổng hợp Hồ sơ Hành vi Học tập...
          </div>
          <div style={{ fontSize: "13px", color: "#4a5750", marginTop: "6px" }}>
            Đang so sánh ẩn danh mức độ tham gia và tiến độ nộp bài của bạn với lớp
          </div>
        </div>
      </StudentSectionPage>
    );
  }

  if (error && !data) {
    return (
      <StudentSectionPage section="analysis">
        <div className="card" style={{ padding: "30px", background: "#fff5f5", color: "#c53030", border: "1px solid #fed7d7", borderRadius: "14px" }} role="alert">
          <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: "700" }}>
            <AlertCircle size={20} /> Không thể hiển thị hồ sơ hành vi
          </div>
          <div style={{ fontSize: "13px", marginTop: "6px" }}>{error}</div>
          <button
            type="button"
            className="btn-dlu-secondary"
            style={{ marginTop: "14px", height: "32px", fontSize: "12px", display: "inline-flex", alignItems: "center", gap: "6px" }}
            onClick={() => fetchData(selectedCourseId)}
          >
            Thử lại
          </button>
        </div>
      </StudentSectionPage>
    );
  }

  const { courses, currentCourse, behavior } = data || {};
  const { mySegment, myCoords, myScores, thresholds, anonymousScatter, attention, submitProfile, factorCorrelation } = behavior || {};

  const pThresh = thresholds?.participation ?? 50;
  const gThresh = thresholds?.grade ?? 50;
  const buckets = submitProfile?.bucketsComparison ?? [];
  const pending = Math.max(0, (submitProfile?.totalAssignments ?? 0) - (submitProfile?.submittedCount ?? 0));
  const late = buckets.find((bucket) => bucket.bucket === "Trễ hạn")?.myCount ?? 0;
  const anySubmissionData = buckets.some((bucket) => bucket.myCount > 0 || bucket.classCount > 0);
  const courseFilter = currentCourse?.courseKey ?? selectedCourseId;
  const assignmentLink = `/bai-nop?mon-hoc=${encodeURIComponent(courseFilter)}`;
  const factorRows = (factorCorrelation ?? []).filter((row) => row.r != null && Number.isFinite(Number(row.r)) && Number(row.n) > 1);

  // Cấu hình Scatter SVG
  const svgWidth = 560;
  const svgHeight = 360;
  const padding = { top: 30, right: 30, bottom: 50, left: 55 };
  const plotWidth = svgWidth - padding.left - padding.right;
  const plotHeight = svgHeight - padding.top - padding.bottom;

  const getX = (val) => padding.left + (Math.max(0, Math.min(100, val || 0)) / 100) * plotWidth;
  const getY = (val) => padding.top + (1 - Math.max(0, Math.min(100, val || 0)) / 100) * plotHeight;

  const lineX = getX(pThresh);
  const lineY = getY(gThresh);

  return (
    <StudentSectionPage section="analysis" style={{ paddingBottom: "60px" }}>
      {/* 1. Header & Course Selector */}
      <StudentPageHeading section="analysis" title="Hồ sơ hành vi học tập" actions={
        <div className="student-inline-filter">
          <label htmlFor="behavior-course-select">Chọn môn</label>
          <select
              value={selectedCourseId}
              onChange={(e) => setSelectedCourseId(e.target.value)}
              aria-label="Chọn môn học để xem hồ sơ hành vi"
              id="behavior-course-select"
            >
              {courses?.map((c) => (
                <option key={c.courseKey} value={c.courseKey}>
                  [{c.code}] {c.name}
                </option>
              ))}
            </select>
        </div>
      } />

      <section className="student-behavior-next" aria-labelledby="behavior-next-title">
        <div>
          <h2 id="behavior-next-title">Việc cần chú ý</h2>
          <p>{pending > 0
            ? `LMS chưa ghi nhận ${pending} bài nộp trong môn này.`
            : late > 0
              ? `Có ${late} bài nộp trễ trong kỳ theo dõi.`
              : "Bạn có thể kiểm tra hạn nộp và kết quả gần đây của môn này."}</p>
          <div className="student-behavior-links">
            <Link to={pending > 0 ? `${assignmentLink}&trang-thai=unsubmitted`
              : late > 0 ? `${assignmentLink}&trang-thai=late` : assignmentLink}>
              {pending > 0 ? "Xem bài chưa nộp" : late > 0 ? "Xem bài nộp trễ" : "Xem bài nộp"}
            </Link>
            <Link to="/bang-diem">Xem bảng điểm</Link>
          </div>
        </div>
        <dl className="student-behavior-metrics">
          <div><dt>Điểm trung bình</dt><dd>{metric(myScores?.avgGrade10, "/10")}</dd></div>
          <div><dt>Nộp đúng hạn</dt><dd>{metric(myScores?.onTimeRate, "%")}</dd></div>
          <div><dt>Thời gian trên LMS</dt><dd>{metric(myScores?.engagementHours, " giờ")}</dd></div>
          <div><dt>Tiến độ bài tập</dt><dd>{submitProfile?.totalAssignments > 0
            ? `${submitProfile.submittedCount}/${submitProfile.totalAssignments} bài` : "—"}</dd></div>
        </dl>
      </section>

      <section className="student-behavior-panel" aria-labelledby="behavior-position-title">
        <h2 id="behavior-position-title">Vị trí của bạn trong lớp</h2>
        {myCoords ? (
          <p>Điểm tham gia {metric(myScores?.participationScore, "/100")} và điểm trung bình {metric(myScores?.avgGradePct, "%")}.
            {mySegment && <> Nhóm hiện tại: <strong>{mySegment}</strong>.</>}
          </p>
        ) : <p>Chưa đủ dữ liệu để xác định vị trí của bạn trong lớp.</p>}
        {myCoords && (
          <div style={{ position: "relative", width: "100%", overflowX: "auto" }}>
            <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} style={{ width: "100%", height: "auto", display: "block", overflow: "visible" }} role="img" aria-label="Biểu đồ phân tán so sánh hành vi học tập và điểm số với lớp">
              {/* 4 Quadrant Backgrounds */}
              <rect x={padding.left} y={padding.top} width={lineX - padding.left} height={lineY - padding.top} fill="rgba(74, 144, 184, 0.05)" />
              <rect x={lineX} y={padding.top} width={padding.left + plotWidth - lineX} height={lineY - padding.top} fill="rgba(55, 136, 62, 0.06)" />
              <rect x={padding.left} y={lineY} width={lineX - padding.left} height={padding.top + plotHeight - lineY} fill="rgba(192, 80, 77, 0.05)" />
              <rect x={lineX} y={lineY} width={padding.left + plotWidth - lineX} height={padding.top + plotHeight - lineY} fill="rgba(224, 160, 48, 0.05)" />

              {/* Quadrant Labels */}
              <text x={padding.left + 10} y={padding.top + 16} fill="#1e70bf" fontSize="11" fontWeight="700">ÍT THAM GIA, ĐIỂM CAO</text>
              <text x={padding.left + plotWidth - 10} y={padding.top + 16} fill="#37883e" fontSize="11" fontWeight="700" textAnchor="end">CHĂM & GIỎI</text>
              <text x={padding.left + 10} y={padding.top + plotHeight - 10} fill="#c53030" fontSize="11" fontWeight="700">CẦN CỐ GẮNG</text>
              <text x={padding.left + plotWidth - 10} y={padding.top + plotHeight - 10} fill="#d9782b" fontSize="11" fontWeight="700" textAnchor="end">CHĂM, ĐIỂM CHƯA CAO</text>

              {/* Grid & Axis */}
              {[0, 25, 50, 75, 100].map((val) => (
                <g key={`gx-${val}`}>
                  <line x1={getX(val)} y1={padding.top} x2={getX(val)} y2={padding.top + plotHeight} stroke="#f0f3f1" />
                  <text x={getX(val)} y={padding.top + plotHeight + 16} textAnchor="middle" fontSize="11" fill="#4a5750">{val}</text>
                </g>
              ))}

              {[0, 25, 50, 75, 100].map((val) => (
                <g key={`gy-${val}`}>
                  <line x1={padding.left} y1={getY(val)} x2={padding.left + plotWidth} y2={getY(val)} stroke="#f0f3f1" />
                  <text x={padding.left - 8} y={getY(val) + 3} textAnchor="end" fontSize="11" fill="#4a5750">{val}%</text>
                </g>
              ))}

              <line x1={padding.left} y1={padding.top + plotHeight} x2={padding.left + plotWidth} y2={padding.top + plotHeight} stroke="#9ca3af" />
              <line x1={padding.left} y1={padding.top} x2={padding.left} y2={padding.top + plotHeight} stroke="#9ca3af" />

              {/* Threshold Lines */}
              <line x1={lineX} y1={padding.top} x2={lineX} y2={padding.top + plotHeight} stroke="#4b5563" strokeDasharray="4 4" />
              <line x1={padding.left} y1={lineY} x2={padding.left + plotWidth} y2={lineY} stroke="#4b5563" strokeDasharray="4 4" />

              {/* Chấm tròn ẩn danh của các bạn trong lớp */}
              {anonymousScatter?.filter((pt) => !pt.isMe).map((pt, idx) => (
                <circle
                  key={idx}
                  cx={getX(pt.x)}
                  cy={getY(pt.y)}
                  r={5.5}
                  fill="#9ca3af"
                  opacity={0.45}
                  stroke="#ffffff"
                  strokeWidth={1}
                />
              ))}

              {/* Chấm tròn NỔI BẬT CỦA BẢN THÂN */}
              {myCoords && (
                <g>
                  <circle
                    cx={getX(myCoords.x)}
                    cy={getY(myCoords.y)}
                    r={18}
                    fill="var(--dlu-green-brand)"
                    opacity={0.25}
                  />
                  <circle
                    cx={getX(myCoords.x)}
                    cy={getY(myCoords.y)}
                    r={9}
                    fill="var(--dlu-green-brand)"
                    stroke="#ffffff"
                    strokeWidth={2.5}
                  />
                  <rect
                    x={getX(myCoords.x) - 45}
                    y={getY(myCoords.y) - 30}
                    width="90"
                    height="18"
                    rx="5"
                    fill="#17221d"
                  />
                  <text
                    x={getX(myCoords.x)}
                    y={getY(myCoords.y) - 18}
                    textAnchor="middle"
                    fill="#ffffff"
                    fontSize="11"
                    fontWeight="700"
                  >
                    VỊ TRÍ CỦA BẠN
                  </text>
                </g>
              )}

              {/* Tên trục */}
              <text x={padding.left + plotWidth / 2} y={padding.top + plotHeight + 36} textAnchor="middle" fontSize="11" fontWeight="700" fill="#203026">
                Điểm Tham gia Tổng hợp (0 → 100)
              </text>
              <text x={-(padding.top + plotHeight / 2)} y={16} transform="rotate(-90)" textAnchor="middle" fontSize="11" fontWeight="700" fill="#203026">
                Điểm TB (%)
              </text>
            </svg>
          </div>

        )}
        {myCoords && <p>Mỗi chấm là một sinh viên ẩn danh. Hai đường gạch là mốc chia nhóm của lớp.</p>}
      </section>

      {attention?.length > 0 && (
        <section className="student-behavior-panel">
          <h2>Tín hiệu từ hoạt động học tập</h2>
          <ul className="student-behavior-notes">
            {attention.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </section>
      )}

      <details className="student-behavior-panel">
        <summary>So sánh thời điểm nộp bài</summary>
        {anySubmissionData ? (
          <StudentTableViewport label="So sánh thời điểm nộp bài">
            <thead><tr><th scope="col">Thời điểm</th><th scope="col">Bạn</th><th scope="col">Cả lớp</th></tr></thead>
            <tbody>{buckets.map((bucket) => (
              <tr key={bucket.bucket}>
                <th scope="row">{bucket.bucket}</th>
                <td>{bucket.myCount} bài ({bucket.myPct}%)</td>
                <td>{bucket.classPct}%</td>
              </tr>
            ))}</tbody>
          </StudentTableViewport>
        ) : <p>Chưa có đủ dữ liệu nộp bài để so sánh.</p>}
      </details>

      {factorRows.length > 0 && (
        <details className="student-behavior-panel">
          <summary>Yếu tố liên quan tới điểm trong lớp</summary>
          <p>Hệ số tương quan chỉ mô tả mối liên hệ giữa các chỉ số.</p>
          <ul className="student-behavior-notes">
            {factorRows.map((row) => <li key={row.factor}>{row.factor}: r = {Number(row.r).toFixed(2)} ({row.n} mẫu)</li>)}
          </ul>
        </details>
      )}
    </StudentSectionPage>
  );
}
