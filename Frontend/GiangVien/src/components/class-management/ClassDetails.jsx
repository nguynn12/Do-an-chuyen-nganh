import LearningObjectives from "./LearningObjectives";
import { assignmentStatus, deadlineStatus } from "../../utils/studentAssessment";
import { useEffect, useMemo, useRef, useState } from "react";
import { Activity, AlertCircle, CalendarDays, CalendarCheck, ChevronDown, ClipboardList, GraduationCap, Users } from "lucide-react";
import { getClassDetails } from "../../services/teacherApi";
import {
  buildStudentListCsv, dayOf, filterQuizDates, inRange, matchesAttendanceStatus, matchesStudent, normalizeSearch,
} from "../../utils/classDetails";
import StudentTable from "./StudentTable";

const statusLabels = {
  present: "Có mặt", absent: "Vắng", late: "Đi trễ", excused: "Có phép", not_marked: "Chưa điểm danh",
  missing: "Thiếu dữ liệu", upcoming: "Chưa tới hạn", pending: "Chờ chấm", graded: "Đã chấm",
  done: "Đã làm", unfinished: "Đã bắt đầu, chưa hoàn tất",
  inactive: "Không ghi nhận hoạt động", low: "Ít hoạt động (1 ngày)", active: "Hoạt động từ 2 ngày",
};
const tabConfig = {
  attendance: { title: "Chi tiết điểm danh", itemLabel: "Buổi học", statuses: ["present", "absent", "late", "excused", "not_marked"] },
  assignments: { title: "Chi tiết bài tập", itemLabel: "Bài tập", statuses: ["ontime", "late", "undated", "unsubmitted", "overdue", "pending", "graded", "upcoming", "missing"] },
  quiz: { title: "Chi tiết quiz và kiến thức", itemLabel: "Quiz", statuses: ["overdue", "upcoming", "unfinished", "done", "missing"] },
  engagement: { title: "Chi tiết tương tác", statuses: ["inactive", "low", "active", "missing"] },
};
const conditions = {
  inactive: "Không ghi nhận hoạt động LMS",
  lowActivity: "Chỉ hoạt động 1 ngày trên LMS",
  overdueQuiz: "Quiz quá hạn chưa làm",
  absent: "Vắng từ 2 buổi",
  overdueAssignment: "Bài tập quá hạn chưa nộp",
};
const summaryIcons = { attendance: CalendarCheck, assignments: ClipboardList, quiz: GraduationCap, engagement: Activity, students: Users };

function statusText(tab, key) {
  if (key === "ontime") return "Đúng hạn";
  if (key === "undated") return "Đã nộp, chưa rõ hạn";
  if (key === "unsubmitted") return "Chưa nộp";
  if (tab === "assignments" && key === "late") return "Nộp trễ";
  if (tab === "assignments" && key === "missing") return "Chưa xác định tình trạng";
  if (key === "overdue") return tab === "quiz" ? "Quá hạn chưa làm" : "Quá hạn chưa nộp";
  return statusLabels[key] || key;
}

function quizStatus(row, now) {
  if (Number(row.completed)) return "done";
  if (Number(row.attempts)) return "unfinished";
  return deadlineStatus(row, now);
}

function groupByStudent(rows) {
  const grouped = new Map();
  for (const row of rows) {
    const id = String(row.studentId);
    if (!grouped.has(id)) grouped.set(id, []);
    grouped.get(id).push(row);
  }
  return grouped;
}

function summarize(data, students, from, to, byCompletion) {
  const inPeriod = day => inRange(day, from, to);
  const attendance = (data.attendance ?? []).filter(row => inPeriod(row.day));
  const assignments = (data.assignments ?? []).map(row => ({
    ...row, day: dayOf(row.deadline), status: assignmentStatus(row, data.now),
    late: row.sourceStatus === "submitted" && Number(row.deadline) > 0 && Number(row.submittedAt) > Number(row.deadline),
  })).filter(row => inPeriod(row.day));
  const quizRows = (data.quiz ?? []).map(row => ({
    ...row, day: dayOf(row.deadline), status: quizStatus(row, data.now),
  }));
  const { quiz, topics } = filterQuizDates(quizRows, data.topics ?? [], from, to, byCompletion);
  const logs = data.engagement ?? [];
  const logGroups = groupByStudent(logs);
  const classTracked = logs.some(row => inPeriod(row.day));
  const engagement = students.map(student => {
    const history = logGroups.get(String(student.id)) ?? [];
    const active = history.filter(row => inPeriod(row.day) && (Number(row.seconds) > 0 || row.lastAccess));
    const days = new Set(active.map(row => row.day)).size;
    const lastAccess = history.map(row => row.lastAccess).filter(Boolean).sort().at(-1);
    const status = days > 1 ? "active" : days === 1 ? "low" : classTracked && history.length ? "inactive" : "missing";
    return { studentId: student.id, days, status, lastAccess, minutes: Math.round(active.reduce((sum, row) => sum + Number(row.seconds), 0) / 60) };
  });
  return { attendance, assignments, quiz, engagement, topics };
}

function StudentSearch({ value, onChange }) {
  return <label>Tìm sinh viên<input type="search" placeholder="Tên hoặc mã sinh viên"
    value={value} onChange={event => onChange(event.target.value)} /></label>;
}

function Select({ label, value, setValue, items, allLabel = "Tất cả" }) {
  return <label>{label}<select value={value} onChange={event => setValue(event.target.value)}>
    <option value="">{allLabel}</option>
    {items.map(([id, title]) => <option value={id} key={id}>{title}</option>)}
  </select></label>;
}

function DetailTable({ headings, rows }) {
  if (!rows.length) return <p>Không có bản ghi phù hợp.</p>;
  return <div className="class-record-scroll">
    <table className="class-record-table">
      <thead><tr>{headings.map(heading => <th key={heading} scope="col">{heading}</th>)}</tr></thead>
      <tbody>{rows.map(({ key, cells }) => <tr key={key}>
        {cells.map((cell, index) => <td key={headings[index]}>{cell}</td>)}
      </tr>)}</tbody>
    </table>
  </div>;
}

