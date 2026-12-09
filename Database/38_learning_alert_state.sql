USE lms_datawarehouse;

-- Persist user-specific read/deleted state for stable learning-alert identifiers.
-- No existing warehouse facts or account records are modified.
CREATE TABLE IF NOT EXISTS App_Learning_Alert_State (
    User_Key INT NOT NULL,
    Alert_ID VARCHAR(100) NOT NULL,
    Is_Read TINYINT(1) NOT NULL DEFAULT 0,
    Is_Deleted TINYINT(1) NOT NULL DEFAULT 0,
    Updated_At DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (User_Key, Alert_ID)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
