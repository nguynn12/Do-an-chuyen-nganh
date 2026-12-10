import { useEffect, useState } from "react";
import { getCourseCohorts } from "../services/teacherApi";
import { getCourseCohortOptions } from "../utils/cohorts";

const allOptions = getCourseCohortOptions([]);

export default function useCourseCohortFilter(courseId) {
  const [result, setResult] = useState(null);
  const [selection, setSelection] = useState(null);

  useEffect(() => {
    if (!courseId) return;
    const controller = new AbortController();

    getCourseCohorts(courseId, controller.signal)
      .then((rows) => {
        if (!controller.signal.aborted) {
          setResult({ courseId, options: getCourseCohortOptions(rows), rows });
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ courseId, options: allOptions });
      });

    return () => controller.abort();
  }, [courseId]);

  const currentResult = result?.courseId === courseId ? result : null;
  const options = currentResult?.options ?? allOptions;
  const cohort = selection && selection.courseId === courseId
    && options.some(({ value }) => value === selection.cohort)
    ? selection.cohort
    : "ALL";

  const setCohort = (value) => setSelection({ courseId, cohort: value });
  return { cohort, setCohort, options, rows: currentResult?.rows ?? [], loading: Boolean(courseId && !currentResult) };
}
