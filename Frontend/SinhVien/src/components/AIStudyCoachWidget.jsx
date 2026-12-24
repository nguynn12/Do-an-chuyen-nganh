import { useEffect, useState } from "react";
import { fetchStudentStudyCoach } from "../services/aiApiClient";
import { StudentLoadState } from "./DataLoadError";

export default function AIStudyCoachWidget({ courseKey }) {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetchStudentStudyCoach(courseKey, controller.signal).then(
      (response) => {
        if (!controller.signal.aborted) setResult({ courseKey, attempt, data: response.data });
      },
      (error) => {
        if (!controller.signal.aborted) setResult({ courseKey, attempt, error });
      },
    );
    return () => controller.abort();
  }, [courseKey, attempt]);

  if (!result || result.courseKey !== courseKey || result.attempt !== attempt) {
    return <StudentLoadState title="Đang phân tích tiến độ học tập" />;
  }
  if (result.error) {
    return (
      <StudentLoadState state="error" title="Chưa tạo được nhận xét" onRetry={() => setAttempt(attempt + 1)}>
        {result.error.message}
      </StudentLoadState>
    );
  }

  const data = result.data;
  if (!data) return <StudentLoadState state="empty" title="Chưa có dữ liệu để nhận xét" />;
  return (
    <section className="student-coach">
      <div className="student-coach-heading">
        <div><h2>Nhận xét học tập</h2><p>{data.source === "groq" ? "Nhận xét từ Groq AI" : "Nhận xét theo dữ liệu LMS · AI hiện chưa khả dụng"}</p></div>
      </div>
      <p>{data.summary}</p>
      {data.knowledgeGap && <><h3>Nội dung cần ôn</h3><p>{data.knowledgeGap}</p></>}
      {Array.isArray(data.actionItems) && data.actionItems.length > 0 && (
        <><h3>Việc có thể làm</h3><ul>{data.actionItems.map((item, index) => <li key={index}>{item}</li>)}</ul></>
      )}
      <button type="button" className="dlu-retry-btn" onClick={() => setAttempt(attempt + 1)}>Cập nhật nhận xét</button>
    </section>
  );
}
