CREATE TABLE IF NOT EXISTS grogame_sessions (
  session_id TEXT PRIMARY KEY REFERENCES play_sessions(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  game_id TEXT NOT NULL, game_title TEXT,
  score INTEGER NOT NULL DEFAULT 0, score_reported INTEGER NOT NULL DEFAULT 0,
  coins_collected INTEGER NOT NULL DEFAULT 0, active_seconds INTEGER NOT NULL DEFAULT 0,
  started_at TEXT NOT NULL DEFAULT (datetime('now')), ended_at TEXT,
  last_seen_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS grogame_sessions_user ON grogame_sessions(user_id, started_at DESC);
CREATE INDEX IF NOT EXISTS grogame_sessions_game ON grogame_sessions(game_id, started_at DESC);
CREATE TABLE IF NOT EXISTS user_blocks (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason TEXT NOT NULL, blocked_at TEXT NOT NULL DEFAULT (datetime('now')),
  unblocked_at TEXT, actor TEXT NOT NULL DEFAULT 'pms-admin'
);
CREATE INDEX IF NOT EXISTS user_blocks_user ON user_blocks(user_id, blocked_at DESC);
CREATE TRIGGER IF NOT EXISTS grogame_time_insert AFTER INSERT ON game_session_time
WHEN EXISTS(SELECT 1 FROM grogame_sessions WHERE session_id=NEW.session_id)
BEGIN UPDATE grogame_sessions SET active_seconds=NEW.seconds,last_seen_at=datetime('now') WHERE session_id=NEW.session_id; END;
CREATE TRIGGER IF NOT EXISTS grogame_time_update AFTER UPDATE ON game_session_time
WHEN EXISTS(SELECT 1 FROM grogame_sessions WHERE session_id=NEW.session_id)
BEGIN UPDATE grogame_sessions SET active_seconds=NEW.seconds,last_seen_at=datetime('now') WHERE session_id=NEW.session_id; END;
