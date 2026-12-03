-- Demo data only — NEVER run against production.
--
-- This file deliberately lives outside migrations/ because wrangler applies
-- every .sql file it finds there. Seeding prod would create a sign-in with a
-- password printed in a code comment.
--
-- Password: Playloot@123  (PBKDF2-SHA256, 100000 iterations)
-- Regenerate with: npm run hash -- Playloot@123
--
-- Local only:  npm run db:seed:local
-- Remote:      npm run db:seed   (only if you really mean it)

INSERT OR IGNORE INTO users
  (id, email, password_hash, salt, name, handle, country_code, tier, level, email_verified, created_at)
VALUES
  ('usr_demo001', 'demo@playloot.gg',
   '2c8ac78ce3693591889b267bdde9308b6cfc751d023a3409a0b5a93498680788',
   'b20f0652717e1e6f2dc570f04a4ecb85',
   'Oliver Bennett', 'oliverb', 'IN', 'PLATINUM', 18, 1, '2026-01-12 09:30:00');

INSERT OR IGNORE INTO wallets
  (user_id, coins, diamonds, cash_cents, lifetime_coins)
VALUES
  ('usr_demo001', 24500, 350, 12850, 184500);

-- A few leaderboard rivals so /api/leaderboard is not empty.
INSERT OR IGNORE INTO users
  (id, email, password_hash, salt, name, handle, country_code, tier, level, email_verified, created_at)
VALUES
  ('usr_rival002', 'rival2@playloot.gg', 'x', 'x', 'ApexPredator_X', 'apexpredatorx', 'IN', 'DIAMOND', 42, 1, '2025-11-02 12:00:00'),
  ('usr_rival003', 'rival3@playloot.gg', 'x', 'x', 'NovaStrike', 'novastrike', 'US', 'GOLD', 31, 1, '2025-12-19 18:20:00'),
  ('usr_rival004', 'rival4@playloot.gg', 'x', 'x', 'Valkyrie_9', 'valkyrie9', 'GB', 'GOLD', 27, 1, '2026-01-05 08:10:00'),
  ('usr_rival005', 'rival5@playloot.gg', 'x', 'x', 'ShadowKitsune', 'shadowkitsune', 'JP', 'SILVER', 19, 1, '2026-02-11 21:45:00');

INSERT OR IGNORE INTO wallets (user_id, coins, diamonds, cash_cents, lifetime_coins) VALUES
  ('usr_rival002', 984200, 6420, 0, 2500000),
  ('usr_rival003', 842100, 5110, 0, 2100000),
  ('usr_rival004', 791400, 4880, 0, 1900000),
  ('usr_rival005', 742900, 4310, 0, 1750000);