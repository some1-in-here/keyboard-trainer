-- Preserve independent recovery requests so new requests cannot invalidate existing codes.
ALTER TABLE password_recovery
    ADD INDEX recovery_user_idx (user_id),
    ADD INDEX recovery_expiry_idx (expires_at);
ALTER TABLE password_recovery DROP PRIMARY KEY, ADD PRIMARY KEY (request_hash);
