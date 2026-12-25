-- Preserve original warehouse and Moodle rows. Store evidence from the raw Moodle export separately.
USE lms_datawarehouse;
CREATE TABLE IF NOT EXISTS Student_Activity_Timing (
    Activity_Key INT PRIMARY KEY,
    Due_Date_Key INT NULL,
    FOREIGN KEY (Activity_Key) REFERENCES Dim_Activity(Activity_Key) ON DELETE CASCADE,
    FOREIGN KEY (Due_Date_Key) REFERENCES Dim_Date(Date_Key)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS Student_Submission_Timing (
    Submission_Key BIGINT PRIMARY KEY,
    Submit_Date_Key INT NULL,
    Due_Date_Key INT NULL,
    Is_Submitted_On_Time BOOLEAN NULL,
    FOREIGN KEY (Submission_Key) REFERENCES Fact_Assignment_Submission(Submission_Key) ON DELETE CASCADE,
    FOREIGN KEY (Submit_Date_Key) REFERENCES Dim_Date(Date_Key),
    FOREIGN KEY (Due_Date_Key) REFERENCES Dim_Date(Date_Key)
) ENGINE=InnoDB;
CREATE OR REPLACE VIEW Student_Activity_Verified AS
SELECT a.Activity_Key,a.Moodle_Module_ID,a.Course_Key,a.Activity_Type,a.Activity_Name,
       CASE WHEN e.Activity_Key IS NOT NULL THEN e.Due_Date_Key
            WHEN a.Activity_Type='assign' AND a.Due_Date_Key=20261130 THEN NULL
            ELSE a.Due_Date_Key END AS Due_Date_Key,a.Max_Grade,a.Is_Visible
FROM Dim_Activity a LEFT JOIN Student_Activity_Timing e USING(Activity_Key);
CREATE OR REPLACE VIEW Student_Submission_Verified AS
SELECT f.Submission_Key,f.User_Key,f.Course_Key,f.Activity_Key,
       CASE WHEN e.Submission_Key IS NOT NULL THEN e.Submit_Date_Key
            WHEN f.Due_Date_Key IS NULL AND a.Due_Date_Key=20261130 THEN NULL
            ELSE f.Submit_Date_Key END AS Submit_Date_Key,
       CASE WHEN e.Submission_Key IS NOT NULL THEN e.Due_Date_Key
            ELSE f.Due_Date_Key END AS Due_Date_Key,
       f.Attempt_Number,f.Submission_Status,
       CASE WHEN e.Submission_Key IS NOT NULL THEN e.Is_Submitted_On_Time
            WHEN f.Submission_Status<>'submitted' OR f.Due_Date_Key IS NULL OR f.Submit_Date_Key IS NULL THEN NULL
            WHEN f.Submit_Date_Key<f.Due_Date_Key THEN TRUE
            WHEN f.Submit_Date_Key>f.Due_Date_Key THEN FALSE
            ELSE f.Is_Submitted_On_Time END AS Is_Submitted_On_Time,
       f.Grade,f.Is_Graded,f.Feedback_Comment
FROM Fact_Assignment_Submission f JOIN Dim_Activity a USING(Activity_Key)
LEFT JOIN Student_Submission_Timing e USING(Submission_Key);
