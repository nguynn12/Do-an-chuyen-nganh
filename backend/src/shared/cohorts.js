// Two digits after sv identify the intake year: sv26 corresponds to K50.
export function cohortPattern(value) {
  const code = String(value ?? "").trim().toUpperCase();
  if (code === "ALL") return "%";
  const match = /^(?:CT)?K([1-9][0-9]{1,2})$/.exec(code);
  if (!match) return null;
  const year = Number(match[1]) - 24;
  return year >= 0 && year <= 99 ? `sv${String(year).padStart(2, "0")}%` : null;
}

export const cohortNumberSql = `CASE WHEN LOWER(du.Username) REGEXP '^sv[0-9]{2}'
  THEN CAST(SUBSTRING(du.Username, 3, 2) AS UNSIGNED) + 24 END`;
