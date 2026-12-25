#!/bin/sh
set -eu

run_sql() {
  printf 'LMS: %s\n' "$1"
  MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql --protocol=socket --user=root --database="$MYSQL_DATABASE" --default-character-set=utf8mb4 < "/lms/$1"
}

run_sql local-data/windows.sql
run_sql remove-demo-data.sql

# Tạo phần lược đồ ứng dụng bổ sung, không nạp bộ seed Moodle.
for file in \
  Database/27_create_teacher_grade_simulator.sql \
  Database/28_create_teacher_grade_warehouse.sql \
  Database/30_upgrade_teacher_grade_simulator.sql \
  Database/31_create_assignment_management.sql \
  Database/35_grade_web_persistence.sql \
  Database/37_grade_ingestion.sql \
  Database/38_create_student_forum.sql \
  Database/39_create_forum_reply_hearts.sql
do
  run_sql "$file"
done

# Thêm schema Quiz và thành viên Diễn đàn trên cả volume mới và volume hiện có.
/lms/migrate-student-data.sh

if [ "${LMS_SEED_SCHOOL_FORUM_DEMO:-false}" = "true" ]; then
  run_sql Database/demo/46_seed_school_forum_demo.sql
  run_sql Database/demo/47_seed_local_forum_demo.sql
  run_sql Database/demo/49_seed_forum_demo_hearts.sql
  run_sql Database/demo/50_spread_forum_demo_timestamps.sql
fi

/lms/migrate-teacher-data.sh
