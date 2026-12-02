CREATE TABLE IF NOT EXISTS `user`
(
    id
    INT
    NOT
    NULL
    AUTO_INCREMENT
    PRIMARY
    KEY,
    name
    VARCHAR
(
    50
) NOT NULL,
    email VARCHAR
(
    150
) NOT NULL UNIQUE,
    password VARCHAR
(
    250
) NOT NULL,
    email_verified_at BIGINT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS sessions
(
    token_hash
    CHAR
(
    64
) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
    user_id INT NOT NULL,
    expires_at BIGINT NOT NULL,
    INDEX sessions_user_idx
(
    user_id
),
    INDEX sessions_expiry_idx
(
    expires_at
),
    FOREIGN KEY
(
    user_id
) REFERENCES `user`
(
    id
) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS password_recovery
(
    user_id
    INT NOT NULL,
    request_hash
    CHAR
(
    64
) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
    code_hash CHAR
(
    64
) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    expires_at BIGINT NOT NULL,
    attempts INT NOT NULL DEFAULT 0,
    verified_hash CHAR
(
    64
) CHARACTER SET ascii COLLATE ascii_bin UNIQUE,
    INDEX recovery_user_idx (user_id),
    INDEX recovery_expiry_idx (expires_at),
    FOREIGN KEY
(
    user_id
) REFERENCES `user`
(
    id
) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS user_statistic_texts
(
    id
    INT
    NOT
    NULL
    AUTO_INCREMENT
    PRIMARY
    KEY,
    user_id
    INT
    NOT
    NULL,
    timestamp
    VARCHAR
(
    20
) NOT NULL,
    value TEXT NOT NULL,
    INDEX texts_user_timestamp
(
    user_id,
    timestamp
),
    FOREIGN KEY
(
    user_id
) REFERENCES `user`
(
    id
) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS user_statistic_typing
(
    id
    INT
    NOT
    NULL
    AUTO_INCREMENT
    PRIMARY
    KEY,
    user_id
    INT
    NOT
    NULL,
    timestamp
    VARCHAR
(
    20
) NOT NULL,
    char_value VARCHAR
(
    10
) NOT NULL,
    speed_value INT NOT NULL,
    accuracy_value INT NOT NULL,
    total_number INT NOT NULL,
    count_mistakes INT NOT NULL DEFAULT 0,
    INDEX typing_user_timestamp
(
    user_id,
    timestamp
),
    FOREIGN KEY
(
    user_id
) REFERENCES `user`
(
    id
) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS email_verification (
    token_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
    email VARCHAR(150) NOT NULL,
    user_id INT NULL,
    expires_at BIGINT NOT NULL,
    INDEX email_verification_expiry (expires_at),
    INDEX email_verification_user (user_id),
    FOREIGN KEY (user_id) REFERENCES `user` (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
