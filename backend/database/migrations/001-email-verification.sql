-- Apply once to databases created before security hardening.
ALTER TABLE `user` ADD COLUMN email_verified_at BIGINT NULL;

CREATE TABLE IF NOT EXISTS email_verification (
    token_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
    email VARCHAR(150) NOT NULL,
    user_id INT NULL,
    expires_at BIGINT NOT NULL,
    INDEX email_verification_expiry (expires_at),
    INDEX email_verification_user (user_id),
    FOREIGN KEY (user_id) REFERENCES `user` (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
