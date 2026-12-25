#!/bin/sh
set -eu

# Set LMS_MIGRATION_ROOT to a staged copy of /lms when updating an existing DB container.
root=${LMS_MIGRATION_ROOT:-/lms}

for file in \
  Database/40_extend_moodle_quiz_question_source.sql \
  Database/41_create_fact_quiz_question_attempt.sql \
  Database/42_seed_student_forum_members.sql \
  Database/44_extend_forum_scopes.sql \
  Database/45_create_forum_sample_author.sql \
  Database/48_create_forum_sample_reply_heart.sql \
  Database/51_student_submission_timing.sql
do
  printf 'LMS: %s\n' "$file"
  MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql --protocol=socket --user=root \
    --database="$MYSQL_DATABASE" --default-character-set=utf8mb4 < "$root/$file"
done
