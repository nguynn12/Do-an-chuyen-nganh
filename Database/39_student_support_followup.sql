USE lms_datawarehouse;

CREATE TABLE IF NOT EXISTS student_support_followup (
    Course_Key INT NOT NULL,
    Student_User_Key INT NOT NULL,
    Teacher_User_Key INT NOT NULL,
    Support_Status ENUM('pending', 'in_progress', 'closed') NOT NULL,
    Note VARCHAR(2000) NOT NULL,
    Review_Date DATE NULL,
    PRIMARY KEY (Course_Key, Student_User_Key, Teacher_User_Key),
    FOREIGN KEY (Course_Key) REFERENCES Dim_Course (Course_Key),
    FOREIGN KEY (Student_User_Key) REFERENCES Dim_User (User_Key),
    FOREIGN KEY (Teacher_User_Key) REFERENCES Dim_User (User_Key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
