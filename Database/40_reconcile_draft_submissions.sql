USE lms_datawarehouse;

UPDATE fact_assignment_submission f
JOIN dim_user u ON u.User_Key = f.User_Key
JOIN dim_activity da ON da.Activity_Key = f.Activity_Key AND da.Course_Key = f.Course_Key
JOIN lms_moodle_source.mdl_course_modules cm ON cm.id = da.Moodle_Module_ID
JOIN lms_moodle_source.mdl_modules m ON m.id = cm.module AND m.name = 'assign'
JOIN lms_moodle_source.mdl_assign_submission s
    ON s.assignment = cm.instance AND s.userid = u.Moodle_User_ID
    AND s.attemptnumber = f.Attempt_Number AND s.latest = 1
SET f.Submission_Status = 'draft',
    f.Submit_Date_Key = NULL,
    f.Is_Submitted_On_Time = NULL
WHERE f.Submission_Status = 'submitted'
    AND f.Submit_Date_Key IS NULL
    AND s.status = 'draft';
