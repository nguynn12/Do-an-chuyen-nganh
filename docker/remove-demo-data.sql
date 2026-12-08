GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES
ON lms_moodle_source.* TO 'lms_app'@'%';

USE lms_datawarehouse;
START TRANSACTION;

-- Match both the Moodle ID and the seed code. Some real exports reuse these IDs.
CREATE TEMPORARY TABLE demo_courses AS
SELECT Course_Key, Moodle_Course_ID
FROM Dim_Course
WHERE (Moodle_Course_ID, UPPER(Course_Code)) IN
    ((101, 'CS301'), (102, 'WEB302'), (103, 'GAME401'), (104, 'AI401'));

CREATE TEMPORARY TABLE demo_students AS
SELECT User_Key, Moodle_User_ID
FROM Dim_User
WHERE Moodle_User_ID BETWEEN 101 AND 112
  AND LOWER(Username) REGEXP '^sv23100(0[1-9]|1[0-2])$';

CREATE TEMPORARY TABLE demo_activities AS
SELECT activity.Activity_Key
FROM Dim_Activity activity
JOIN demo_courses course USING (Course_Key);

DELETE row_data FROM Fact_Assignment_Submission row_data
LEFT JOIN demo_courses course USING (Course_Key)
LEFT JOIN demo_students student USING (User_Key)
LEFT JOIN demo_activities activity USING (Activity_Key)
WHERE course.Course_Key IS NOT NULL OR student.User_Key IS NOT NULL OR activity.Activity_Key IS NOT NULL;

DELETE row_data FROM Fact_Course_Grade row_data
LEFT JOIN demo_courses course USING (Course_Key)
LEFT JOIN demo_students student USING (User_Key)
LEFT JOIN demo_activities activity USING (Activity_Key)
WHERE course.Course_Key IS NOT NULL OR student.User_Key IS NOT NULL OR activity.Activity_Key IS NOT NULL;

DELETE row_data FROM Fact_Module_Engagement row_data
LEFT JOIN demo_courses course USING (Course_Key)
LEFT JOIN demo_students student USING (User_Key)
LEFT JOIN demo_activities activity USING (Activity_Key)
WHERE course.Course_Key IS NOT NULL OR student.User_Key IS NOT NULL OR activity.Activity_Key IS NOT NULL;

DELETE row_data FROM Fact_Attendance row_data
LEFT JOIN demo_courses course USING (Course_Key)
LEFT JOIN demo_students student USING (User_Key)
WHERE course.Course_Key IS NOT NULL OR student.User_Key IS NOT NULL;

DELETE row_data FROM Fact_Daily_Engagement row_data
LEFT JOIN demo_courses course USING (Course_Key)
LEFT JOIN demo_students student USING (User_Key)
WHERE course.Course_Key IS NOT NULL OR student.User_Key IS NOT NULL;

DELETE row_data FROM Fact_Enrolment row_data
LEFT JOIN demo_courses course USING (Course_Key)
LEFT JOIN demo_students student USING (User_Key)
WHERE course.Course_Key IS NOT NULL OR student.User_Key IS NOT NULL;

DELETE row_data FROM Early_Warning_Eval row_data
LEFT JOIN demo_courses course USING (Course_Key)
LEFT JOIN demo_students student USING (User_Key)
WHERE course.Course_Key IS NOT NULL OR student.User_Key IS NOT NULL;

DELETE row_data FROM fact_notification row_data
LEFT JOIN demo_courses course ON row_data.course_id = course.Course_Key
LEFT JOIN demo_students student ON row_data.recipient_user_id = student.User_Key
WHERE course.Course_Key IS NOT NULL OR student.User_Key IS NOT NULL;

DELETE row_data FROM Correlation_Result row_data JOIN demo_courses course USING (Course_Key);
DELETE row_data FROM Dim_Activity row_data JOIN demo_activities activity USING (Activity_Key);
DELETE row_data FROM App_Learning_Alert_State row_data JOIN demo_students student USING (User_Key);
DELETE row_data FROM App_User_Account row_data JOIN demo_students student USING (User_Key);
DELETE row_data FROM Teacher_Schedule row_data
JOIN demo_students student ON row_data.Teacher_User_Key = student.User_Key;
DELETE row_data FROM Dim_User row_data JOIN demo_students student USING (User_Key);
DELETE row_data FROM Dim_Course row_data JOIN demo_courses course USING (Course_Key);

CREATE TEMPORARY TABLE demo_source_courses AS
SELECT id FROM lms_moodle_source.mdl_course
WHERE (id, UPPER(shortname)) IN
    ((101, 'CS301'), (102, 'WEB302'), (103, 'GAME401'), (104, 'AI401'));

CREATE TEMPORARY TABLE demo_source_students AS
SELECT id FROM lms_moodle_source.mdl_user
WHERE id BETWEEN 101 AND 112 AND LOWER(username) REGEXP '^sv23100(0[1-9]|1[0-2])$';

CREATE TEMPORARY TABLE demo_source_modules AS
SELECT module.id FROM lms_moodle_source.mdl_course_modules module
JOIN demo_source_courses course ON module.course = course.id;

