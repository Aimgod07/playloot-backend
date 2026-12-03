-- Auth throttling: fixed-window counters used by lib/rate-limit.js.
-- Keys are hashed (login:<ip>:<email>, login-ip:<ip>, signup:<ip>) so this
-- table never stores a raw email address.

CREATE TABLE IF NOT EXISTS auth_attempts (
  key          TEXT PRIMARY KEY,
  attempts     INTEGER NOT NULL,
  window_start INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_auth_attempts_window ON auth_attempts(window_start);