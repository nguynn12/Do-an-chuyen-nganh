import { useOutletContext, useSearchParams } from "react-router-dom";
import { StudentLoadState } from "../components/DataLoadError";
import PowerBIEmbed from "../components/PowerBIEmbed";
import StudentPageHeading from "../components/StudentPageHeading";
import StudentSectionPage from "../components/StudentSectionPage";
import { buildStudentAnalyticsUrl, studentPowerBiVerified } from "../services/powerbiConfig";
import { getStudentMoodleId, getStudentUsername } from "../services/studentAuth";

export default function StudentAnalytics() {
  const { courses } = useOutletContext();
  const [searchParams, setSearchParams] = useSearchParams();
  const enrolled = (courses.data ?? []).filter((course) => Number.isSafeInteger(course.id) && course.id > 0);
  const selected = enrolled.find((course) => String(course.id) === searchParams.get("mon"))
    ?? enrolled.find((course) => course.submittedCount > 0 && course.totalEngagementHours > 0)
    ?? enrolled.find((course) => course.submittedCount > 0 || course.totalEngagementHours > 0)
    ?? enrolled[0];

  const reportUrl = selected && buildStudentAnalyticsUrl({
    moodleUserId: getStudentMoodleId(),
    username: getStudentUsername(),
    courseId: selected.id,
  });

  return (
    <StudentSectionPage section="analysis">
      <StudentPageHeading section="analysis" title="Báo cáo Power BI" />
      {studentPowerBiVerified && courses.loading ? (
        <StudentLoadState title="Đang tải học phần" />
      ) : studentPowerBiVerified && courses.error ? (
        <StudentLoadState state="error" title="Chưa tải được học phần" onRetry={courses.retry} />
      ) : studentPowerBiVerified && !selected ? (
        <StudentLoadState state="empty" title="Chưa có học phần ghi danh" />
      ) : (
        <>
          {studentPowerBiVerified && (
            <label className="pbi-course-select">
              Học phần
              <select value={selected.id} onChange={(event) => setSearchParams({ mon: event.target.value }, { replace: true })}>
                {enrolled.map((course) => <option key={course.id} value={course.id}>{course.name}</option>)}
              </select>
            </label>
          )}
          <PowerBIEmbed title="Phân tích học tập" reportUrl={reportUrl} inline />
        </>
      )}
    </StudentSectionPage>
  );
}
