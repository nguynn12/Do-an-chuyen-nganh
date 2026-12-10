import { displayDate } from "./studentFormat.js";

const DAY_MS = 86_400_000;
export const UPCOMING_DAYS = 3;

const lmsDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit",
});

function calendarDay(value) {
  const [day, month, year] = displayDate(value).split("/").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
    ? date.getTime() / DAY_MS : null;
}

export function currentLmsDay(now = new Date()) {
  const parts = Object.fromEntries(lmsDate.formatToParts(now).map(({ type, value }) => [type, value]));
  return calendarDay([parts.year, parts.month, parts.day].join("-"));
}

export function submissionDeadline(item, state, today) {
  if (state !== "draft" && state !== "unsubmitted") return null;
  const day = calendarDay(item.Due_Date);
  if (day == null) return null;
  const daysLeft = day - today;
  return {
    day,
    daysLeft,
    urgency: daysLeft < 0 ? "overdue" : daysLeft <= UPCOMING_DAYS ? "due-soon" : null,
  };
}

function priority(item) {
  if (item.deadline?.urgency === "overdue") return 0;
  if (item.deadline?.urgency === "due-soon") return 1;
  if (item.state === "draft" || item.state === "unsubmitted") return 2;
  return item.state === "late" ? 3 : 4;
}

export function compareSubmissions(left, right) {
  const group = priority(left);
  const byGroup = group - priority(right);
  if (byGroup || group >= 3) return byGroup;
  const leftDay = left.deadline?.day ?? Infinity;
  const rightDay = right.deadline?.day ?? Infinity;
  if (leftDay === rightDay) return 0;
  return group === 0 ? rightDay - leftDay : leftDay - rightDay;
}
