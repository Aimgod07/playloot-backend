-- One-off: carry the single pre-existing account from the legacy `playloot-api`
-- Worker (D1 playloot-prod-db, schema migrations/0001_initial.sql) over to the
-- current playloot-backend schema.
--
-- Safe to re-run: INSERT OR IGNORE keyed on the user id, and the source database
-- is never written to. Both Workers hash passwords with PBKDF2-SHA256 at 100k
-- iterations and hex-encode the digest, so password_hash / salt transfer as-is
-- and the player keeps their existing password.
--
-- Column mapping:
--   password_salt -> salt              gamer_id    -> handle
--   joined_at     -> created_at (UTC)  cash        -> cash_cents
--   coins/diamonds move from users into the separate wallets table

INSERT OR IGNORE INTO users
  (id, email, password_hash, salt, name, handle, country_code, tier, level,
   avatar_key, email_verified, banned, referred_by, invite_code, created_at)
VALUES
  ('003ed01c-434d-4574-94ea-7cd5ef3fecf9',
   'choudharydeepanshu162@gmail.com',
   '319dc1225ca1168d5b0b67ce1e113f8d575b0c408563f018979dd9b623db5d3a',
   'e6c56b36a5fb85c0f1e30a99174bb402',
   'Oliver Bennett',
   'pl_22e4f8dd91',
   'IN', 'PLATINUM', 18, NULL, 1, 0, NULL,
   '3B14144DF5',
   '2026-10-15T14:21:19.000Z');

INSERT OR IGNORE INTO wallets (user_id, coins, diamonds, cash_cents, lifetime_coins)
VALUES ('003ed01c-434d-4574-94ea-7cd5ef3fecf9', 24500, 350, 12850, 24500);