CREATE TEMPORARY TABLE demo_contexts AS
SELECT ctx.id FROM lms_moodle_source.mdl_context ctx
JOIN demo_source_courses course ON ctx.contextlevel = 50 AND ctx.instanceid = course.id;

INSERT INTO demo_contexts (id)
SELECT ctx.id FROM lms_moodle_source.mdl_context ctx
JOIN demo_source_modules module ON ctx.contextlevel = 70 AND ctx.instanceid = module.id;

DELETE row_data FROM lms_moodle_source.mdl_role_assignments row_data
LEFT JOIN demo_contexts ctx ON row_data.contextid = ctx.id
LEFT JOIN demo_source_students student ON row_data.userid = student.id
WHERE ctx.id IS NOT NULL OR student.id IS NOT NULL;

DELETE row_data FROM lms_moodle_source.mdl_user_enrolments row_data
JOIN lms_moodle_source.mdl_enrol enrol ON row_data.enrolid = enrol.id
LEFT JOIN demo_source_courses course ON enrol.courseid = course.id
LEFT JOIN demo_source_students student ON row_data.userid = student.id
WHERE course.id IS NOT NULL OR student.id IS NOT NULL;

DELETE row_data FROM lms_moodle_source.mdl_local_module_daily_engagement row_data
LEFT JOIN demo_source_modules module ON row_data.coursemoduleid = module.id
LEFT JOIN demo_source_courses course ON row_data.courseid = course.id
LEFT JOIN demo_source_students student ON row_data.userid = student.id
WHERE course.id IS NOT NULL OR student.id IS NOT NULL OR module.id IS NOT NULL;

DELETE row_data FROM lms_moodle_source.mdl_local_course_daily_engagement row_data
LEFT JOIN demo_source_courses course ON row_data.courseid = course.id
LEFT JOIN demo_source_students student ON row_data.userid = student.id
WHERE course.id IS NOT NULL OR student.id IS NOT NULL;

DELETE row_data FROM lms_moodle_source.mdl_grade_grades row_data
JOIN lms_moodle_source.mdl_grade_items item ON row_data.itemid = item.id
LEFT JOIN demo_source_courses course ON item.courseid = course.id
LEFT JOIN demo_source_students student ON row_data.userid = student.id
WHERE course.id IS NOT NULL OR student.id IS NOT NULL;

DELETE row_data FROM lms_moodle_source.mdl_assignfeedback_comments row_data
LEFT JOIN lms_moodle_source.mdl_assign_grades grade ON row_data.grade = grade.id
JOIN lms_moodle_source.mdl_assign assignment ON row_data.assignment = assignment.id
LEFT JOIN demo_source_courses course ON assignment.course = course.id
LEFT JOIN demo_source_students student ON grade.userid = student.id
WHERE course.id IS NOT NULL OR student.id IS NOT NULL;

DELETE row_data FROM lms_moodle_source.mdl_assign_grades row_data
JOIN lms_moodle_source.mdl_assign assignment ON row_data.assignment = assignment.id
LEFT JOIN demo_source_courses course ON assignment.course = course.id
LEFT JOIN demo_source_students student ON row_data.userid = student.id
WHERE course.id IS NOT NULL OR student.id IS NOT NULL;

DELETE row_data FROM lms_moodle_source.mdl_assign_submission row_data
JOIN lms_moodle_source.mdl_assign assignment ON row_data.assignment = assignment.id
LEFT JOIN demo_source_courses course ON assignment.course = course.id
LEFT JOIN demo_source_students student ON row_data.userid = student.id
WHERE course.id IS NOT NULL OR student.id IS NOT NULL;

DELETE row_data FROM lms_moodle_source.mdl_grade_items row_data JOIN demo_source_courses course ON row_data.courseid = course.id;
DELETE row_data FROM lms_moodle_source.mdl_course_modules row_data JOIN demo_source_modules module USING (id);
DELETE row_data FROM lms_moodle_source.mdl_assign row_data JOIN demo_source_courses course ON row_data.course = course.id;
DELETE row_data FROM lms_moodle_source.mdl_quiz row_data JOIN demo_source_courses course ON row_data.course = course.id;
DELETE row_data FROM lms_moodle_source.mdl_page row_data JOIN demo_source_courses course ON row_data.course = course.id;
DELETE row_data FROM lms_moodle_source.mdl_resource row_data JOIN demo_source_courses course ON row_data.course = course.id;
DELETE row_data FROM lms_moodle_source.mdl_url row_data JOIN demo_source_courses course ON row_data.course = course.id;
DELETE row_data FROM lms_moodle_source.mdl_enrol row_data JOIN demo_source_courses course ON row_data.courseid = course.id;
DELETE row_data FROM lms_moodle_source.mdl_context row_data JOIN demo_contexts ctx USING (id);
DELETE row_data FROM lms_moodle_source.mdl_course row_data JOIN demo_source_courses course USING (id);
DELETE row_data FROM lms_moodle_source.mdl_user row_data JOIN demo_source_students student USING (id);

COMMIT;
