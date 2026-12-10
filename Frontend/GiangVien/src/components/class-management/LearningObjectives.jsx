import { getTeacherSession } from "../../services/authService";
import "./LearningObjectives.css";
import { useMemo, useState } from "react";

const questionKey = row => `${row.itemId}:${row.questionId}`;

export default function LearningObjectives({ courseId, rows, students }) {
  const storeKey = `learning-objectives:${getTeacherSession()?.teacherId}:${courseId}`;
  const [mapping, setMapping] = useState(() => {
    try { return JSON.parse(localStorage.getItem(storeKey)) || {}; }
    catch { return {}; }
  });
  const [studentId, setStudentId] = useState("");
  const [question, setQuestion] = useState("");
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const questions = useMemo(() => [...new Map(rows.filter(r => r.questionId != null)
    .map(r => [questionKey(r), r])).values()], [rows]);
  const groups = useMemo(() => {
    const result = new Map();
    for (const row of rows) {
      if (row.questionId == null) continue;
      const objective = mapping[questionKey(row)] || row.topic?.trim();
      if (!objective) continue;
      if (!result.has(objective)) result.set(objective, { correct: 0, total: 0, questions: new Set() });
      const group = result.get(objective);
      group.questions.add(questionKey(row));
      if (studentId && String(row.studentId) !== studentId) continue;
      if (row.correct == null || ![0, 1].includes(Number(row.correct))) continue;
      group.total++;
      group.correct += Number(row.correct);
    }
    return [...result].sort(([a], [b]) => a.localeCompare(b, "vi"));
  }, [rows, studentId, mapping]);

  function save(event) {
    event.preventDefault();
    if (!questions.some(r => questionKey(r) === question)) return;
    const next = { ...mapping };
    if (name.trim()) next[question] = name.trim();
    else delete next[question];
    try {
      localStorage.setItem(storeKey, JSON.stringify(next));
      setMapping(next);
      setMessage("Đã lưu liên kết trên trình duyệt này.");
    } catch { setMessage("Trình duyệt chưa lưu được liên kết."); }
  }

  return <section className="learning-objectives" aria-label="Mức đạt mục tiêu học tập">
    <header><div><h3>Mức đạt mục tiêu học tập</h3>
      <p>Tỷ lệ trả lời đúng theo mục tiêu hoặc chủ đề trong các lượt quiz đã hoàn thành.</p></div>
      <label>Xem kết quả của<select value={studentId} onChange={e => setStudentId(e.target.value)}>
        <option value="">Cả lớp</option>
        {students.map(s => <option key={s.id} value={s.id}>{s.fullName} · {s.studentCode}</option>)}
      </select></label></header>
    {groups.length ? <ul>{groups.map(([goal, g]) => {
      const rate = g.total ? g.correct / g.total : null;
      const level = rate == null ? "empty" : rate >= .8 ? "good" : rate >= .6 ? "practice" : "review";
      return <li key={goal} data-level={level}>
        <div><strong>{goal}</strong><p>{g.questions.size} câu hỏi · {g.correct}/{g.total} lượt trả lời đúng</p></div>
        <div className="objective-rate"><span>Tỷ lệ đúng <b>{rate == null ? "—" : rate.toLocaleString("vi-VN", {style:"percent", maximumFractionDigits:1})}</b></span>
          <div aria-hidden="true"><i style={{width: (rate ?? 0) * 100 + "%"}} /></div></div>
        <span className="objective-level">{{empty:"Chưa có dữ liệu", good:"Đạt", practice:"Cần củng cố", review:"Cần ôn tập"}[level]}</span>
      </li>;
    })}</ul> : <p>Chưa có câu trả lời gắn với mục tiêu trong phạm vi đang xem.</p>}
    {questions.length > 0 && <details><summary>Gắn câu hỏi với mục tiêu</summary>
      <form onSubmit={save}>
        <label>Câu hỏi<select value={question} required onChange={e => {
          setQuestion(e.target.value); setName(mapping[e.target.value] || ""); setMessage("");
        }}><option value="">Chọn câu hỏi</option>{questions.map(r => <option key={questionKey(r)} value={questionKey(r)}>{r.quizTitle} · Câu {r.questionNumber} · {r.questionText}</option>)}</select></label>
        <label>Mục tiêu học tập<input value={name} maxLength={150} onChange={e => setName(e.target.value)} placeholder="Để trống để dùng chủ đề LMS" /></label>
        <button className="class-record-action" disabled={!question}>Lưu liên kết</button>
      </form><small>Liên kết được lưu theo giảng viên và môn học trên trình duyệt này.</small><p role="status">{message}</p>
    </details>}
  </section>;
}
