export function deadlineStatus(row, now) {
  if (!(Number(row.deadline) > 0)) return "missing";
  if (Number(row.deadline) >= now) return "upcoming";
  return Number(row.hasRecords) ? "overdue" : "missing";
}

export function assignmentStatus(row, now) {
  if (row.sourceStatus === "submitted") return Number(row.graded) ? "graded" : "pending";
  if (row.sourceStatus && !["new", "draft"].includes(row.sourceStatus)) return "missing";
  return deadlineStatus(row, now);
}

export function countOverdueAssignments(details) {
  if (!Array.isArray(details?.assignments)) return null;
  const items = new Map();
  for (const row of details.assignments) {
    if (assignmentStatus(row, details.now) !== "overdue") continue;
    const key = String(row.studentId);
    if (!items.has(key)) items.set(key, new Set());
    items.get(key).add(row.itemId);
  }
  return new Map([...items].map(([key, ids]) => [key, ids.size]));
}

const assessments = {
  risk: { level: "cao", label: "Rủi ro cao" },
  warning: { level: "trung bình", label: "Cần theo dõi" },
  unknown: { level: null, label: "Chưa có điểm" },
  good: { level: "thấp", label: "Rủi ro thấp" },
};

export function getStudentAssessment(student) {
  const grade = student?.averageScore;
  const missing = student?.overdueAssignments;
  const reasons = [];
  if (grade != null) reasons.push(`Điểm TB ${Number(grade).toLocaleString("vi-VN")}/10`);
  if (missing != null) reasons.push(`${missing} bài quá hạn chưa nộp`);
  const key = Object.hasOwn(assessments, student?.assessment) ? student.assessment
    : (grade != null && grade < 5) || missing >= 5 ? "risk"
      : (grade != null && grade < 7) || missing >= 3 ? "warning"
        : grade == null || missing == null ? "unknown" : "good";
  return { key, ...assessments[key], reasons };
}
