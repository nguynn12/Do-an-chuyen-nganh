import { getTeacherSession } from "../services/authService";
import { Fragment, lazy, Suspense } from "react";
import { getStudentAssessment, countOverdueAssignments } from "../utils/studentAssessment";
import LoadingScreen from "../components/common/LoadingScreen";
import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  Search,
  Users,
  AlertTriangle,
  UserCheck,
  CheckCircle2,

} from "lucide-react";

import {
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";

import Header from "../components/Header";
import Sidebar from "../components/Sidebar";

import ClassStats from "../components/class-management/ClassStats";
import ClassDetails from "../components/class-management/ClassDetails";
import StudentAnalyticsPanel from "../components/class-management/StudentAnalyticsPanel";
import SubmissionBehaviorSection from "../components/class-management/SubmissionBehaviorSection";
import EarlyWarningRiskSection from "../components/class-management/EarlyWarningRiskSection";
import AiAssistantWidget from "../components/ai-assistant/AiAssistantWidget";
import { matchesStudent, normalizeSearch } from "../utils/classDetails";
import { buildClassReportFilters } from "../utils/classReportFilters";
import { formatCohortLabel, normalizeCohort } from "../utils/cohorts";
import useCourseCohortFilter from "../hooks/useCourseCohortFilter";
import {
  getTeacher,
  getTeacherCourses,
  getCourseStudents,
  getCourseStudentAnalytics,
  getCourseGradeDistribution,
  getCourseEngagementTrend,
  getClassDetails,
  getCourseDetails,
} from "../services/teacherApi";

import "../styles/TeacherOverview.css";
import "../styles/ClassManagement.css";

const Grading = lazy(() => import("./Grading"));
const AiDashboardStudioModal = lazy(() => import("../components/ai-studio/AiDashboardStudioModal"));
const PowerBIClassReport = lazy(() => import("../components/class-management/PowerBIClassReport"));


// ======================================================
// NORMALIZE TEACHER
// ======================================================

function normalizeTeacher(data) {
  return {
    id: data.Moodle_User_ID,
    userKey: data.User_Key,
    username: data.Username,
    name: data.Full_Name,
    fullName: data.Full_Name,
    email: data.Email,
    role: data.Primary_Role,
    initials: "GV",
  };
}


// ======================================================
// STUDENT STATUS
//
// Cần chú ý:
// - Chuyên cần < 70%
// - Điểm TB < 5
// - Nộp bài < 60%
//
// Theo dõi:
// - Chuyên cần < 80%
// - Điểm TB < 7
// - Nộp bài < 75%
// - >= 2 bài nộp trễ
//
// Ổn định:
// - Không rơi vào các trường hợp trên
// ======================================================

function _formatLearningTime(minutes) {
  const value = Number(minutes || 0);

  if (value <= 0) {
    return "Chưa có dữ liệu";
  }

  const hours = Math.floor(value / 60);
  const remainMinutes = Math.round(value % 60);

  if (hours <= 0) {
    return `${remainMinutes} phút`;
  }

  if (remainMinutes === 0) {
    return `${hours} giờ`;
  }

  return `${hours} giờ ${remainMinutes} phút`;
}


function getStudentRiskFlags(student) {
  const flags = [];

  // 1. Điểm trung bình thấp (< 50% hoặc < 5.0 hoặc Is_Passed === 0)
  const score = student.averageScore;
  const pct = student.averageGradePercentage;
  if (
    (score !== null && score < 5.0) ||
    (pct !== null && pct < 50) ||
    student.isPassed === 0
  ) {
    flags.push({
      type: "grade",
      label: "Điểm thấp",
      badgeClass: "risk-flag-red",
      detail:
        score !== null
          ? `ĐTB: ${score.toFixed(1)}/10`
          : pct !== null
          ? `ĐTB: ${pct}%`
          : "Chưa đạt chuẩn",
      severity: 3,
    });
  }

  // 2. Tỷ lệ nộp bài đúng hạn thấp (< 50% hoặc trễ >= 2 bài hoặc chưa nộp nhiều)
  const onTimeRate = Number(student.onTimeRate || 0);
  const lateCount = Number(student.lateSubmissions || 0);
  const subRate = Number(student.submissionRate || 0);
  if (onTimeRate < 50 || lateCount >= 2 || subRate < 50) {
    flags.push({
      type: "submission",
      label: "Nộp trễ nhiều",
      badgeClass: "risk-flag-orange",
      detail: `Đúng hạn: ${onTimeRate}% (${lateCount} bài trễ)`,
      severity: 2,
    });
  }

  // 3. Thời gian học ít (< 60 phút)
  const minutes = Number(student.totalTimeSpentMinutes || 0);
  if (minutes < 60) {
    flags.push({
      type: "engagement",
      label: "Ít tương tác",
      badgeClass: "risk-flag-amber",
      detail: `Thời gian học: ${Math.round(minutes)} phút`,
      severity: 1,
    });
  }

  return flags;
}

// ======================================================
// CLASS MANAGEMENT
// ======================================================

const CLASS_TABS = [
  ["overview", "Tổng quan"],
  ["attendance", "Điểm danh"],
  ["assignments", "Bài tập"],
  ["quiz", "Quiz & Kiến thức"],
  ["students", "Sinh viên"],
  ["grading", "Mô phỏng điểm"],
];

const CLASS_REPORTS = {
  attendance: { targetPage: "ATTENDANCE", title: "Tổng quan điểm danh" },
  assignments: { targetPage: "ASSIGNMENT", title: "Tổng quan bài tập" },
};
const QUIZ_REPORTS = {
  QUIZ: "Quiz & Câu hỏi",
  KNOWLEDGE_GAP: "Lỗ hổng kiến thức",
};



function ClassManagement() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeClassTab = CLASS_TABS.find(([key]) => key === searchParams.get("tab"))?.[0] || "overview";
  function setActiveClassTab(tab) {
    const next = new URLSearchParams(searchParams);
    if (tab === "overview") next.delete("tab");
    else next.set("tab", tab);
    setSearchParams(next, { replace: true });
  }
  const [riskSummary, setRiskSummary] = useState(null);
  const [quizPage, setQuizPage] = useState("QUIZ");
  const [quickFilter, setQuickFilter] = useState(null);
  const [detailFilterSelection, setDetailFilterSelection] = useState(null);
  const navigate =
    useNavigate();

  const { courseId } =
    useParams();
  const [studioOpen, setStudioOpen] = useState(false);


  // ====================================================
  // STATE
  // ====================================================

  const [
    teacher,
    setTeacher,
  ] = useState(null);


  const [
    course,
    setCourse,
  ] = useState(null);

  const [
    courses,
    setCourses,
  ] = useState([]);


  const [
    students,
    setStudents,
  ] = useState([]);


  const [
    loading,
    setLoading,
  ] = useState(true);


  const [
    error,
    setError,
  ] = useState("");


  const [
    searchTerm,
    setSearchTerm,
  ] = useState("");


  const [
    filter,
    setFilter,
  ] = useState("all");


  const [
    selectedStudent,
    setSelectedStudent,
  ] = useState(null);

  const [gradeDistributions, setGradeDistributions] = useState([]);
  const [gradeStartDate, setGradeStartDate] = useState("");
  const [gradeEndDate, setGradeEndDate] = useState("");
  const [gradeDistributionError, setGradeDistributionError] = useState("");
  const [selectedActivityKey, setSelectedActivityKey] = useState("OVERALL");
  const [engagementTrend, setEngagementTrend] = useState([]);

  const {
    cohort: effectiveCohort, setCohort: setSelectedCohort, options: cohortOptions,
    rows: cohortRows, loading: loadingCohorts,
  } = useCourseCohortFilter(courseId);
  const cohortCounts = new Map(cohortRows.map(row => [
    normalizeCohort(row.cohort ?? row.Cohort),
    row.studentCount ?? row.StudentCount ?? row.student_count,
  ]));
  const cohortLabel = formatCohortLabel(effectiveCohort);

  useEffect(() => {
    const controller = new AbortController();
    setGradeDistributions([]);
    setGradeDistributionError("");
    if (gradeStartDate && gradeEndDate && gradeStartDate > gradeEndDate) {
      setGradeDistributionError("Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.");
      return;
    }
    getCourseGradeDistribution(courseId, effectiveCohort, {
      startDate: gradeStartDate,
      endDate: gradeEndDate,
      signal: controller.signal,
    }).then(rows => {
      if (!controller.signal.aborted) setGradeDistributions(rows);
    }).catch(() => {
      if (!controller.signal.aborted) setGradeDistributionError("Không thể tải phân bố điểm.");
    });
    return () => controller.abort();
  }, [courseId, effectiveCohort, gradeStartDate, gradeEndDate]);

  // DW Course_Key tương ứng với môn học đang chọn
  const selectedCourseKey = useMemo(() => {
    const numId = Number(courseId);
    if (course?.courseKey && [course.courseId || course.id, course.courseKey].some((id) => Number(id) === numId)) {
      return Number(course.courseKey);
    }
    const fromCourses = courses.find((item) =>
      Number(item.Moodle_Course_ID) === numId || Number(item.Course_Key) === numId
    );
    if (fromCourses?.Course_Key) {
      return Number(fromCourses.Course_Key);
    }
    return null;
  }, [course, courses, courseId]);


  // ====================================================
  // 2. TẢI DỮ LIỆU LỚP HỌC THEO COURSE VÀ EFFECTIVE COHORT
  // ====================================================

  useEffect(() => {
    let cancelled = false;


    async function loadClass() {
      try {
        setLoading(true);

        setError("");


        // ==============================================
        // TEACHER ID
        // ==============================================

        const teacherId =
          getTeacherSession()?.teacherId;


        if (!teacherId) {
          throw new Error(
            "Không tìm thấy giảng viên đang đăng nhập."
          );
        }


        // ==============================================
        // COURSE ID
        // ==============================================

        const numericCourseId =
          Number(courseId);


        if (!numericCourseId) {
          throw new Error(
            "Mã khóa học không hợp lệ."
          );
        }

        console.log(`[ClassManagement] Tải dữ liệu Môn: ${numericCourseId}, Khóa: ${effectiveCohort}`);


        // ==============================================
        // CALL API ĐỒNG BỘ THEO COURSE + EFFECTIVE COHORT
        // ==============================================

        const [
          teacherData,
          teacherCourses,
          studentData,
          analyticsData,
          trendData,
          classDetails,
        ] = await Promise.all([
          getTeacher(
            teacherId
          ).catch(() => null),

          getTeacherCourses(
            teacherId
          ).catch(() => []),

          getCourseStudents(
            numericCourseId,
            effectiveCohort
          ),

          getCourseStudentAnalytics(
            numericCourseId,
            effectiveCohort
          ),

          getCourseEngagementTrend(
            numericCourseId,
            effectiveCohort
          ).catch((err) => {
            console.error("Lỗi tải xu hướng tương tác:", err);
            return [];
          }),
          getClassDetails(numericCourseId, effectiveCohort).catch(() => null),
        ]);


        if (cancelled) {
          return;
        }

        let allCourses = teacherCourses && Array.isArray(teacherCourses) ? [...teacherCourses] : [];

        let currentCourse = allCourses.find(
          (item) => Number(item.Moodle_Course_ID) === numericCourseId || Number(item.Course_Key) === numericCourseId
        );

        if (!currentCourse) {
          const detail = await getCourseDetails(numericCourseId).catch(() => null);
          if (detail) {
            currentCourse = detail;
            const alreadyExists = allCourses.some((c) => (detail.Moodle_Course_ID && Number(c.Moodle_Course_ID) === Number(detail.Moodle_Course_ID)) || (detail.Course_Key && Number(c.Course_Key) === Number(detail.Course_Key)));
            if (!alreadyExists) {
              allCourses.push(currentCourse);
            }
          }
        }

        if (allCourses.length > 0) {
          setCourses(allCourses);
        }

        setEngagementTrend(trendData || []);


        // ==============================================
        // TÌM MÔN GIẢNG VIÊN PHỤ TRÁCH
        // ==============================================

        if (!currentCourse) {
          throw new Error(
            "Không tìm thấy môn học hoặc giảng viên không phụ trách môn này."
          );
        }


        // ==============================================
        // TEACHER
        // ==============================================

        if (teacherData) {
          setTeacher(
            normalizeTeacher(
              teacherData
            )
          );
        }


        // ==============================================
        // MAP ANALYTICS
        //
        // User_Key -> analytics student
        // ==============================================

        const analyticsMap =
          new Map(
            analyticsData.map(
              (item) => [
                Number(
                  item.User_Key
                ),
                item,
              ]
            )
          );


        // ==============================================
        // NORMALIZE STUDENTS
        // ==============================================

        const overdueCounts = countOverdueAssignments(classDetails);
        const assessments = new Map((classDetails?.assessments ?? []).map(row => [String(row.studentId), row]));
        const normalizedStudents =
          studentData.map(
            (student) => {
              const assessment = assessments.get(String(student.Moodle_User_ID));
              const analytics =
                analyticsMap.get(
                  Number(
                    student.User_Key
                  )
                );


              // ========================================
              // ASSIGNMENTS
              // ========================================

              const totalAssignments =
                Number(
                  analytics
                    ?.Total_Assignments ||
                    0
                );


              const submittedAssignments =
                Number(
                  analytics
                    ?.Submitted_Assignments ||
                    0
                );


              const submissionRate =
                Number(
                  analytics
                    ?.Submission_Rate ||
                    0
                );


              const onTimeSubmissions =
                Number(
                  analytics
                    ?.On_Time_Submissions ||
                    0
                );


              const lateSubmissions =
                Number(
                  analytics
                    ?.Late_Submissions ||
                    0
                );


              const onTimeRate =
                Number(
                  analytics
                    ?.On_Time_Rate ||
                    0
                );


              const gradedSubmissions =
                Number(
                  analytics
                    ?.Graded_Submissions ||
                    0
                );


              // ========================================
              // RETURN STUDENT
              // ========================================

              return {
                id:
                  student.Moodle_User_ID,

                userKey:
                  student.User_Key,
                assessment: assessment?.assessment,
                overdueAssignments: assessment ? Number(assessment.overdueAssignments)
                  : overdueCounts ? (overdueCounts.get(String(student.Moodle_User_ID)) ?? 0) : null,

                moodleUserId:
                  student.Moodle_User_ID,

                studentCode:
                  student.Username ||
                  String(
                    student.Moodle_User_ID
                  ),

                fullName:
                  student.Full_Name ||
                  "",

                email:
                  student.Email ||
                  "",

                enrolmentStatus:
                  student.Enrolment_Status ||
                  "Active",


                // ======================================
                // ATTENDANCE
                //
                // Hiện tại backend chưa có dữ liệu
                // chuyên cần thật.
                // ======================================

                attendance:
  analytics?.Attendance_Rate === null ||
  analytics?.Attendance_Rate === undefined
    ? null
    : Number(
        analytics.Attendance_Rate
      ),

activeDays:
  Number(
    analytics?.Active_Days || 0
  ),

totalTrackedDays:
  Number(
    analytics?.Total_Tracked_Days || 0
  ),

                // ======================================
                // ASSIGNMENTS
                // ======================================

                totalAssignments,

                submittedAssignments,

                submissionRate,

                onTimeSubmissions,

                lateSubmissions,

                onTimeRate,

                gradedSubmissions,


                // ======================================
                // SCORE
                // ======================================

                averageScore:
                  assessment ? (assessment.averageScore == null ? null : Number(assessment.averageScore)) :
                  analytics
                    ?.Average_Grade ===
                    null ||
                  analytics
                    ?.Average_Grade ===
                    undefined
                    ? null
                    : Number(
                        analytics
                          .Average_Grade
                      ),


                averageGradePercentage:
                  analytics
                    ?.Average_Grade_Percentage ===
                    null ||
                  analytics
                    ?.Average_Grade_Percentage ===
                    undefined
                    ? null
                    : Number(
                        analytics
                          .Average_Grade_Percentage
                      ),


                // ======================================
                // LEARNING ACTIVITY
                // ======================================

                totalTimeSpentMinutes:
                  Number(
                    analytics
                      ?.Total_Time_Spent_Minutes ||
                      0
                  ),


                lastAccessTime:
                  analytics
                    ?.Last_Access_Time ||
                  null,


                isPassed:
                  analytics
                    ?.Is_Passed ??
                  null,
              };
            }
          );


        // ==============================================
        // ĐIỂM TB CẢ LỚP
        // ==============================================

        const validScores =
          normalizedStudents
            .map(
              (student) =>
                student.averageScore
            )
            .filter(
              (score) =>
                score !== null &&
                score !== undefined &&
                Number.isFinite(
                  Number(score)
                )
            )
            .map(Number);


        const averageScore =
          validScores.length > 0
            ? validScores.reduce(
                (
                  total,
                  score
                ) =>
                  total +
                  score,
                0
              ) /
              validScores.length
            : null;


        // ==============================================
        // TỶ LỆ NỘP BÀI CẢ LỚP
        // ==============================================

        const totalAssignmentsExpected =
          normalizedStudents.reduce(
            (
              total,
              student
            ) =>
              total +
              Number(
                student.totalAssignments ||
                  0
              ),
            0
          );


        const totalSubmittedAssignments =
          normalizedStudents.reduce(
            (
              total,
              student
            ) =>
              total +
              Number(
                student.submittedAssignments ||
                  0
              ),
            0
          );


        const submissionRate =
          totalAssignmentsExpected > 0
            ? Number(
                (
                  (totalSubmittedAssignments / totalAssignmentsExpected) *
                  100
                ).toFixed(2)
              )
            : null;


        // ==============================================
        // TỶ LỆ NỘP ĐÚNG HẠN
        // ==============================================

        const totalOnTime =
          normalizedStudents.reduce(
            (
              total,
              student
            ) =>
              total +
              Number(
                student.onTimeSubmissions ||
                  0
              ),
            0
          );


        const onTimeRate =
          totalSubmittedAssignments >
          0
            ? Math.round(
                (
                  totalOnTime /
                  totalSubmittedAssignments
                ) *
                  100
              )
            : 0;
        // ==============================================
// TỶ LỆ CHUYÊN CẦN CẢ LỚP
// ==============================================

const validAttendances =
  normalizedStudents
    .map(
      (student) =>
        student.attendance
    )
    .filter(
      (attendance) =>
        attendance !== null &&
        attendance !== undefined &&
        Number.isFinite(
          Number(attendance)
        )
    )
    .map(Number);


const averageAttendance =
  validAttendances.length > 0
    ? validAttendances.reduce(
        (
          total,
          attendance
        ) =>
          total + attendance,
        0
      ) /
      validAttendances.length
    : null;

        // ==============================================
        // COURSE
        // ==============================================

        setCourse({
          id:
            currentCourse.Moodle_Course_ID,

          courseId:
            currentCourse.Moodle_Course_ID,

          courseKey:
            currentCourse.Course_Key,

          code:
            currentCourse.Course_Code ||
            "",

          title:
            currentCourse.Course_Name ||
            "Chưa có tên môn",

          name:
            currentCourse.Course_Name ||
            "Chưa có tên môn",

          category:
            currentCourse.Category_Name ||
            "",

          startDate:
            currentCourse.Start_Date,

          endDate:
            currentCourse.End_Date,

          studentCount:
            normalizedStudents.length,

          submissionRate,

          onTimeRate,

          averageScore:
            averageScore === null
              ? null
              : Number(
                  averageScore.toFixed(
                    2
                  )
                ),

          // Chưa có attendance thật
          attendance:
  averageAttendance === null
    ? null
    : Number(
        averageAttendance.toFixed(2)
      ),

          color:
            "#6f9638",
        });


        // ==============================================
        // STUDENTS
        // ==============================================

        setStudents(
          normalizedStudents
        );

      } catch (err) {
        console.error(
          "Lỗi tải lớp:",
          err
        );


        if (!cancelled) {
          setError(
            err.message ||
              "Không thể tải dữ liệu lớp học."
          );
        }

      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }


    loadClass();


    return () => {
      cancelled = true;
    };

  }, [courseId, effectiveCohort]);


  // ====================================================
  // STUDENT STATUS
  // ====================================================

  const getStatus = (
    student
  ) => {
    return getStudentAssessment(
      student
    ).key;
  };


  // ====================================================
  // FILTERED STUDENTS
  // ====================================================

  const filteredStudents =
    useMemo(() => {
      const keyword = normalizeSearch(searchTerm);


      return students.filter(
        (student) => {
          // ============================================
          // SEARCH
          // ============================================

          const matchesSearch =
            !keyword ||
            matchesStudent(student, keyword) ||
            normalizeSearch(student.email).includes(keyword);


          // ============================================
          // STATUS FILTER
          // ============================================

          const status =
            getStatus(
              student
            );


          const matchesFilter =
            filter === "all" ||
            filter === status;


          return (
            matchesSearch &&
            matchesFilter
          );
        }
      );

    }, [
      students,
      searchTerm,
      filter,
    ]);


  // ====================================================
  // RISK STUDENTS (DANH SÁCH CẦN CHÚ Ý)
  // ====================================================

  const _riskStudents = useMemo(() => {
    return students
      .map((s) => ({
        student: s,
        flags: getStudentRiskFlags(s),
      }))
      .filter((item) => item.flags.length > 0)
      .sort((a, b) => {
        const maxSevA = Math.max(...a.flags.map((f) => f.severity));
        const maxSevB = Math.max(...b.flags.map((f) => f.severity));
        if (maxSevB !== maxSevA) return maxSevB - maxSevA;
        if (b.flags.length !== a.flags.length) return b.flags.length - a.flags.length;
        return (a.student.averageScore ?? 10) - (b.student.averageScore ?? 10);
      });
  }, [students]);

  const currentDistribution = useMemo(() => {
    if (!gradeDistributions || gradeDistributions.length === 0) return null;
    return (
      gradeDistributions.find(
        (a) => String(a.Activity_Key) === String(selectedActivityKey)
      ) || gradeDistributions[0]
    );
  }, [gradeDistributions, selectedActivityKey]);
  const overallDistribution = gradeDistributions.find(item => item.Activity_Key === "OVERALL");
  const isOverallDistribution = currentDistribution?.Activity_Key === "OVERALL";
  const distributionUnit = isOverallDistribution ? "sinh viên" : "lượt điểm";

  // ====================================================
  // COUNTERS

  // ====================================================

  const riskCount =
    students.filter(
      (student) =>
        getStatus(
          student
        ) === "risk"
    ).length;


  const warningCount =
    students.filter(
      (student) =>
        getStatus(
          student
        ) === "warning"
    ).length;


  const goodCount =
    students.filter(
      (student) =>
        getStatus(
          student
        ) === "good"
    ).length;


  // ====================================================
  // VIEW STUDENT
  // ====================================================

  const isOverview = activeClassTab === "overview";
  const detailScope = `${courseId}:${effectiveCohort}`;
  const initialStatus = quickFilter?.scope === detailScope && quickFilter.tab === activeClassTab ? "overdue" : "";
  function switchClassTab(tab) {
    setQuickFilter(null);
    setActiveClassTab(tab);
  }
  function showOverdue(tab) {
    if (tab === "quiz") setQuizPage("QUIZ");
    setQuickFilter({ scope: detailScope, tab });
    setActiveClassTab(tab);
  }
  const report = activeClassTab === "quiz"
    ? { targetPage: quizPage, title: QUIZ_REPORTS[quizPage] }
    : CLASS_REPORTS[activeClassTab];
  const reportFilterScope = report ? `${detailScope}:${report.targetPage}` : "";
  const classDetailFilters = useMemo(() => reportFilterScope ? buildClassReportFilters(activeClassTab, quizPage,
    detailFilterSelection?.scope === reportFilterScope ? detailFilterSelection : null) : null,
    [activeClassTab, quizPage, reportFilterScope, detailFilterSelection]);

  const handleViewStudent = (
    student
  ) => {
    setSelectedStudent(
      student
    );
  };


  // ====================================================
  // LOADING
  // ====================================================

  if (loading && !course) {
    return <LoadingScreen title="Quản lý lớp" />;
  }


  // ====================================================
  // ERROR
  // ====================================================

  if (
    error ||
    !teacher ||
    !course
  ) {
    return (
      <div className="class-loading">

        <h2>
          Không thể tải lớp học
        </h2>


        <p>
          {error ||
            "Không tìm thấy dữ liệu lớp học."}
        </p>


        <button
          type="button"
          onClick={() =>
            navigate(
              "/khoa-hoc"
            )
          }
        >
          Quay lại khóa học
        </button>

      </div>
    );
  }


  // ====================================================
  // PAGE
  // ====================================================

  return (
    <div className="class-page">

      {/* ================================================
          BACKGROUND
      ================================================= */}

      <div className="class-bg-grid" />

      <div className="class-bg-orb one" />

      <div className="class-bg-orb two" />


      {/* ================================================
          HEADER / SIDEBAR
      ================================================= */}

      <Header
        teacher={
          teacher
        }
      />

      <Sidebar />


      {/* ================================================
          CONTENT
      ================================================= */}

      <main className="class-content">


        {/* ==============================================
            HERO
        ============================================== */}

        <section className="class-hero">

          <div className="class-hero-main">

            <div className="class-hero-code">
              {course.code ||
                "DLU"}
            </div>


            <div>

              <div className="class-breadcrumb">

                <button
                  type="button"
                  onClick={() =>
                    navigate(
                      "/khoa-hoc"
                    )
                  }
                >
                  Khóa học
                </button>


                <span>
                  /
                </span>


                <strong>
                  {course.title}
                </strong>

              </div>


              <span className="class-hero-kicker">
                PHÂN TÍCH LỚP HỌC
              </span>


              <h1>
                {course.title}
              </h1>


              <p>
                Theo dõi sinh viên,
                tiến độ nộp bài và
                kết quả học tập của lớp.
              </p>

              <div className="class-hero-cohort-note">
                Đang xem dữ liệu <strong>{cohortLabel}</strong>
              </div>

            </div>

          </div>


          <div className="class-hero-actions">

            {courses && courses.length > 0 && (
              <div className="course-selector">
                <span className="cohort-selector-label">
                  Môn học đang xem
                </span>

                <div className="cohort-select-wrap">
                  <select
                    className="cohort-select course-select"
                    value={course?.courseId || courseId}
                    onChange={(event) => {
                      const nextCourseId = event.target.value;
                      if (nextCourseId && String(nextCourseId) !== String(courseId)) {
                        setSelectedCohort("ALL");
                        setQuickFilter(null);
                        setSearchTerm("");
                        setFilter("all");
                        navigate(`/quan-ly-lop/${nextCourseId}`);
                      }
                    }}
                    aria-label="Chọn môn học"
                  >
                    {courses.map((item, idx) => (
                      <option
                        key={`course-${item.Moodle_Course_ID || item.Course_Key || idx}-${idx}`}
                        value={item.Moodle_Course_ID}
                      >
                        {item.Course_Name || item.Course_Code || `Môn ${item.Moodle_Course_ID}`}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <div className="cohort-selector">
              <span className="cohort-selector-label">
                Khóa đang xem
              </span>

              <div className="cohort-select-wrap">
                <select
                  className="cohort-select"
                  value={effectiveCohort}
                  onChange={(event) => {
                    const cohort = event.target.value;
                    setSelectedCohort(cohort);
                    setQuickFilter(null);

                    // Reset các bộ lọc UI khi chuyển khóa.
                    setSearchTerm("");
                    setFilter("all");
                    setSelectedStudent(null);
                    setSelectedActivityKey("OVERALL");
                  }}
                  aria-label="Chọn khóa sinh viên"
                  disabled={loadingCohorts || cohortOptions.length <= 1}
                >
                  {cohortOptions.map(({ value, label }) => (
                    <option key={value} value={value}>
                      {label}{cohortCounts.get(value) != null ? ` (${cohortCounts.get(value)} SV)` : ""}
                    </option>
                  ))}
                </select>

                <span className="cohort-current-badge">
                  {cohortLabel}
                </span>
              </div>
            </div>


          </div>

        </section>


        {/* ==============================================
            KPI ĐẦU TRANG
        ============================================== */}

        <ClassStats
          studentCount={
            students.length
          }

          attendance={
            course.attendance
          }

          submissionRate={
            course.submissionRate
          }

          averageScore={
            course.averageScore
          }
        />

        {/* ==============================================
            TỔNG QUAN LỚP HỌC (POWER BI COURSE OVERVIEW)
        ============================================== */}
        <div className="class-report-tabs" role="tablist" aria-label="Các mục quản lý lớp">
          {CLASS_TABS.map(([key, label], index) => (
            <Fragment key={key}>
            {key === "grading" && <button type="button" aria-haspopup="dialog" onClick={() => setStudioOpen(true)}>AI Studio</button>}
            <button
              type="button"
              role="tab"
              id={`class-report-tab-${key}`}
              key={key}
              aria-selected={activeClassTab === key}
              aria-controls="class-report-panel"
              tabIndex={activeClassTab === key ? 0 : -1}
              onClick={() => {
                if (key !== activeClassTab) switchClassTab(key);
              }}
              onKeyDown={event => {
                const offset = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
                if (!offset && event.key !== "Home" && event.key !== "End") return;
                event.preventDefault();
                const next = event.key === "Home" ? 0 : event.key === "End" ? CLASS_TABS.length - 1
                  : (index + offset + CLASS_TABS.length) % CLASS_TABS.length;
                const [nextKey] = CLASS_TABS[next];
                if (nextKey !== activeClassTab) switchClassTab(nextKey);
                document.getElementById(`class-report-tab-${nextKey}`)?.focus();
              }}
            >
              {label}
            </button>
            </Fragment>
          ))}
        </div>

        <div role="tabpanel" id="class-report-panel" aria-labelledby={`class-report-tab-${activeClassTab}`}>
          {activeClassTab === "grading" && (
            <Suspense fallback={<p className="teacher-route-loading" role="status">Đang tải bảng điểm…</p>}>
              <Grading key={courseId} embedded cohort={effectiveCohort} />
            </Suspense>
          )}
          {activeClassTab === "quiz" && (
            <label className="class-report-picker">
              Báo cáo
              <select value={quizPage} onChange={event => {
                setQuickFilter(null);
                setQuizPage(event.target.value);
              }}>
                {Object.entries(QUIZ_REPORTS).map(([key, label]) => (
                  <option key={key} value={key}>{label}</option>
                ))}
              </select>
            </label>
          )}

          {(isOverview || report) && (
            <Suspense fallback={<p className="teacher-route-loading" role="status">Đang tải báo cáo…</p>}>
              <PowerBIClassReport
                key={courseId}
                courseKey={selectedCourseKey}
                courseTitle={course.title}
                cohort={effectiveCohort}
                classDetailFilters={classDetailFilters}
                hasSimulatedMetrics={Number(courseId) === 12901}
                {...report}
              />
            </Suspense>
          )}

          {report && !loading && (
            <ClassDetails key={`${detailScope}:${activeClassTab}:${activeClassTab === "quiz" ? quizPage : ""}`}
              tab={activeClassTab} courseId={courseId} cohort={effectiveCohort}
              quizPage={quizPage} initialStatus={initialStatus}
              reportFilterScope={reportFilterScope} onReportFiltersChange={setDetailFilterSelection}
              students={students} onViewStudent={handleViewStudent} />
          )}

          {isOverview && (
            <div className="class-overview-groups">
              <section className="class-overview-group class-overview-shortcuts">
                <h2>Cần xem ngay</h2>
                <div className="class-result-toolbar">
                  <button type="button" className="class-record-action" onClick={() => showOverdue("assignments")}>
                    Bài quá hạn chưa nộp
                  </button>
                  <button type="button" className="class-record-action" onClick={() => showOverdue("quiz")}>
                    Quiz quá hạn chưa làm
                  </button>
                  <button type="button" className="class-record-action"
                    onClick={() => document.getElementById("class-risk-heading")?.focus()}>
                    Sinh viên cần chú ý
                  </button>
                </div>
              </section>
              <section className="class-overview-group">
                <h2>Tình hình học tập của lớp</h2>
                <div className="class-learning-actions">
                  <AiAssistantWidget courseId={courseId} cohort={effectiveCohort}
                    courseName={course.name} courseCode={course.code}
                    analysisSummary={(
                <div className="class-record-scroll">
                  <table className="class-record-table class-learning-table" aria-label="Tóm tắt tình hình học tập">
                    <thead><tr><th scope="col">Nội dung</th><th scope="col">Số liệu</th></tr></thead>
                    <tbody>
                      <tr>
                        <th scope="row">Kết quả học tập</th>
                        <td>{overallDistribution?.Total_Graded > 0 ? (
                          <ul className="class-learning-metrics">
                            <li><strong>{overallDistribution.Total_Graded} SV</strong><span>Có điểm</span></li>
                            <li><strong>{Number(overallDistribution.Average_Grade).toLocaleString("vi-VN", { maximumFractionDigits: 2 })}/10</strong><span>Điểm trung bình</span></li>
                            <li><strong>{overallDistribution.Under_5 ?? 0} SV</strong><span>Dưới 5 điểm</span></li>
                            {(gradeStartDate || gradeEndDate) &&
                              <li><strong>{gradeStartDate || "…"} – {gradeEndDate || "…"}</strong><span>Ngày chấm</span></li>}
                          </ul>
                        ) : "Chưa có điểm trong phạm vi đang xem."}</td>
                      </tr>
                      <tr>
                        <th scope="row">Tương tác LMS</th>
                        <td>{engagementTrend.length > 0 ? (
                          <ul className="class-learning-metrics">{engagementTrend.slice(-4).map(week => <li key={week.weekLabel}>
                            <strong>{week.activeStudents} SV · {week.avgHoursPerStudent} giờ/SV</strong>
                            <span>{week.weekLabel}</span>
                          </li>)}</ul>
                        ) : "Chưa có dữ liệu theo tuần."}</td>
                      </tr>
                      <SubmissionBehaviorSection courseId={courseId} cohort={effectiveCohort} summaryOnly />
                    </tbody>
                  </table>
                </div>
                    )}
                    renderFilters={resetResult => (
                      <div className="class-learning-filters" role="group" aria-label="Bộ lọc phân bố điểm">
                        <label>Bài đánh giá
                          <select value={selectedActivityKey} disabled={!gradeDistributions.length}
                            onChange={event => { resetResult(); setSelectedActivityKey(event.target.value); }}>
                            {gradeDistributions.map(activity => (
                              <option key={activity.Activity_Key} value={activity.Activity_Key}>{activity.Activity_Name}</option>
                            ))}
                          </select>
                        </label>
                        <label>Từ ngày chấm <input type="date" value={gradeStartDate}
                          onChange={event => { resetResult(); setGradeStartDate(event.target.value); }} /></label>
                        <label>Đến ngày chấm <input type="date" value={gradeEndDate}
                          onChange={event => { resetResult(); setGradeEndDate(event.target.value); }} /></label>
                      </div>
                    )}
                    defaultResult={(
        <section className="histogram-section" aria-label="Phân bố điểm">
          {gradeDistributionError && <p role="alert">{gradeDistributionError}</p>}

          {currentDistribution ? (
            <div className="histogram-body">
              {/* Bars */}
              <div className="histogram-bars">
                {[
                  {
                    key: "Under_5",
                    label: "0 - 4.9 điểm (Yếu / Chưa đạt)",
                    count: Number(currentDistribution.Under_5 || 0),
                    color: "#dc2626",
                  },
                  {
                    key: "Range_5_To_7",
                    label: "5.0 - 6.9 điểm (Trung bình)",
                    count: Number(currentDistribution.Range_5_To_7 || 0),
                    color: "#e66d1e",
                  },
                  {
                    key: "Range_7_To_85",
                    label: "7.0 - 8.4 điểm (Khá)",
                    count: Number(currentDistribution.Range_7_To_85 || 0),
                    color: "#65c777",
                  },
                  {
                    key: "Range_85_To_10",
                    label: "8.5 - 10.0 điểm (Giỏi / Xuất sắc)",
                    count: Number(currentDistribution.Range_85_To_10 || 0),
                    color: "#37883e",
                  },
                ].map((range) => {
                  const totalGraded =
                    Number(currentDistribution.Total_Graded || 0) || 1;
                  const pct = Math.round((range.count / totalGraded) * 100);

                  return (
                    <div key={range.key} className="analytics-bar-item">
                      <div className="analytics-bar-meta">
                        <span
                          style={{
                            fontWeight: 600,
                            fontSize: "12px",
                            color: "#1f2937",
                          }}
                        >
                          {range.label}
                        </span>
                        <span
                          style={{
                            color: range.color,
                            fontWeight: 700,
                            fontSize: "12px",
                          }}
                        >
                          {range.count} {distributionUnit} ({pct}%)
                        </span>
                      </div>
                      <div className="analytics-track">
                        <div
                          className="analytics-fill"
                          style={{
                            width: `${pct}%`,
                            background: range.color,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Stats Card */}
              <div className="histogram-stat-cards">
                <div className="histogram-stat-card">
                  <span>Điểm trung bình</span>
                  <strong style={{ color: "#37883e" }}>
                    {currentDistribution.Average_Grade !== null &&
                    currentDistribution.Average_Grade !== undefined
                      ? `${Number(currentDistribution.Average_Grade).toFixed(1)}/10`
                      : "—"}
                  </strong>
                </div>

                <div className="histogram-stat-card">
                  <span>{isOverallDistribution ? "Sinh viên có điểm" : "Tổng lượt đã chấm"}</span>
                  <strong>{currentDistribution.Total_Graded || 0} {distributionUnit}</strong>
                </div>

                <div className="histogram-stat-card">
                  <span>Điểm cao nhất</span>
                  <strong style={{ color: "#2563eb" }}>
                    {currentDistribution.Max_Grade !== null &&
                    currentDistribution.Max_Grade !== undefined
                      ? `${Number(currentDistribution.Max_Grade).toFixed(1)}/10`
                      : "—"}
                  </strong>
                </div>

                <div className="histogram-stat-card">
                  <span>Điểm thấp nhất</span>
                  <strong
                    style={{
                      color:
                        Number(currentDistribution.Min_Grade) < 5
                          ? "#dc2626"
                          : "#66736b",
                    }}
                  >
                    {currentDistribution.Min_Grade !== null &&
                    currentDistribution.Min_Grade !== undefined
                      ? `${Number(currentDistribution.Min_Grade).toFixed(1)}/10`
                      : "—"}
                  </strong>
                </div>
              </div>

            </div>
          ) : (
            <div
              style={{
                padding: "24px",
                textAlign: "center",
                color: "#66736b",
                fontSize: "12px",
              }}
            >
              Chưa có dữ liệu phân bố điểm cho bài kiểm tra này.
            </div>
          )}
        </section>
                    )} />
                </div>
              </section>

              <section className="class-overview-group">
                <h2 id="class-risk-heading" tabIndex={-1}>
                  Theo dõi rủi ro sinh viên
                  {riskSummary?.courseId === courseId && riskSummary?.cohort === effectiveCohort &&
                    <span className="class-overview-risk-count">{riskSummary.count} sinh viên cần theo dõi hoặc hỗ trợ</span>}
                </h2>
                <EarlyWarningRiskSection key={`${courseId}:${effectiveCohort}`} courseId={courseId}
                  cohort={effectiveCohort} classStudents={students}
                  onSelectStudent={handleViewStudent} onRiskSummary={setRiskSummary} />
              </section>
            </div>
          )}

          {activeClassTab === "assignments" && (
            <details className="class-record-drilldown">
              <summary>Chi tiết hành vi nộp bài</summary>
              <SubmissionBehaviorSection courseId={courseId} cohort={effectiveCohort} />
            </details>
          )}

          {activeClassTab === "students" && <>
        {/* ==============================================
            STUDENT PANEL
        ============================================== */}

        {!loading && <ClassDetails key={`${courseId}:${effectiveCohort}:students`}
          tab="students" courseId={courseId} cohort={effectiveCohort}
          students={students} candidates={filteredStudents} onViewStudent={handleViewStudent}
          hasStudentFilters={Boolean(searchTerm || filter !== "all")}
          onResetStudentFilters={() => { setSearchTerm(""); setFilter("all"); }}
          renderStudentReport={student => student.userKey != null || student.username
            ? <PowerBIClassReport courseKey={selectedCourseKey} courseTitle={course.title} cohort={effectiveCohort}
                targetPage="STUDENT_360" title={student.fullName}
                userKey={student.userKey} username={student.username || student.studentCode}
                hasSimulatedMetrics={Number(courseId) === 12901} />
            : <p role="status">Sinh viên này chưa có mã định danh để mở báo cáo Power BI.</p>}>
          <div className="student-toolbar">


            {/* ==========================================
                TABS
            ========================================== */}

            <div className="student-tabs">


              {/* ALL */}

              <button
                type="button"
                className={
                  filter === "all"
                    ? "student-tab active"
                    : "student-tab"
                }
                onClick={() =>
                  setFilter(
                    "all"
                  )
                }
              >

                <Users
                  size={14}
                />

                Tất cả

                <span>
                  {
                    students.length
                  }
                </span>

              </button>


              {/* GOOD */}

              <button
                type="button"
                className={
                  filter === "good"
                    ? "student-tab active"
                    : "student-tab"
                }
                onClick={() =>
                  setFilter(
                    "good"
                  )
                }
              >

                <UserCheck
                  size={14}
                />

                Ổn định

                <span>
                  {
                    goodCount
                  }
                </span>

              </button>


              {/* WARNING */}

              <button
                type="button"
                className={
                  filter === "warning"
                    ? "student-tab active warning"
                    : "student-tab"
                }
                onClick={() =>
                  setFilter(
                    "warning"
                  )
                }
              >

                Theo dõi

                <span>
                  {
                    warningCount
                  }
                </span>

              </button>


              {/* RISK */}

              <button
                type="button"
                className={
                  filter === "risk"
                    ? "student-tab active risk"
                    : "student-tab"
                }
                onClick={() =>
                  setFilter(
                    "risk"
                  )
                }
              >

                <AlertTriangle
                  size={14}
                />

                Cần chú ý

                <span>
                  {
                    riskCount
                  }
                </span>

              </button>

            </div>


            {/* ==========================================
                SEARCH / FILTER
            ========================================== */}

            <div className="student-tools">

              <div className="student-search">

                <Search
                  size={17}
                />


                <input
                  type="search"
                  aria-label="Tìm theo tên hoặc mã sinh viên"
                  value={
                    searchTerm
                  }
                  onChange={(
                    event
                  ) =>
                    setSearchTerm(
                      event
                        .target
                        .value
                    )
                  }
                  placeholder="Tìm MSSV hoặc tên sinh viên..."
                />

              </div>




            </div>

          </div>


        </ClassDetails>}


          </>}
        </div>
      </main>


      {/* ================================================
          STUDENT ANALYTICS DRAWER
      ================================================= */}

     {studioOpen && (
       <Suspense fallback={<p className="teacher-route-loading" role="status">Đang tải AI Studio…</p>}>
         <AiDashboardStudioModal isOpen onClose={() => setStudioOpen(false)}
           initialMoodleCourseId={course?.courseId || courseId} />
       </Suspense>
     )}
     <StudentAnalyticsPanel
  student={selectedStudent}
  classAverageScore={course.averageScore}
  open={Boolean(selectedStudent)}
  onClose={() =>
    setSelectedStudent(null)
  }
/>


    </div>
  );
}


export default ClassManagement;
