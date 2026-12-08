import { useEffect, useState } from "react";
import { getCourseCohorts, getTeacherCourses } from "../../services/teacherApi";
import { getTeacherSession } from "../../services/authService";
import { useNavigate } from "react-router-dom";
import SecurePowerBIReport from "../powerbi/SecurePowerBIReport";

// ============================================================
// PowerBIClassReport.jsx
//
// Course_Key:
// 10 = Phát triển ứng dụng Game nâng cao
// 11 = Trí tuệ nhân tạo
// 12 = Phát triển Web nâng cao
// 13 = Kiểm thử phần mềm
//
// Cohort:
// K45 / K46 / K47
//
// Chức năng:
// - Hiển thị Power BI của lớp hiện tại
// - Bấm "So sánh"
// - Chọn bất kỳ môn + khóa khác
// - Bấm "Bắt đầu so sánh" sẽ chuyển sang trang /so-sanh-lop
// ============================================================


// ============================================================
// LINK POWER BI CHUNG
// ============================================================

function normalizeCohort(cohort) {
  if (cohort === null || cohort === undefined) {
    return "";
  }

  const value = String(cohort)
    .trim()
    .toUpperCase();

  if (!value) {
    return "";
  }

  if (
    value === "45" ||
    value === "46" ||
    value === "47" ||
    value === "48"
  ) {
    return `K${value}`;
  }

  return value;
}


// ============================================================
// LẤY URL POWER BI
// ============================================================

