// Normalize graded activities to a common 0-100 scale before aggregating.
export const gradePercentSql = `CASE
  WHEN Grade IS NULL THEN NULL
  WHEN Max_Grade > 0 THEN LEAST(100, GREATEST(0, Grade / Max_Grade * 100))
  WHEN Grade_Percentage BETWEEN 0 AND 100 THEN Grade_Percentage
END`;

// Prefer an actually submitted attempt over drafts, then take the latest attempt.
export const submissionAttemptOrder =
  "(Submission_Status = 'submitted') DESC, Attempt_Number DESC, Submission_Key DESC";
