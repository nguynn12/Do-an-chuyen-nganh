import { useEffect, useRef } from "react";
import { ChevronRight, Search } from "lucide-react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import "../styles/StudentNavigation.css";

const initialCount = 6;

function formatMetric(value, unit) {
  return value != null && value !== "" && Number.isFinite(Number(value)) ? `${value}${unit}` : "—";
}

export default function StudentOverviewCourses({ courses }) {
  const section = useRef(null);
  const { hash, search } = useLocation();
  const [params, setParams] = useSearchParams();
  const query = params.get("mon") || "";
  const term = query.trim().toLocaleLowerCase("vi");
  const expanded = params.get("tat-ca-mon") === "1";
  const filtered = term ? courses.filter((course) =>
    [course.name, course.shortName].some((part) => part?.toLocaleLowerCase("vi").includes(term))
  ) : courses;
  const visible = expanded ? filtered : filtered.slice(0, initialCount);

  useEffect(() => {
    if (hash === "#hoc-phan") section.current?.scrollIntoView({ block: "start" });
  }, [hash]);

  function updateParam(name, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    setParams(next, { replace: true, preventScrollReset: true });
  }

  return (
    <section ref={section} id="hoc-phan" className="student-overview-courses" aria-labelledby="student-overview-courses-title">
      <div className="student-course-list-header">
        <h2 id="student-overview-courses-title">Học phần của tôi <span>{courses.length}</span></h2>
        <Link className="student-course-report" to="/khoa-hoc?tab=du-bao">Dự báo nỗ lực toàn kỳ</Link>
      </div>
      {courses.length > 0 && (
        <label className="student-course-search">
          <Search size={17} aria-hidden="true" />
          <input
            type="search"
            aria-label="Tìm theo tên hoặc mã học phần"
            placeholder="Tìm theo tên hoặc mã học phần"
            value={query}
            onChange={(event) => updateParam("mon", event.target.value)}
          />
        </label>
      )}
      {visible.length === 0 ? (
        <p className="student-course-empty">{term ? "Không tìm thấy học phần phù hợp." : "Chưa có học phần được ghi nhận."}</p>
      ) : (
        <ul className="student-course-rows">
          {visible.map((course) => (
            <li key={course.id}>
              <Link to={`/khoa-hoc/${course.id}`} state={{ overviewSearch: search }} className="student-course-row">
                <span className="student-course-name">
                  {course.shortName && <small>{course.shortName}</small>}
                  <strong>{course.name}</strong>
                </span>
                <span className="student-course-row-stat">
                  <small>Điểm TB</small><strong>{formatMetric(course.averageGrade, "/10")}</strong>
                </span>
                <span className="student-course-row-stat">
                  <small>Tiến độ</small><strong>{formatMetric(course.progress, "%")}</strong>
                </span>
                <ChevronRight size={16} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {filtered.length > initialCount && (
        <div className="student-course-list-footer">
          <button type="button" aria-expanded={expanded} onClick={() => updateParam("tat-ca-mon", expanded ? "" : "1")}>
            {expanded ? "Thu gọn danh sách" : `Xem thêm ${filtered.length - visible.length} học phần`}
          </button>
        </div>
      )}
    </section>
  );
}
