export function numericValue(value) {
  if (value == null || (typeof value === "string" && !value.trim())) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

const decimal = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2, useGrouping: false });

export function displayNumber(value, suffix = "") {
  const number = numericValue(value);
  return number == null ? "—" : decimal.format(number) + suffix;
}

export function displayDate(value) {
  if (typeof value !== "string") return "—";
  const parts = value.match(/^(\d{4})-(\d{2})-(\d{2})(?:$|[T ])/);
  if (parts) return [parts[3], parts[2], parts[1]].join("/");
  return /^\d{2}\/\d{2}\/\d{4}$/.test(value) ? value : "—";
}

export function gradePercentage(item) {
  const grade = numericValue(item.Grade);
  const max = numericValue(item.Max_Grade);
  if (grade == null) return null;
  const recorded = numericValue(item.Grade_Percentage);
  const percentage = recorded != null && recorded >= 0 && recorded <= 100
    ? recorded
    : max > 0 ? (grade / max) * 100 : null;
  return percentage == null ? null : Math.min(100, Math.max(0, percentage));
}

export function activityLabel(type) {
  return ({ assign: "Bài tập", assignment: "Bài tập", quiz: "Trắc nghiệm", mod: "Bài quá trình" })[String(type ?? "").toLowerCase()] ?? "Đánh giá";
}