function ResultsPagination({ label, total, pageSize, page, setPage, unit = "kết quả" }) {
  const pageCount = Math.ceil(total / pageSize);
  if (pageCount <= 1) return null;
  return <nav className="compact-risk-pagination" aria-label={label}>
    <span>{(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} / {total} {unit}</span>
    <div>
      <button type="button" className="class-record-action" disabled={page === 1}
        onClick={() => setPage(page - 1)}>Trang trước</button>
      <span aria-live="polite">Trang {page}/{pageCount}</span>
      <button type="button" className="class-record-action" disabled={page === pageCount}
        onClick={() => setPage(page + 1)}>Trang sau</button>
    </div>
  </nav>;
}

function QuizAnswers({ rows }) {
  const [selected, setSelected] = useState("");
  const questions = new Map();
  for (const row of rows) {
    if (row.questionId == null) continue;
    const id = String(row.questionId);
    if (!questions.has(id)) questions.set(id, { row, answers: new Map(), total: 0 });
    const question = questions.get(id);
    question.total++;
    if (row.answerId == null) continue;
    const answer = question.answers.get(row.answerId) ?? { id: row.answerId, label: row.answerText || `Đáp án #${row.answerId}`, count: 0, wrong: 0 };
    answer.count++;
    if (row.correct != null && Number(row.correct) === 0) answer.wrong++;
    question.answers.set(row.answerId, answer);
  }
  const id = questions.has(selected) ? selected : questions.keys().next().value;
  const question = questions.get(id);
  const answers = [...(question?.answers.values() ?? [])].sort((a, b) => b.count - a.count);
  const mostWrong = Math.max(0, ...answers.map(answer => answer.wrong));
  return <section className="quiz-distribution"><header><h3>Phân bố đáp án theo câu</h3>
    {question && <label>Chọn câu hỏi<select value={id} onChange={event => setSelected(event.target.value)}>
      {[...questions].map(([key, entry]) => <option key={key} value={key}>{entry.row.quizTitle} · Câu {entry.row.questionNumber}</option>)}
    </select></label>}</header>
    {question ? <div className="quiz-distribution-body"><div>
      <small>Câu {question.row.questionNumber} · {question.total} lượt trả lời</small>
      <h4>{question.row.questionText}</h4>
    </div>
    {answers.length ? <ul>{answers.map(answer => {
      const pct = Math.round(100 * answer.count / question.total);
      return <li key={answer.id} data-wrong={answer.wrong > 0}>
        <div className="quiz-answer-line"><strong>{answer.label}</strong><span>{answer.count} lượt · <b>{pct}%</b></span></div>
        <div className="quiz-answer-track" aria-hidden="true"><i style={{width:pct+"%"}}/></div>
        <small>{answer.wrong === 0 ? "Đáp án đúng" : answer.wrong === mostWrong ? "Đáp án sai được chọn nhiều nhất" : "Đáp án sai"}</small>
      </li>;
    })}</ul> : <p>Chưa có dữ liệu lựa chọn đáp án.</p>}</div> : <p>Chưa có lượt trả lời trong phạm vi đang xem.</p>}
  </section>;
}

function StudentGradeHistory({ rows, student, from, to }) {
  const entries = (rows ?? []).filter(row => String(row.studentId) === String(student.id) && inRange(dayOf(row.gradedAt),from,to));
  const byDate = new Map();
  for (const row of entries) {
    const day = dayOf(row.gradedAt);
    if (!byDate.has(day)) byDate.set(day, []);
    byDate.get(day).push(row);
  }
  return <section className="student-grade-history"><header>
    <div><h3>Diễn biến điểm của {student.fullName}</h3><small>{entries.length} đầu điểm</small></div>
  </header>
    {entries.length ? <div className="grade-days">{[...byDate.keys()].sort((a,b) => b.localeCompare(a)).map(day =>
      <section key={day} className="grade-day"><h4><CalendarDays size={16} aria-hidden="true"/>
        {day ? day.split("-").reverse().join("/") : "Chưa ghi nhận ngày"}</h4>
        <ul>{byDate.get(day).map(row => <li key={row.itemId}>
          <span>{row.title}</span><div className="grade-reading">
            <strong>{Number(row.score).toLocaleString("vi-VN")} <small>/ {Number(row.maxScore)}</small></strong>
            {row.maxScore > 0 && <span className="grade-track" aria-hidden="true"><i style={{width: Math.max(0,Math.min(100,row.score*100/row.maxScore))+"%"}}/></span>}
          </div></li>)}</ul>
      </section>)}</div> :
      <p>{rows == null ? "Chưa tải được nguồn điểm." : "Chưa có đầu điểm trong phạm vi đang xem."}</p>}
  </section>;
}

function topicTotals(rows) {
  const totals = new Map();
  for (const row of rows) {
    if (!totals.has(row.topic)) totals.set(row.topic, { total: 0, wrong: 0, students: new Set() });
    const entry = totals.get(row.topic);
    entry.total++;
    if (Number(row.correct) === 0) {
      entry.wrong++;
      entry.students.add(row.studentId);
    }
  }
  return [...totals].sort(([, a], [, b]) => b.wrong - a.wrong || b.students.size - a.students.size);
}

function TopicQuestions({ rows, topic }) {
  const questions = new Map();
  for (const row of rows) {
    if (row.topic !== topic || row.questionId == null) continue;
    const key = `${row.itemId}:${row.questionId}`;
    if (!questions.has(key)) questions.set(key, { key, ...row, total: 0, wrong: 0, students: new Set() });
    const question = questions.get(key);
    question.total++;
    if (Number(row.correct) === 0) {
      question.wrong++;
      question.students.add(String(row.studentId));
    }
  }
  const ranked = [...questions.values()].sort((a, b) =>
    b.wrong - a.wrong || b.wrong / b.total - a.wrong / a.total || a.questionNumber - b.questionNumber);
  return <div className="class-scan-highlights">
    <h3>Câu hỏi · {topic}</h3>
    {ranked.length > 0 ? <DetailTable
      headings={["Câu hỏi", "SV trả lời sai", "Lượt sai / Lượt trả lời", "Tỷ lệ sai"]}
      rows={ranked.map(question => ({
        key: question.key,
        cells: [
          <div><strong>{question.quizTitle} · Câu {question.questionNumber}</strong><br />{question.questionText}</div>,
          question.students.size,
          `${question.wrong} / ${question.total}`,
          `${Math.round(question.wrong * 100 / question.total)}%`,
        ],
      }))} /> : <p role="status">Chưa có dữ liệu chi tiết theo câu hỏi.</p>}
  </div>;
}

function TopicSummary({ rows, onWrongStudents }) {
  const [selectedTopic, setSelectedTopic] = useState("");
  const totals = topicTotals(rows);
  const currentTopic = totals.some(([topic]) => topic === selectedTopic) ? selectedTopic : "";
  return <>
    <DetailTable headings={["Chủ đề", "SV trả lời sai", "Lượt sai / Lượt trả lời", "Tỷ lệ sai"]}
      rows={totals.map(([topic, entry]) => ({
        key: topic, cells: [
          <button type="button" className="class-assignment-link" aria-label={`Xem câu hỏi · ${topic}`}
            aria-expanded={currentTopic === topic}
            onClick={() => setSelectedTopic(currentTopic === topic ? "" : topic)}>{topic}</button>,
          onWrongStudents && entry.students.size > 0
            ? <button type="button" className="class-assignment-link"
              aria-label={`Xem sinh viên trả lời sai · ${topic}`}
              onClick={() => onWrongStudents(topic)}>{entry.students.size}</button>
            : entry.students.size,
          `${entry.wrong} / ${entry.total}`,
          `${Math.round(entry.wrong * 100 / entry.total)}%`,
        ],
      }))} />
    {currentTopic && <TopicQuestions rows={rows} topic={currentTopic} />}
  </>;
}

const countStatus = (rows, status) => rows.filter(row => row.status === status).length;
const showsSubmission = row => ["pending", "graded"].includes(row.status);

function getHighlights(tab, details, quizPage) {
  const rows = details[tab] ?? [];
  const count = status => countStatus(rows, status);
  if (tab === "attendance") {
    const recorded = rows.filter(row => row.status !== "not_marked");
    return {
      metrics: [["Buổi có điểm danh", new Set(recorded.map(row => row.itemId)).size],
        ["Lượt có mặt", count("present")], ["Lượt vắng", count("absent")], ["Lượt đi trễ", count("late")]],
      hasData: recorded.length > 0,
    };
  }
  if (tab === "assignments") {
    return {
      metrics: [["Lượt đã nộp", rows.filter(showsSubmission).length],
        ["Lượt nộp trễ", rows.filter(row => row.late).length],
        ["Lượt quá hạn chưa nộp", count("overdue")], ["Lượt chờ chấm", count("pending")]],
      hasData: rows.some(row => row.status !== "missing"),
    };
  }
  if (tab === "quiz") {
    const answers = details.topics.length;
    const wrong = details.topics.filter(row => Number(row.correct) === 0).length;
    const knowledgeMode = quizPage === "KNOWLEDGE_GAP";
    return {
      metrics: knowledgeMode
        ? [["Chủ đề có câu trả lời sai", topicTotals(details.topics).filter(([, stat]) => stat.wrong).length],
          ["Lượt trả lời sai", wrong], ["Tỷ lệ sai", answers ? `${Math.round(wrong * 100 / answers)}%` : "—"]]
        : [["Lượt hoàn tất quiz", count("done")], ["Lượt quá hạn chưa làm", count("overdue")],
          ["Lượt trả lời đã ghi nhận", answers], ["Tỷ lệ đúng", answers ? `${Math.round((answers - wrong) * 100 / answers)}%` : "—"]],
      hasData: knowledgeMode ? answers > 0 : rows.some(row => row.status !== "missing") || answers > 0,
    };
  }
  if (tab === "engagement") {
    return {
      metrics: [["SV có hoạt động", count("low") + count("active")],
        ["SV chỉ hoạt động 1 ngày", count("low")], ["SV không ghi nhận hoạt động", count("inactive")],
        ["SV thiếu dữ liệu", count("missing")]],
      hasData: rows.length > 0,
    };
  }
  const studentsWith = (records, status) => new Set(records.filter(row => row.status === status)
    .map(row => String(row.studentId))).size;
  return {
    metrics: [["SV vắng từ 2 buổi", [...groupByStudent(details.attendance.filter(row => row.status === "absent")).values()]
      .filter(records => records.length >= 2).length],
      ["SV có bài tập quá hạn", studentsWith(details.assignments, "overdue")],
      ["SV có quiz quá hạn", studentsWith(details.quiz, "overdue")],
      ["SV không ghi nhận hoạt động", countStatus(details.engagement, "inactive")]],
    hasData: details.attendance.some(row => row.status !== "not_marked") ||
      details.assignments.some(row => row.status !== "missing") ||
      details.quiz.some(row => row.status !== "missing") || details.engagement.some(row => row.status !== "missing"),
    missingMetrics: [
      !details.attendance.some(row => row.status !== "not_marked"),
      !details.assignments.some(row => row.status !== "missing"),
      !details.quiz.some(row => row.status !== "missing"),
      !details.engagement.some(row => row.status !== "missing"),
    ],
  };
}

function Highlights({ tab, details, quizPage, onStudentGroup, selectedGroups = [] }) {
  const { metrics, hasData, missingMetrics } = getHighlights(tab, details, quizPage);
  const studentGroups = ["absent", "overdueAssignment", "overdueQuiz", "inactive"];
  if (!hasData) return <p className="class-scan-empty">
    <AlertCircle size={18} aria-hidden="true" /> Chưa đủ dữ liệu để tóm tắt trong khoảng đã chọn.
  </p>;
  return <>
    <dl className="class-scan-metrics">
      {metrics.map(([label, value], index) => <div key={label}>
        <dt>{label}</dt><dd>{missingMetrics?.[index] ? "—" : onStudentGroup && value > 0
          ? <button type="button" className="class-assignment-link" aria-label={`Xem ${label}`}
            aria-pressed={selectedGroups.includes(studentGroups[index])}
            onClick={() => onStudentGroup(studentGroups[index])}>{value}</button> : value}</dd>
      </div>)}
    </dl>
  </>;
}

function submissionGroup(row) {
  if (showsSubmission(row)) {
    if (!(row.deadline > 0 && row.submittedAt > 0)) return "undated";
    return row.late ? "late" : "ontime";
  }
  return row.status === "missing" ? "missing" : "unsubmitted";
}

function AssignmentBreakdown({ rows, selected, onSelect, onOverdue }) {
  const groups = new Map();
  for (const row of rows) {
    const id = String(row.itemId);
    if (!groups.has(id)) groups.set(id, { id, title: row.title, day: row.day, rows: [] });
    groups.get(id).rows.push(row);
  }
  if (!groups.size) return null;
  return <section className="class-assignment-breakdown" aria-label="Theo từng bài tập">
    <header>
      <h3>Theo từng bài tập</h3>
      {selected && <button className="class-record-action" type="button" onClick={() => onSelect("")}>Xem tất cả bài tập</button>}
    </header>
    <DetailTable headings={["Bài tập", "Hạn nộp", "Đã nộp / Sĩ số", "Quá hạn", "Chờ chấm"]}
      rows={[...groups.values()].map(group => {
        const overdue = countStatus(group.rows, "overdue");
        const hasData = group.rows.some(row => row.status !== "missing");
        return { key: group.id, cells: [
          <button className="class-assignment-link" type="button" aria-pressed={selected === group.id}
            onClick={() => onSelect(group.id)}>{group.title}</button>,
          group.day || "Chưa đặt",
          <div className="submission-progress">
            <strong>{group.rows.filter(showsSubmission).length} / {group.rows.length}</strong>
            <div>{["ontime","late","undated","unsubmitted","missing"].map(status => {
              const count = group.rows.filter(row => submissionGroup(row) === status).length;
              const caption = status === "missing" && !group.day ? "Chưa đặt hạn nộp" : statusText("assignments", status);
              const label = `${caption}: ${count}`;
              return count > 0 && <button type="button" key={status} data-status={status} style={{ flexGrow: count }}
                title={label} aria-label={`${group.title} · ${label}`} onClick={() => onSelect(group.id, status)}>{label}</button>;
            })}</div>
          </div>,
          overdue ? <button className="class-assignment-overdue" type="button"
            aria-label={`Xem ${overdue} lượt quá hạn · ${group.title}`}
            onClick={() => onOverdue(group.id)}>{overdue}</button> : hasData ? 0 : "—",
          countStatus(group.rows, "pending") ? <button type="button" className="class-record-action"
            onClick={() => onSelect(group.id, "pending")}>{countStatus(group.rows, "pending")}</button> : hasData ? 0 : "—",
        ] };
      })} />
  </section>;
}

const simulatedAttendancePrefix = /^\[Mô phỏng\]\s*/;
const attendanceTitle = title => title.replace(simulatedAttendancePrefix, "");

function AttendanceMatrix({ records, students, items, status, onFilter, panelRef, hasDateFilter, onReset, periodFilter,
  onReportStudentsChange }) {
  const [minAbsences, setMinAbsences] = useState(0);
  const [search, setSearch] = useState("");
  const [matchMode, setMatchMode] = useState("any");
  const query = normalizeSearch(search);
  const sessions = [...new Map(records.map(row => [row.itemId, row])).values()]
    .sort((a, b) => a.day.localeCompare(b.day) || a.itemId - b.itemId);
  const selectedSessions = sessions.filter(session => items.includes(String(session.itemId)));
  const matchingSessions = items.length ? selectedSessions : sessions;
  const byStudent = groupByStudent(records);
  const roster = students.map(student => {
    const marks = new Map((byStudent.get(String(student.id)) ?? []).map(row => [row.itemId, row.status]));
    const absences = matchingSessions.filter(session => marks.get(session.itemId) === "absent").length;
    return { student, marks, absences };
  });
  const visible = matchingSessions.length ? roster.filter(({ student, marks, absences }) =>
    absences >= minAbsences &&
    matchesStudent(student, query) &&
    matchesAttendanceStatus(matchingSessions, marks, status, selectedSessions.length > 1 ? matchMode : "any")
  ) : [];
  const reportStudents = status ? JSON.stringify(visible.map(({ student }) => student.username || student.studentCode)) : "";
  useEffect(() => {
    onReportStudentsChange?.(reportStudents ? JSON.parse(reportStudents) : null);
  }, [onReportStudentsChange, reportStudents]);
  return <section className="attendance-matrix" ref={panelRef}>
    <header><h3 id="class-detail-list" tabIndex={-1}>Điểm danh theo sinh viên</h3>{periodFilter}</header>
    {(search || items.length > 0 || status || minAbsences > 0 || hasDateFilter) &&
      <button type="button" className="class-record-action" onClick={() => {
        setSearch(""); setMinAbsences(0); setMatchMode("any"); onReset();
      }}>Xóa bộ lọc</button>}
    {!sessions.length ? <p>Chưa có buổi học trong khoảng thời gian này.</p> : <>
      <div className="class-record-fields attendance-matrix-filters" role="group" aria-label="Bộ lọc điểm danh">
        <label className="attendance-matrix-search">Tìm sinh viên<input type="search" placeholder="Tên hoặc mã sinh viên"
          value={search} onChange={event => setSearch(event.target.value)} /></label>
        <div className="attendance-session-field">
          <span>Buổi học</span>
          <details>
            <summary aria-label="Chọn buổi học">{items.length ? `${selectedSessions.length} buổi đã chọn` : "Tất cả buổi"}</summary>
            <div className="attendance-session-options">
              {sessions.map(session => {
                const id = String(session.itemId);
                return <label key={id}><input type="checkbox" checked={items.includes(id)}
                  onChange={event => onFilter({
                    items: event.target.checked ? [...items, id] : items.filter(value => value !== id),
                    status,
                  })} /> {attendanceTitle(session.title)} · {session.day}</label>;
              })}
            </div>
          </details>
        </div>
        <label>Trạng thái<select value={status} onChange={event => onFilter({ items, status: event.target.value })}>
          <option value="">Tất cả trạng thái</option>
          {tabConfig.attendance.statuses.map(value =>
            <option key={value} value={value}>{statusText("attendance", value)}</option>)}
        </select></label>
        {status && selectedSessions.length > 1 &&
          <label>Khớp trạng thái<select value={matchMode} onChange={event => setMatchMode(event.target.value)}>
            <option value="any">Ít nhất một buổi</option>
            <option value="all">Tất cả buổi đã chọn</option>
          </select></label>}
        <label>Số buổi vắng<select value={minAbsences}
          onChange={event => setMinAbsences(Number(event.target.value))}>
          <option value={0}>Tất cả</option>
          {Array.from({ length: Math.max(matchingSessions.length, minAbsences) }, (_, index) => index + 1)
            .map(count => <option key={count} value={count}>Từ {count} buổi</option>)}
        </select></label>
      </div>
      <p role="status">{visible.length}/{students.length} sinh viên · {matchingSessions.length} {matchingSessions.some(s => simulatedAttendancePrefix.test(s.title)) ? "mục điểm danh" : "buổi học"}</p>
      <div className="class-record-scroll"><table className="class-record-table">
        <thead><tr><th scope="col">Sinh viên</th>{matchingSessions.map(session =>
          <th scope="col" key={session.itemId}>{attendanceTitle(session.title)}<br/><small>{session.day}</small></th>
        )}<th scope="col">Số buổi vắng</th></tr></thead>
        <tbody>{visible.map(({ student, marks, absences }) => <tr key={student.id}>
          <th scope="row">{student.fullName}<br/><small>{student.username}</small></th>
          {matchingSessions.map(session => {
            const status = marks.get(session.itemId) ?? "missing";
            return <td key={session.itemId}><span data-mark={status}>{statusText("attendance", status)}</span></td>;
          })}
          <td>{absences}</td>
        </tr>)}</tbody>
      </table></div>
      {!visible.length && <p>Không có sinh viên khớp bộ lọc.</p>}
    </>}
  </section>;
}

function DetailBreakdown({ tab, details, item, topic, status: selectedStatus, onSelect, byCompletion }) {
  const link = (caption, filters, selected = false, label = caption) => (
    <button type="button" className="class-assignment-link" aria-label={label}
      aria-pressed={selected} onClick={() => onSelect(filters)}>{caption}</button>
  );
  const countLink = (count, filters, label) => count ? link(count, filters, false, label) : 0;
  let title;
  let headings;
  let rows;
  if (tab === "attendance" || tab === "quiz") {
    const groups = new Map();
    for (const record of details[tab]) {
      const id = String(record.itemId);
      if (!groups.has(id)) groups.set(id, []);
      groups.get(id).push(record);
    }
    title = tab === "attendance" ? "Theo từng buổi học" : "Theo từng quiz";
    const statuses = tab === "attendance" ? ["present", "absent", "late", "not_marked"]
      : byCompletion ? ["done"] : ["done", "overdue", "unfinished", "missing"];
    headings = [tabConfig[tab].itemLabel, ...(!byCompletion ? [tab === "attendance" ? "Ngày" : "Hạn"] : []),
      ...statuses.map(status => statusText(tab, status))];
    rows = [...groups].map(([id, records]) => {
      const [record] = records;
      const title = tab === "attendance" ? attendanceTitle(record.title) : record.title;
      return { key: id, cells: [
        link(title, { item: id }, item === id && !topic),
        ...(!byCompletion ? [record.day || "—"] : []),
        ...statuses.map(status => countLink(countStatus(records, status), { item: id, status },
          `Xem ${statusText(tab, status)} · ${title} · ${record.day || "Không có ngày"}`)),
      ] };
    });
  } else {
    title = "Theo mức độ hoạt động";
    headings = ["Mức độ", "Sinh viên"];
    rows = tabConfig.engagement.statuses.map(status => ({
      key: status, cells: [statusLabels[status], countLink(countStatus(details.engagement, status), { status }, `Xem sinh viên · ${statusLabels[status]}`)],
    }));
  }
  return <>
    {rows.length > 0 && <section className="class-assignment-breakdown" aria-label={title}>
      <header><h3>{title}</h3>
        {(item || topic || selectedStatus) && <button type="button" className="class-record-action" onClick={() => onSelect({})}>Xem tất cả</button>}
      </header>
      {tab === "attendance" && details.attendance.some(row => simulatedAttendancePrefix.test(row.title)) &&
        <p className="class-record-note" style={{ margin: "0 12px 10px" }}>Các buổi điểm danh bên dưới dùng dữ liệu mô phỏng.</p>}
      <DetailTable headings={headings} rows={rows} />
    </section>}
    {tab === "quiz" && details.topics.length > 0 && <section className="class-assignment-breakdown" aria-label="Theo chủ đề">
      <header><h3>Theo chủ đề</h3></header>
      <TopicSummary rows={item ? details.topics.filter(row => String(row.itemId) === item) : details.topics}
        onWrongStudents={name => onSelect({ item, topic: name, wrongOnly: true })} />
    </section>}
  </>;
}

function Records({ tab, details, students, onViewStudent, item, setItem, status, setStatus,
  topic, onTopicChange, wrongOnly, onReset, byCompletion, hasDateFilter }) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  useEffect(() => {
    setPage(1);
  }, [search, details, item, status, topic, wrongOnly]);
  const query = normalizeSearch(search.trim());
  const config = tabConfig[tab];
  const studentMap = new Map(students.map(student => [String(student.id), student]));
  const rows = details[tab].filter(row => studentMap.has(String(row.studentId)));
  const itemOptions = [...new Map(rows.filter(row => row.itemId != null).map(row => [
    String(row.itemId), tab === "attendance" ? `${attendanceTitle(row.title)} · ${row.day}` : row.title,
  ]))];
  const scopedTopics = tab === "quiz" ? details.topics.filter(row => !item || String(row.itemId) === item) : [];
  const topicOptions = [...new Set(scopedTopics.map(row => row.topic))].sort().map(label => [label, label]);
  const selectedTopicRows = scopedTopics.filter(row => !topic || row.topic === topic);
  const answerKey = row => `${row.studentId}:${row.itemId}`;
  const topicAttempts = new Set(selectedTopicRows.map(answerKey));
  const wrongAnswers = new Set(selectedTopicRows.filter(row => Number(row.correct) === 0).map(answerKey));
  const filtered = rows.filter(row => matchesStudent(studentMap.get(String(row.studentId)), query) &&
    (!item || String(row.itemId) === item) &&
    (!topic || topicAttempts.has(answerKey(row))) &&
    (!wrongOnly || wrongAnswers.has(answerKey(row))) &&
    (!status || (tab === "assignments" && ["ontime","late","undated","unsubmitted"].includes(status)
      ? submissionGroup(row) === status : status === row.status)));
  const engagement = tab === "engagement";
  const pageSize = 20;
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const firstRow = (currentPage - 1) * pageSize;
  return <>
    <div className="class-record-fields class-detail-filters" role="group" aria-label="Bộ lọc danh sách">
      <StudentSearch value={search} onChange={setSearch} />
      {config.itemLabel && <Select label={config.itemLabel} value={item} items={itemOptions} setValue={setItem} />}
      {!byCompletion && <Select label={engagement ? "Mức độ hoạt động" : "Trạng thái"} value={status} setValue={setStatus}
        items={config.statuses.map(key => [key, statusText(tab, key)])} />}
      {tab === "quiz" && <Select label="Chủ đề" value={topic} items={topicOptions} setValue={onTopicChange} />}
      {(search || item || status || topic || wrongOnly || hasDateFilter) && <button className="class-record-action" type="button"
        onClick={() => { setSearch(""); onReset(); }}>Xóa bộ lọc</button>}
    </div>
    {wrongOnly && <p className="class-record-note">Đang xem sinh viên có câu trả lời sai trong chủ đề đã chọn.</p>}
    <p role="status">{filtered.length} kết quả</p>
    <DetailTable headings={engagement ? ["Sinh viên", "Mức độ", "Ngày hoạt động", "Phút", "Truy cập gần nhất (toàn kỳ)", "Hồ sơ"]
      : ["Sinh viên", config.itemLabel, byCompletion ? "Ngày hoàn tất" : "Hạn", "Trạng thái", "Hồ sơ"]}
      rows={filtered.slice(firstRow, firstRow + pageSize).map(row => {
        const student = studentMap.get(String(row.studentId));
        const label = tab === "assignments" && row.status === "missing" && !row.day
          ? "Chưa đặt hạn nộp" : statusText(tab, row.status);
        const action = <button className="class-record-action" type="button" onClick={() => onViewStudent(student)}>Mở hồ sơ</button>;
        return { key: `${row.studentId}-${row.itemId ?? tab}`, cells: engagement
          ? [student.fullName, label, row.status === "missing" ? "—" : row.days, row.status === "missing" ? "—" : row.minutes, row.lastAccess || "—", action]
          : [student.fullName, tab === "attendance" ? attendanceTitle(row.title) : row.title,
            row.day || (tab === "assignments" ? "Chưa đặt" : "—"), row.late ? `${label} · Nộp trễ` : label, action] };
      })} />
    <ResultsPagination label="Phân trang danh sách chi tiết" total={filtered.length} pageSize={pageSize}
      page={currentPage} setPage={setPage} />
  </>;
}

