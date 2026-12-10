-- Preserve existing grade records while upgrading the definitions from migrations 35 and 37.
ALTER TABLE web_grade_confirmation MODIFY Score DECIMAL(6,2) NOT NULL;
ALTER TABLE web_grade_ingest_state MODIFY Revision BIGINT NOT NULL DEFAULT 1;

SET @lms_ddl = IF(EXISTS(
    SELECT 1 FROM information_schema.KEY_COLUMN_USAGE
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'web_grade_confirmation'
      AND COLUMN_NAME = 'Course_Key' AND REFERENCED_TABLE_SCHEMA = DATABASE()
      AND LOWER(REFERENCED_TABLE_NAME) = LOWER('Dim_Course')
), 'DO 0', 'ALTER TABLE web_grade_confirmation ADD CONSTRAINT fk_lms_grade_confirmation_course FOREIGN KEY (Course_Key) REFERENCES Dim_Course (Course_Key)');
PREPARE lms_ddl FROM @lms_ddl;
EXECUTE lms_ddl;
DEALLOCATE PREPARE lms_ddl;

SET @lms_ddl = IF(EXISTS(
    SELECT 1 FROM information_schema.KEY_COLUMN_USAGE
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'web_grade_confirmation'
      AND COLUMN_NAME = 'User_Key' AND REFERENCED_TABLE_SCHEMA = DATABASE()
      AND LOWER(REFERENCED_TABLE_NAME) = LOWER('Dim_User')
), 'DO 0', 'ALTER TABLE web_grade_confirmation ADD CONSTRAINT fk_lms_grade_confirmation_user FOREIGN KEY (User_Key) REFERENCES Dim_User (User_Key)');
PREPARE lms_ddl FROM @lms_ddl;
EXECUTE lms_ddl;
DEALLOCATE PREPARE lms_ddl;

SET @lms_ddl = IF(EXISTS(
    SELECT 1 FROM information_schema.KEY_COLUMN_USAGE
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'web_grade_ingest_state'
      AND COLUMN_NAME = 'Course_Key' AND REFERENCED_TABLE_SCHEMA = DATABASE()
      AND LOWER(REFERENCED_TABLE_NAME) = LOWER('Dim_Course')
), 'DO 0', 'ALTER TABLE web_grade_ingest_state ADD CONSTRAINT fk_lms_grade_state_course FOREIGN KEY (Course_Key) REFERENCES Dim_Course (Course_Key)');
PREPARE lms_ddl FROM @lms_ddl;
EXECUTE lms_ddl;
DEALLOCATE PREPARE lms_ddl;

SET @lms_ddl = IF(EXISTS(
    SELECT 1 FROM information_schema.KEY_COLUMN_USAGE
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'web_grade_import_log'
      AND COLUMN_NAME = 'Course_Key' AND REFERENCED_TABLE_SCHEMA = DATABASE()
      AND LOWER(REFERENCED_TABLE_NAME) = LOWER('Dim_Course')
), 'DO 0', 'ALTER TABLE web_grade_import_log ADD CONSTRAINT fk_lms_grade_log_course FOREIGN KEY (Course_Key) REFERENCES Dim_Course (Course_Key)');
PREPARE lms_ddl FROM @lms_ddl;
EXECUTE lms_ddl;
DEALLOCATE PREPARE lms_ddl;

SET @lms_ddl = IF(EXISTS(
    SELECT 1 FROM information_schema.KEY_COLUMN_USAGE
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'web_grade_import_log'
      AND COLUMN_NAME = 'Item_Key' AND REFERENCED_TABLE_SCHEMA = DATABASE()
      AND LOWER(REFERENCED_TABLE_NAME) = LOWER('dim_teacher_grade_item')
), 'DO 0', 'ALTER TABLE web_grade_import_log ADD CONSTRAINT fk_lms_grade_log_item FOREIGN KEY (Item_Key) REFERENCES dim_teacher_grade_item (Item_Key)');
PREPARE lms_ddl FROM @lms_ddl;
EXECUTE lms_ddl;
DEALLOCATE PREPARE lms_ddl;
