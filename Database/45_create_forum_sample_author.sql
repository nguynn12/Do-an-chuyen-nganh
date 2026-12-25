-- Sample authors are separate from real student accounts.
USE lms_datawarehouse;
CREATE TABLE IF NOT EXISTS forum_sample_author (
    Request_Key CHAR(36) PRIMARY KEY,
    Display_Name VARCHAR(120) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
