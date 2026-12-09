CREATE TABLE IF NOT EXISTS student_account_activation (
  user_key INT NOT NULL PRIMARY KEY,
  username VARCHAR(100) NOT NULL UNIQUE,
  temporary_hash VARCHAR(255) NOT NULL,
  expires_at DATETIME NOT NULL
);