function StudentReportSection({ students, renderStudentReport, grades, from, to, validRange }) {
  const [studentId, setStudentId] = useState("");
  const student = students.find(entry => String(entry.id) === studentId);
  return <section className="class-student-report-picker" aria-labelledby="student-360-heading">
    <h2 id="student-360-heading">Power BI · Sinh viên 360</h2>
    {students.length > 0 ? <div className="class-record-fields">
      <Select label="Chọn sinh viên" value={student ? studentId : ""} setValue={setStudentId}
        allLabel="Chọn sinh viên để mở báo cáo"
        items={students.map(entry => [String(entry.id), `${entry.fullName} · ${entry.studentCode || entry.username}`])} />
    </div> : <p className="class-record-note">Chưa có sinh viên trong lớp và khóa đã chọn.</p>}
    {student && <>
      {renderStudentReport?.(student)}
      {validRange && grades !== undefined && <StudentGradeHistory rows={grades} student={student} from={from} to={to} />}
    </>}
  </section>;
}

function StudentResults({ details, candidates, selected, onViewStudent, courseId }) {
  const [pagination, setPagination] = useState({ candidates, selected, details, page: 1 });
  const filtersChanged = pagination.candidates !== candidates || pagination.selected !== selected ||
    pagination.details !== details;
  if (filtersChanged) setPagination({ candidates, selected, details, page: 1 });
  const absences = groupByStudent(details?.attendance.filter(row => row.status === "absent") ?? []);
  const overdueAssignments = groupByStudent(details?.assignments.filter(row => row.status === "overdue") ?? []);
  const overdueQuizzes = groupByStudent(details?.quiz.filter(row => row.status === "overdue") ?? []);
  const activity = new Map(details?.engagement.map(row => [String(row.studentId), row.status]));
  const reasons = new Map();
  const matched = candidates.filter(student => {
    const id = String(student.id);
    const absentCount = absences.get(id)?.length ?? 0;
    const labels = {
      inactive: activity.get(id) === "inactive" && "0 ngày có hoạt động ghi nhận",
      lowActivity: activity.get(id) === "low" && "1 ngày có hoạt động ghi nhận",
      overdueQuiz: overdueQuizzes.get(id)?.map(row => row.title).join(", "),
      absent: absentCount >= 2 && `${absentCount} buổi vắng`,
      overdueAssignment: overdueAssignments.get(id)?.map(row => row.title).join(", "),
    };
    if (!selected.every(key => labels[key])) return false;
    reasons.set(id, selected.map(key => `${conditions[key]} · ${labels[key]}`));
    return true;
  });
  const pageSize = 10;
  const page = filtersChanged ? 1 : Math.min(pagination.page, Math.max(1, Math.ceil(matched.length / pageSize)));
  const offset = (page - 1) * pageSize;
  function exportStudents() {
    const file = new Blob([buildStudentListCsv(matched)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = `danh-sach-sinh-vien-${courseId}.csv`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <>
    <div className="class-result-toolbar">
      <p role="status">{matched.length} sinh viên{selected.length > 0 ? ` khớp ${selected.length} điều kiện` : ""}</p>
      <button type="button" className="class-record-action" disabled={!matched.length} onClick={exportStudents}>
        Xuất danh sách đang lọc
      </button>
    </div>
    <StudentTable students={matched.slice(offset, offset + pageSize)} onViewStudent={onViewStudent}
      matchReasons={selected.length ? reasons : null} />
    <ResultsPagination label="Phân trang danh sách sinh viên" total={matched.length} pageSize={pageSize}
      page={page} unit="sinh viên" setPage={nextPage => setPagination({ candidates, selected, details, page: nextPage })} />
  </>;
}

export default function ClassDetails({ tab, courseId, cohort, students, candidates = students, onViewStudent,
  children, quizPage, initialStatus, renderStudentReport, hasStudentFilters, onResetStudentFilters,
  reportFilterScope, onReportFiltersChange }) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [selected, setSelected] = useState([]);
  const [result, setResult] = useState(null);
  const [retry, setRetry] = useState(0);
  const [filters, setFilters] = useState(() => ({ status: initialStatus }));
  const [attendanceStudents, setAttendanceStudents] = useState(null);
  const detailPanel = useRef(null);
  const focusOnLoad = useRef(Boolean(initialStatus));
  useEffect(() => {
    const controller = new AbortController();
    getClassDetails(courseId, cohort, controller.signal)
      .then(data => { if (!controller.signal.aborted) setResult({ data }); })
      .catch(() => { if (!controller.signal.aborted) setResult({ error: true }); });
    return () => controller.abort();
  }, [courseId, cohort, retry]);
  const data = result?.data;
  const byCompletion = tab === "quiz" && quizPage === "KNOWLEDGE_GAP";
  const details = useMemo(() => data ? summarize(data, students, from, to, byCompletion) : null,
    [data, students, from, to, byCompletion]);
  useEffect(() => {
    if (!focusOnLoad.current || !detailPanel.current) return;
    focusOnLoad.current = false;
    detailPanel.current.querySelector("h3")?.focus();
  }, [data]);
  const validRange = !from || !to || from <= to;
  const studentTab = tab === "students";
  const assignmentTab = tab === "assignments";
  const activeItem = !studentTab && details?.[tab]?.find(row => String(row.itemId) === filters.item);
  const item = activeItem ? filters.item : "";
  const topicRows = details?.topics.filter(row => !item || String(row.itemId) === item);
  const topic = topicRows?.some(row => row.topic === filters.topic) ? filters.topic : "";
  const { items, status, wrongOnly } = filters;
  useEffect(() => {
    onReportFiltersChange?.({
      scope: reportFilterScope, from, to, item: tab === "attendance" ? filters.item : item, items, status,
      topic, wrongOnly: Boolean(topic && wrongOnly), attendanceStudents: status ? attendanceStudents : null,
    });
  }, [reportFilterScope, from, to, item, filters.item, tab, items, status, topic, wrongOnly, attendanceStudents,
    onReportFiltersChange]);
  const summaryDetails = activeItem
    ? { ...details, [tab]: details[tab].filter(row => String(row.itemId) === item), topics: topicRows }
    : details;
  function openDetails() {
    detailPanel.current?.querySelector("h3")?.focus();
  }
  function selectGroup(next) {
    setFilters(next);
    if (next.item || next.status || next.topic) openDetails();
  }
  function selectAssignment(id, status = "") {
    selectGroup({ item: id, status });
  }
  function resetFilters() {
    setFrom("");
    setTo("");
    setFilters({});
    setSelected([]);
    onResetStudentFilters?.();
  }
  const SummaryIcon = summaryIcons[tab];
  const hasDateFilter = Boolean(from || to);
  const shortDate = day => day.split("-").reverse().join("/");
  const periodLabel = hasDateFilter ? [from ? shortDate(from) : "Đầu kỳ", to ? shortDate(to) : "Cuối kỳ"].join(" – ") : "Toàn kỳ";
  const periodFilter = <details className="class-scan-period">
    <summary aria-label={`Khoảng thời gian: ${periodLabel}`}>
      <CalendarDays size={16} aria-hidden="true" /> {periodLabel}
      <ChevronDown size={14} aria-hidden="true" />
    </summary>
    <div className="class-scan-period-panel">
      <div className="class-record-fields">
        <label>Từ ngày<input type="date" value={from} onInput={event => setFrom(event.currentTarget.value)} /></label>
        <label>Đến ngày<input type="date" value={to} onInput={event => setTo(event.currentTarget.value)} /></label>
        {hasDateFilter && <button className="class-record-action" type="button"
          onClick={() => { setFrom(""); setTo(""); }}>Toàn kỳ</button>}
      </div>
          <p className="class-record-note">{onReportFiltersChange ? "Áp dụng cho báo cáo và danh sách chi tiết." : "Áp dụng cho phần chi tiết."} {tab === "attendance"
        ? "Tính theo ngày diễn ra buổi học." : tab === "engagement" ? "Tính theo ngày ghi nhận tương tác."
          : tab === "quiz" ? (byCompletion ? "Tính theo ngày hoàn tất lượt làm." : "Tính theo hạn quiz.")
            : studentTab ? "Dùng ngày của từng hoạt động và ngày ghi điểm." : "Tính theo hạn nộp bài."}</p>
      {!validRange && <p role="alert">Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.</p>}
    </div>
  </details>;
  const hasList = validRange && details && data?.[tab] != null;
  return <section className="class-records">
    {studentTab && <StudentReportSection students={students} renderStudentReport={renderStudentReport}
      grades={data?.grades} from={from} to={to} validRange={validRange} />}
    <header className="class-scan-header">
      <div className="class-scan-title">
        <span className="class-scan-icon"><SummaryIcon size={21} aria-hidden="true" /></span>
        <div>
          <h2 id="class-detail-heading" tabIndex={-1}>{studentTab ? "Tóm tắt tình hình sinh viên" : tabConfig[tab].title}</h2>
          {(assignmentTab || tab === "attendance" || tab === "quiz") && <p className="class-assignment-scope">
            {activeItem ? (tab === "attendance" ? attendanceTitle(activeItem.title) : activeItem.title)
              : `Tất cả ${tabConfig[tab].itemLabel.toLocaleLowerCase("vi")}`}
          </p>}
        </div>
      </div>
      {studentTab && periodFilter}
    </header>
    {!result && <p role="status">Đang tải dữ liệu chi tiết…</p>}
    {result?.error && <p role="alert">Không tải được dữ liệu chi tiết.{" "}
      <button type="button" className="class-record-action" onClick={() => { setResult(null); setRetry(value => value + 1); }}>Thử lại</button>
    </p>}
    {validRange && summaryDetails && <Highlights tab={tab} details={summaryDetails} quizPage={quizPage}
      selectedGroups={selected} onStudentGroup={studentTab ? group => {
        setSelected([group]);
        detailPanel.current?.querySelector('input[type="search"]')?.focus();
      } : undefined} />}
    {tab === "quiz" && validRange && details && <LearningObjectives key={courseId}
      courseId={courseId} rows={(topicRows ?? []).filter(row => !topic || row.topic === topic)} students={students} />}
    {assignmentTab && validRange && details && <AssignmentBreakdown rows={details.assignments}
      selected={item} onSelect={selectAssignment}
      onOverdue={id => selectAssignment(id, "overdue")} />}
    {!studentTab && !assignmentTab && validRange && details && data[tab] !== null &&
      <DetailBreakdown tab={tab} details={details} item={item} topic={topic} status={filters.status}
        byCompletion={byCompletion} onSelect={selectGroup} />}
    {tab === "attendance" && details && data.attendance &&
      <AttendanceMatrix records={details.attendance} students={students}
        items={filters.items ?? (filters.item ? [filters.item] : [])} status={filters.status || ""} onFilter={setFilters}
        panelRef={detailPanel} hasDateFilter={hasDateFilter} onReset={resetFilters} periodFilter={periodFilter}
        onReportStudentsChange={setAttendanceStudents} />}
    {tab === "quiz" && validRange && details && <details className="class-record-topics">
      <summary>Phân tích đáp án theo câu hỏi</summary>
      <QuizAnswers rows={(topicRows ?? []).filter(row => !topic || row.topic === topic)} />
    </details>}
    {studentTab && validRange && <div ref={detailPanel}>
      {children}
      <div className="class-combined-filters">
        <details open={selected.length > 0 || undefined}>
          <summary>Lọc theo tình trạng học tập{selected.length ? ` (${selected.length})` : ""}</summary>
        <fieldset className="class-record-fields" disabled={!details}>
          <p className="class-record-note">Sinh viên phải khớp tất cả điều kiện đã chọn.</p>
          {Object.entries(conditions).map(([key, label]) => <label className="class-record-check" key={key}>
            <input type="checkbox" checked={selected.includes(key)} onChange={event => {
              const { checked } = event.currentTarget;
              const otherActivity = { inactive: "lowActivity", lowActivity: "inactive" }[key];
              setSelected(values => checked
                ? [...values.filter(value => value !== otherActivity), key]
                : values.filter(value => value !== key));
            }} />
            {label}
          </label>)}
        </fieldset>
        </details>
        {(selected.length > 0 || hasDateFilter || hasStudentFilters) && <button type="button" className="class-record-action"
          onClick={resetFilters}>Xóa bộ lọc</button>}
      </div>
      {selected.includes("absent") && details && !details.attendance.some(row => row.status !== "not_marked") &&
        <p className="class-record-note">Chưa có bản ghi điểm danh trong khoảng này. Chưa thể xác định ai vắng từ 2 buổi.</p>}
      {data && Object.values(data).includes(null) && <p>Thiếu một số nguồn dữ liệu. Chỉ hiện kết quả có đủ bằng chứng cho các điều kiện đã chọn.</p>}
      <StudentResults details={details} candidates={candidates} selected={selected} courseId={courseId}
        onViewStudent={onViewStudent} />
    </div>}
    {!studentTab && data && (data[tab] === null
      ? <p role="status">Nguồn dữ liệu cho mục này chưa khả dụng.</p>
      : tab !== "attendance" && <section className="class-record-drilldown" ref={detailPanel} aria-label="Danh sách chi tiết sinh viên">
        <div className="class-result-toolbar">
          <h3 id="class-detail-list" className="class-detail-record-heading" tabIndex={-1}>Danh sách chi tiết sinh viên</h3>
          {periodFilter}
        </div>
        {hasList && <Records tab={tab} details={details} students={students} onViewStudent={onViewStudent}
          item={item} setItem={id => setFilters({ item: id })}
          status={filters.status || ""} setStatus={status => setFilters(current => ({ ...current, status }))}
          topic={topic} wrongOnly={Boolean(topic && filters.wrongOnly)} byCompletion={byCompletion} hasDateFilter={hasDateFilter}
          onTopicChange={name => setFilters(current => ({ ...current, topic: name, wrongOnly: false }))}
          onReset={resetFilters} />}
      </section>)}
  </section>;
}
