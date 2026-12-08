# syntax=docker/dockerfile:1
FROM mysql:8.0.46
COPY Database/27_create_teacher_grade_simulator.sql \
     Database/28_create_teacher_grade_warehouse.sql \
     Database/30_upgrade_teacher_grade_simulator.sql \
     Database/31_create_assignment_management.sql \
     Database/35_grade_web_persistence.sql \
     Database/37_grade_ingestion.sql \
     Database/38_create_student_forum.sql \
     Database/39_create_forum_reply_hearts.sql /lms/Database/
COPY docker/remove-demo-data.sql /lms/remove-demo-data.sql
COPY --chmod=0755 docker/init-windows-data.sh /docker-entrypoint-initdb.d/10-lms-data.sh
