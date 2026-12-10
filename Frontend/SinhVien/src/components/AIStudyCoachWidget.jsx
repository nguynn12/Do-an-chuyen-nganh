import { useEffect, useState } from "react";
import { useAIKey } from "../context/useAIKey";
import { fetchStudentStudyCoach } from "../services/aiApiClient";
import { StudentLoadState } from "./DataLoadError";

export default function AIStudyCoachWidget({ courseKey }) {
  const { apiKey, isConfigured, setIsModalOpen } = useAIKey();
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!isConfigured) return;
    const controller = new AbortController();
    fetchStudentStudyCoach(courseKey, controller.signal).then(
      (response) => {
        if (!controller.signal.aborted) setResult({ apiKey, courseKey, attempt, data: response.data });
      },
      (error) => {
        if (!controller.signal.aborted) setResult({ apiKey, courseKey, attempt, error });
      },
    );
    return () => controller.abort();
  }, [apiKey, isConfigured, courseKey, attempt]);

  const openSettings = () => setIsModalOpen(true);
  if (!isConfigured) {
    return (
      <StudentLoadState state="empty" title="Thiết lập Cố vấn học tập">
        Dùng khóa Gemini cá nhân để nhận nhận xét về tiến độ học tập.
        {" "}<button type="button" className="dlu-retry-btn" onClick={openSettings}>Thiết lập Gemini</button>
      </StudentLoadState>
    );
  }

  if (!result || result.apiKey !== apiKey || result.courseKey !== courseKey || result.attempt !== attempt) {
    return <StudentLoadState title="Đang phân tích tiến độ học tập" />;
  }
  if (result.error) {
    return (
      <StudentLoadState state="error" title="Chưa tạo được nhận xét" onRetry={() => setAttempt(attempt + 1)}>
        {result.error.message}{" "}<button type="button" className="dlu-retry-btn" onClick={openSettings}>Kiểm tra khóa Gemini</button>
      </StudentLoadState>
    );
  }

  const data = result.data;
  if (!data) return <StudentLoadState state="empty" title="Chưa có dữ liệu để nhận xét" />;
  return (
    <section className="student-coach">
      <div className="student-coach-heading">
        <div><h2>Nhận xét học tập</h2><p>{data.source === "rules-quota" ? "Gemini đã hết hạn mức. Đang dùng nhận xét theo dữ liệu LMS." : data.source === "rules" ? "Nhận xét theo dữ liệu LMS" : "Nhận xét từ Gemini"}</p></div>
        <button type="button" className="dlu-retry-btn" onClick={openSettings}>Quản lý khóa Gemini</button>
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
