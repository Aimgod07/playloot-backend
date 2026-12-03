ALTER TABLE play_sessions ADD COLUMN closed_at TEXT;
CREATE INDEX IF NOT EXISTS play_active ON play_sessions(user_id,claimed,closed_at,last_seen_at);
