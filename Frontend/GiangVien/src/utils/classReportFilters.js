const warehouse = table => `lms_datawarehouse ${table}`;
const target = (table, column) => ({ table, column });
const basic = (field, values) => ({
  $schema: "https://powerbi.com/product/schema#basic", filterType: 1,
  target: field, operator: "In", values,
});

const endOfDay = day => {
  const next = new Date(`${day}T00:00:00.000Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString();
};
const localDayStart = day => Date.parse(`${day}T00:00:00+07:00`) / 1000;
const dayNumber = day => Number(day.replaceAll("-", ""));

function dateRange(field, from, to, kind) {
  const conditions = [];
  if (from) conditions.push({
    operator: "GreaterThanOrEqual",
    value: kind === "key" ? dayNumber(from) : kind === "unix" ? localDayStart(from) : `${from}T00:00:00.000Z`,
  });
  if (to) conditions.push({
    operator: kind === "key" ? "LessThanOrEqual" : "LessThan",
    value: kind === "key" ? dayNumber(to) : kind === "unix" ? localDayStart(to) + 86400 : endOfDay(to),
  });
  if (!from && kind !== "date") conditions.unshift({ operator: "GreaterThan", value: 0 });
  return {
    $schema: "https://powerbi.com/product/schema#advanced", filterType: 0,
    target: field, logicalOperator: "And", conditions,
  };
}

export function buildClassReportFilters(tab, quizPage, selection) {
  const filters = [];
  const { from, to, item, items, status, topic, wrongOnly, attendanceStudents } = selection ?? {};
  if (from && to && from > to) return { filters, notice: "" };
  const hasDate = Boolean(from || to);
  const ids = [...new Set((items ?? (item ? [item] : [])).map(Number))]
    .filter(id => Number.isSafeInteger(id) && id > 0);
  let notice = "";
  if (tab === "attendance") {
    const session = warehouse("dim_attendance_session");
    if (hasDate) filters.push(dateRange(target(session, "Session_Date"), from, to, "date"));
    if (ids.length) filters.push(basic(target(session, "Source_Attendance_Session_ID"), ids));
    if (status) {
      if (attendanceStudents) {
        const students = [...new Set(attendanceStudents)].filter(Boolean);
        filters.push(students.length
          ? basic(target(warehouse("dim_user"), "Username"), students)
          : basic(target(session, "Source_Attendance_Session_ID"), [-1]));
      } else {
        filters.push(basic(target(warehouse("fact_attendance"), "Attendance_Status"), [status]));
      }
    }
  }
  if (tab === "assignments") {
    const table = "StudentAssignmentStatus";
    if (hasDate) filters.push(dateRange(target(table, "Web_Deadline_Key"), from, to, "key"));
    if (ids.length) filters.push(basic(target(table, "Web_Assignment_ID"), ids));
    if (status) {
      const isSubmissionGroup = ["ontime", "late", "undated", "unsubmitted"].includes(status);
      filters.push(basic(target(table, isSubmissionGroup ? "Web_Submission_Group" : "Web_Status"), [status]));
    }
  }
  if (tab === "quiz") {
    const quiz = warehouse("dim_quiz");
    const answers = warehouse("fact_question_attempt");
    const byCompletion = quizPage === "KNOWLEDGE_GAP";
    if (hasDate) filters.push(byCompletion
      ? dateRange(target(answers, "Attempt_Finish"), from, to, "date")
      : dateRange(target(quiz, "Time_Close"), from, to, "unix"));
    if (ids.length) filters.push(basic(target(quiz, "Source_Quiz_ID"), ids));
    if (topic) filters.push(basic(target(warehouse("dim_question"), "Knowledge_Topic"), [topic]));
    if (status && status !== "done") notice = "Trạng thái quiz này chỉ có trong danh sách web. Biểu đồ Power BI tổng hợp các lượt đã hoàn tất.";
    else if (wrongOnly) notice = "Danh sách đang lọc sinh viên trả lời sai. Biểu đồ vẫn tính các câu đúng và sai trong chủ đề.";
  }
  return { filters, notice };
}

const fieldKey = filter => `${filter.target?.table ?? ""}/${filter.target?.column ?? ""}`.toLowerCase();
const hasField = (filters, filter) => filters.some(candidate => fieldKey(candidate) === fieldKey(filter));

function equivalentFilter(actual, expected) {
  if (fieldKey(actual) !== fieldKey(expected)) return false;
  if (expected.values) {
    return actual.operator === expected.operator && actual.values?.length === expected.values.length &&
      expected.values.every(value => actual.values.includes(value));
  }
  return actual.conditions?.length === expected.conditions.length && expected.conditions.every(condition =>
    actual.conditions.some(received => received.operator === condition.operator &&
      (received.value === condition.value ||
        (typeof received.value === "string" && typeof condition.value === "string" &&
          Date.parse(received.value) === Date.parse(condition.value)))));
}

export async function syncClassReportPage(page, filters = [], previous) {
  if (!filters.length && !previous) return undefined;
  const current = await page.getFilters();
  const baseline = [
    ...current.filter(filter => !hasField(previous?.filters ?? [], filter)),
    ...(previous?.replaced ?? []),
  ];
  const replaced = baseline.filter(filter => hasField(filters, filter));
  try {
    await page.setFilters([...baseline.filter(filter => !hasField(filters, filter)), ...filters]);
    const applied = await page.getFilters();
    if (filters.some(filter => !applied.some(candidate => equivalentFilter(candidate, filter)))) {
      throw new Error("Power BI did not confirm the page filters.");
    }
  } catch (error) {
    await page.setFilters(current).catch(() => {});
    throw error;
  }
  return filters.length ? { filters, replaced } : undefined;
}
