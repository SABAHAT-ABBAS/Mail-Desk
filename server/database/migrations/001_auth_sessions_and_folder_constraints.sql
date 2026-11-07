USE maildesk;

CREATE TABLE IF NOT EXISTS schema_migrations (
  version VARCHAR(64) NOT NULL,
  name VARCHAR(255) NOT NULL,
  applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (version)
);

CREATE TABLE IF NOT EXISTS auth_sessions (
  jti CHAR(36) NOT NULL,
  user_id INT UNSIGNED NOT NULL,
  expires_at DATETIME NOT NULL,
  revoked_at DATETIME DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (jti),
  KEY idx_auth_sessions_user_expiry (user_id, expires_at),
  CONSTRAINT fk_auth_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

UPDATE messages SET body = COALESCE(preview, '') WHERE body IS NULL;

ALTER TABLE messages
  MODIFY COLUMN recipient VARCHAR(160) NOT NULL DEFAULT '',
  MODIFY COLUMN body MEDIUMTEXT NOT NULL,
  MODIFY COLUMN folder ENUM('inbox', 'sent', 'drafts', 'archive', 'spam', 'trash') NOT NULL DEFAULT 'inbox',
  MODIFY COLUMN previous_folder ENUM('inbox', 'sent', 'drafts', 'archive', 'spam', 'trash') DEFAULT NULL;

SET @index_exists = (
  SELECT COUNT(*) FROM information_schema.statistics
  WHERE table_schema = DATABASE() AND table_name = 'messages'
    AND index_name = 'idx_messages_user_folder_created'
);
SET @migration_sql = IF(
  @index_exists = 0,
  'ALTER TABLE messages ADD INDEX idx_messages_user_folder_created (user_id, folder, created_at)',
  'SELECT 1'
);
PREPARE migration_statement FROM @migration_sql;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

SET @index_exists = (
  SELECT COUNT(*) FROM information_schema.statistics
  WHERE table_schema = DATABASE() AND table_name = 'messages'
    AND index_name = 'idx_messages_user_starred'
);
SET @migration_sql = IF(
  @index_exists = 0,
  'ALTER TABLE messages ADD INDEX idx_messages_user_starred (user_id, is_starred, created_at)',
  'SELECT 1'
);
PREPARE migration_statement FROM @migration_sql;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

SET @index_exists = (
  SELECT COUNT(*) FROM information_schema.statistics
  WHERE table_schema = DATABASE() AND table_name = 'messages'
    AND index_name = 'idx_messages_user_important'
);
SET @migration_sql = IF(
  @index_exists = 0,
  'ALTER TABLE messages ADD INDEX idx_messages_user_important (user_id, is_important, created_at)',
  'SELECT 1'
);
PREPARE migration_statement FROM @migration_sql;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

INSERT IGNORE INTO schema_migrations (version, name)
VALUES ('001', 'auth_sessions_and_folder_constraints');
