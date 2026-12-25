# syntax=docker/dockerfile:1
FROM mysql:8.0.46
COPY Database/27_create_teacher_grade_simulator.sql \
     Database/28_create_teacher_grade_warehouse.sql \
     Database/30_upgrade_teacher_grade_simulator.sql \
     Database/31_create_assignment_management.sql \
     Database/35_grade_web_persistence.sql \
     Database/37_grade_ingestion.sql \
     Database/38_create_student_forum.sql \
     Database/39_create_forum_reply_hearts.sql \
     Database/40_extend_moodle_quiz_question_source.sql \
     Database/41_create_fact_quiz_question_attempt.sql \
     Database/42_seed_student_forum_members.sql \
     Database/44_extend_forum_scopes.sql \
     Database/45_create_forum_sample_author.sql \
     Database/48_create_forum_sample_reply_heart.sql \
     Database/51_student_submission_timing.sql /lms/Database/
COPY Database/demo/46_seed_school_forum_demo.sql \
     Database/demo/47_seed_local_forum_demo.sql \
     Database/demo/49_seed_forum_demo_hearts.sql \
     Database/demo/50_spread_forum_demo_timestamps.sql /lms/Database/demo/
COPY Database/17_create_attendance_source.sql \
     Database/19_create_attendance_warehouse.sql \
     Database/22_create_quiz_analytics_source.sql \
     Database/24_create_quiz_analytics_warehouse.sql \
     Database/34_create_ai_dashboard_tables.sql \
     Database/36_grade_override_view.sql \
     Database/38_learning_alert_state.sql \
     Database/39_student_support_followup.sql \
     Database/40_reconcile_draft_submissions.sql \
     Database/41_align_class_powerbi.sql \
     Database/43_upgrade_teacher_grade_storage.sql /lms/Database/
COPY --chmod=0755 docker/migrate-teacher-data.sh /lms/migrate-teacher-data.sh
COPY --chmod=0755 docker/migrate-student-data.sh /lms/migrate-student-data.sh
COPY docker/remove-demo-data.sql /lms/remove-demo-data.sql
COPY --chmod=0755 docker/init-windows-data.sh /docker-entrypoint-initdb.d/10-lms-data.sh
