const dateFormat = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });

export const dayOf = (seconds) => Number(seconds) > 0 ? dateFormat.format(new Date(seconds * 1000)) : "";
export const inRange = (day, from, to) => (!from && !to) || Boolean(day && (!from || day >= from) && (!to || day <= to));

export const normalizeSearch = (value) => String(value ?? "").toLowerCase().normalize("NFD")
  .replace(/\p{M}/gu, "").replace(/đ/g, "d").trim();

export function matchesStudent(student, query) {
  return [student.fullName, student.studentCode, student.username]
    .some((value) => normalizeSearch(value).includes(query));
}

export function filterQuizDates(quizRows, topics, from, to, byCompletion) {
  if (!byCompletion) {
    const quizzes = quizRows.filter((row) => inRange(row.day, from, to));
    const visible = new Set(quizzes.map((row) => String(row.itemId)));
    return { quiz: quizzes, topics: topics.filter((row) => visible.has(String(row.itemId))) };
  }

  const completedTopics = topics.filter((row) => inRange(dayOf(row.finishedAt), from, to));
  const key = (row) => `${row.studentId}:${row.itemId}`;
  const days = new Map();
  for (const row of completedTopics) {
    const id = key(row);
    const day = dayOf(row.finishedAt);
    if (!days.has(id) || day > days.get(id)) days.set(id, day);
  }
  return {
    quiz: quizRows.filter((row) => days.has(key(row))).map((row) => ({ ...row, day: days.get(key(row)) })),
    topics: completedTopics,
  };
}

export function matchesAttendanceStatus(sessions, marks, status, mode) {
  if (!status) return true;
  const matches = (session) => marks.get(session.itemId) === status;
  return mode === "all" ? sessions.every(matches) : sessions.some(matches);
}

function csvCell(value) {
  const text = String(value ?? "");
  const safe = /^[\s]*[=+\-@]|^[\t\r\n]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function buildStudentListCsv(students) {
  const rows = [["MSSV", "Họ và tên"], ...students.map((student) => [
    student.studentCode || student.username,
    student.fullName,
  ])];
  return "\uFEFF" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
}
