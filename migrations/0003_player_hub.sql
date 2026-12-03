-- Player hub: settings, daily claims, missions, referrals,
-- notifications and a reward ledger that backs the Rewards tab.

PRAGMA foreign_keys = ON;

-- Referrals and the shareable invite code.
ALTER TABLE users ADD COLUMN invite_code TEXT;
ALTER TABLE users ADD COLUMN referred_by TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_invite_code ON users(invite_code);

-- Per-user game + privacy settings (one row per user, created on demand).
CREATE TABLE IF NOT EXISTS user_settings (
  user_id         TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  online          INTEGER NOT NULL DEFAULT 1,
  stealth         INTEGER NOT NULL DEFAULT 0,
  graphics        TEXT    NOT NULL DEFAULT 'auto',
  fps             INTEGER NOT NULL DEFAULT 60,
  private_profile INTEGER NOT NULL DEFAULT 0,
  reward_alerts   INTEGER NOT NULL DEFAULT 1,
  two_step_secret TEXT,
  two_step_enabled INTEGER NOT NULL DEFAULT 0,
  updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Daily check-in bonus.
CREATE TABLE IF NOT EXISTS daily_claims (
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day         TEXT NOT NULL,
  coins       INTEGER NOT NULL,
  claimed_at  TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, day)
);

-- Mission progress is derived from real activity; only claims are stored.
CREATE TABLE IF NOT EXISTS mission_claims (
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mission_id  TEXT NOT NULL,
  day         TEXT NOT NULL,
  coins       INTEGER NOT NULL,
  claimed_at  TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, mission_id, day)
);

-- Every coin/diamond grant lands here so the Rewards tab has real history.
CREATE TABLE IF NOT EXISTS reward_ledger (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  source      TEXT NOT NULL,
  kind        TEXT NOT NULL,
  amount      INTEGER NOT NULL,
  ref_id      TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_ledger_user ON reward_ledger(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS notifications (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  text        TEXT NOT NULL,
  read_at     TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, created_at DESC);