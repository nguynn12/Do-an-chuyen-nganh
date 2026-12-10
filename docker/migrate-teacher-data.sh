#!/bin/sh
set -eu

root=${LMS_MIGRATION_ROOT:-/lms}

for file in \
  Database/17_create_attendance_source.sql \
  Database/19_create_attendance_warehouse.sql \
  Database/22_create_quiz_analytics_source.sql \
  Database/24_create_quiz_analytics_warehouse.sql \
  Database/34_create_ai_dashboard_tables.sql \
  Database/43_upgrade_teacher_grade_storage.sql \
  Database/36_grade_override_view.sql \
  Database/38_learning_alert_state.sql \
  Database/39_student_support_followup.sql \
  Database/40_reconcile_draft_submissions.sql \
  Database/41_align_class_powerbi.sql
do
  printf 'LMS: %s\n' "$file"
  MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql --protocol=socket --user=root \
    --database="$MYSQL_DATABASE" --default-character-set=utf8mb4 < "$root/$file"
done
