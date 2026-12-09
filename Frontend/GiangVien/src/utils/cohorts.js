const ALL_COHORTS = { value: "ALL", label: "Tất cả khóa" };

export function normalizeCohort(value) {
  const text = String(value ?? "").trim().toUpperCase();
  const match = /^(?:CTK|K)?([1-9]\d{1,2})$/.exec(text);
  return match ? `K${match[1]}` : text;
}

export function formatCohortLabel(value) {
  const code = normalizeCohort(value);
  if (code === "ALL") return ALL_COHORTS.label;
  return /^K[1-9]\d{1,2}$/.test(code) ? `CT${code}` : code;
}

export function getCourseCohortOptions(rows) {
  const codes = (Array.isArray(rows) ? rows : [])
    .map((row) => normalizeCohort(row.cohort ?? row.Cohort))
    .filter((code) => /^K[1-9]\d{1,2}$/.test(code));

  return [
    ALL_COHORTS,
    ...[...new Set(codes)].map((value) => ({ value, label: formatCohortLabel(value) })),
  ];
}

export function getPowerBiCohortValues(value) {
  const code = normalizeCohort(value);
  if (!code || code === "ALL") return [];
  return /^K[1-9]\d{1,2}$/.test(code) ? [code, formatCohortLabel(code)] : [code];
}