function PowerBIClassReport({
  courseKey,
  courseTitle,
  cohort,
  hasSimulatedMetrics = false,
  targetPage,
  title = "Tổng quan lớp học",
  userKey,
  username,
}) {
  const isOverview = !targetPage;
  const navigate = useNavigate();

  // ==========================================================
  // LỚP HIỆN TẠI
  // ==========================================================

  const currentCourseKey = Number(courseKey);
  const currentCohort = normalizeCohort(cohort) || "K47";

  const validCourse =
    Number.isFinite(currentCourseKey) &&
    currentCourseKey > 0;

  const validCohort =
    Boolean(currentCohort);

  const [courseOptions, setCourseOptions] = useState([]);
  const [cohortOptions, setCohortOptions] = useState([]);
  const [compareError, setCompareError] = useState("");
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareCourse, setCompareCourse] = useState(currentCourseKey);
  const [compareCohort, setCompareCohort] = useState("ALL");

  useEffect(() => {
    if (!compareOpen) return;
    const teacherId = getTeacherSession()?.teacherId;
    if (!teacherId) return;
    let cancelled = false;
    getTeacherCourses(teacherId).then(rows => {
      if (!cancelled) setCourseOptions(rows || []);
    }).catch(() => {
      if (!cancelled) setCompareError("Không tải được danh sách môn để so sánh.");
    });
    return () => { cancelled = true; };
  }, [compareOpen]);

  const compareEntry = courseOptions.find(row => Number(row.Course_Key) === compareCourse);
  useEffect(() => {
    if (!compareOpen || !compareEntry) return;
    let cancelled = false;
    getCourseCohorts(compareEntry.Moodle_Course_ID).then(rows => {
      if (!cancelled) setCohortOptions((rows || []).map(row => row.cohort || row.Cohort).filter(Boolean));
    }).catch(() => {
      if (!cancelled) setCompareError("Không tải được khóa của môn để so sánh.");
    });
    return () => { cancelled = true; };
  }, [compareOpen, compareEntry]);

  const courseName = courseTitle || courseOptions.find(row => Number(row.Course_Key) === currentCourseKey)?.Course_Name || `Môn ${currentCourseKey}`;
  const compareCourseName = compareEntry?.Course_Name ?? "";
  const canCompare = Boolean(compareEntry && cohortOptions.includes(compareCohort));

  // ==========================================================
  // MỞ PANEL SO SÁNH
  // ==========================================================

  function handleOpenCompare() {
    setCompareError("");
    setCompareCourse(currentCourseKey);
    setCompareCohort("ALL");
    setCompareOpen(true);
  }


  // ==========================================================
  // BẮT ĐẦU SO SÁNH
  //
  // QUAN TRỌNG:
  // Không render 2 Power BI tại ClassManagement nữa.
  // Chuyển hẳn sang route /so-sanh-lop.
  // ==========================================================

  function handleStartCompare() {
    if (!canCompare) {
      return;
    }

    const normalizedCompareCohort =
      normalizeCohort(compareCohort);

    const params = new URLSearchParams({
      courseA: String(currentCourseKey),
      cohortA: currentCohort,
      courseB: String(compareCourse),
      cohortB: normalizedCompareCohort,
    });

    setCompareOpen(false);

    navigate(
      `/so-sanh-lop?${params.toString()}`
    );
  }


  // ==========================================================
  // STYLE THÔNG BÁO
  // ==========================================================

  const messageStyle = {
    minHeight: "400px",
    width: "100%",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: "8px",
    color: "#7b867e",
    fontSize: "14px",
    textAlign: "center",
    padding: "30px",
    boxSizing: "border-box",
  };


  // ==========================================================
  // GIAO DIỆN
  // ==========================================================

  return (
    <section className="powerbi-section">

      {/* ======================================================
          HEADER
      ====================================================== */}

      <div className="powerbi-header">

        <div>
          <span>
            POWER BI ANALYTICS
          </span>

          <h2>
            {title}
          </h2>

          {isOverview && (
            <p>
            Phân tích tổng quan kết quả học tập, chuyên cần và mức độ tham gia của sinh viên trong lớp.
          </p>
          )}
        </div>


        {/* ====================================================
            NÚT BÊN PHẢI HEADER
        ==================================================== */}

        <div className="powerbi-header-actions">

          {/* KHÓA HIỆN TẠI */}

          {currentCohort && (
            <div className="powerbi-badge">
              {currentCohort}
            </div>
          )}


          {/* NÚT SO SÁNH */}

          {isOverview && (
            <button
              type="button"
              className="class-compare-button"
              onClick={handleOpenCompare}
            >
              <span>⇄</span>
              So sánh
            </button>
          )}

        </div>
      </div>


      {/* ======================================================
          PANEL CHỌN LỚP SO SÁNH
      ====================================================== */}

      {isOverview && compareOpen && (
        <div className="powerbi-compare-panel">

          <div className="powerbi-compare-panel-top">

            <div>
              <span className="powerbi-compare-eyebrow">
                SO SÁNH VỚI
              </span>

              <h3>
                Chọn lớp cần đối chiếu
              </h3>

              <p>
                Bạn có thể chọn khóa khác
                của cùng môn hoặc một môn
                học khác.
              </p>
            </div>

            <button
              type="button"
              className="powerbi-compare-close"
              onClick={() =>
                setCompareOpen(false)
              }
              aria-label="Đóng"
            >
              ×
            </button>

          </div>


          <div className="powerbi-compare-fields">

            {/* MÔN HỌC */}

            <div className="powerbi-compare-field">

              <label>
                Môn học
              </label>

              <select
                value={compareCourse}
                onChange={(e) =>
                  { setCohortOptions([]); setCompareCohort("ALL"); setCompareError(""); setCompareCourse(Number(e.target.value)); }
                }
              >
                {courseOptions.map((course) => (
                  <option
                    key={course.Course_Key}
                    value={course.Course_Key}
                  >
                    {course.Course_Name}
                  </option>
                ))}
              </select>

            </div>


            {/* KHÓA */}

            <div className="powerbi-compare-field">

              <label>
                Khóa
              </label>

              <select
                value={compareCohort}
                onChange={(e) =>
                  setCompareCohort(
                    e.target.value
                  )
                }
              >
                {cohortOptions.map(
                  (cohortOption) => (
                    <option
                      key={cohortOption === "ALL" ? "Tất cả" : cohortOption}
                      value={cohortOption}
                    >
                      {cohortOption}
                    </option>
                  )
                )}
              </select>

            </div>

          </div>


          {/* ==================================================
              PREVIEW
          ================================================== */}

          <div className="powerbi-compare-preview">
            {compareError && <p role="alert">{compareError}</p>}

            <div className="powerbi-compare-preview-class">

              <span>
                LỚP HIỆN TẠI
              </span>

              <strong>
                {courseName}
              </strong>

              <small>
                {currentCohort}
              </small>

            </div>


            <div className="powerbi-compare-vs">
              VS
            </div>


            <div className="powerbi-compare-preview-class">

              <span>
                SO SÁNH VỚI
              </span>

              <strong>
                {compareCourseName}
              </strong>

              <small>
                {compareCohort}
              </small>

            </div>

          </div>


          {/* ==================================================
              BUTTONS
          ================================================== */}

          <div className="powerbi-compare-panel-actions">

            <button
              type="button"
              className="powerbi-compare-cancel"
              onClick={() =>
                setCompareOpen(false)
              }
            >
              Hủy
            </button>

            <button
              type="button"
              className="powerbi-compare-submit"
              onClick={handleStartCompare}
              disabled={!canCompare}
            >
              ⇄ Bắt đầu so sánh
            </button>

          </div>

        </div>
      )}


      {/* ======================================================
          KIỂM TRA DỮ LIỆU
      ====================================================== */}

      {!validCourse ? (
        <div
          className="powerbi-frame-wrap"
          style={messageStyle}
        >
          <strong>
            Không xác định được môn học.
          </strong>

          <span>
            Course_Key:{" "}
            {String(courseKey)}
          </span>
        </div>
      ) : !validCohort ? (
        <div
          className="powerbi-frame-wrap"
          style={messageStyle}
        >
          <strong>
            Không xác định được khóa học.
          </strong>

          <span>
            Cohort: {String(cohort)}
          </span>
        </div>
      ) : (

        /* ====================================================
            POWER BI LỚP HIỆN TẠI (SECURE EMBED POWER BI SDK)
            - Tự động xác thực qua Microsoft Entra ID
            - Lọc động môn học theo Course_Key trên Data Warehouse
            - Target page: "01 - Course Overview NEW"
        ==================================================== */

        <div className="powerbi-frame-wrap">
          {isOverview && (
            <p className="powerbi-kpi-note">
              Trong báo cáo, Điểm TB tính theo bài nộp đã chấm và SV cần hỗ trợ là sinh viên có tỷ lệ trả lời quiz đúng dưới 60%.
              Tỷ lệ hoàn thành bài tập tính theo phạm vi đầu bài của báo cáo.
            </p>
          )}
          {hasSimulatedMetrics && (
            <p className="powerbi-kpi-note">
              Điểm danh, thời lượng tương tác, câu trả lời từng câu quiz và đầu điểm giả lập của môn này là dữ liệu mô phỏng.
            </p>
          )}

          <SecurePowerBIReport
            courseKey={currentCourseKey}
            cohort={currentCohort}
            targetPage={targetPage || "01 - Course Overview NEW"}
            userKey={userKey}
            username={username}
            height="auto"
            displayMode="fitToPage"
            fitFrameToPage
            hidePageNavigation={true}
          />

        </div>
      )}

    </section>
  );
}

export default PowerBIClassReport;
