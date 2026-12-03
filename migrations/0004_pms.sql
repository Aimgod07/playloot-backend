CREATE TABLE IF NOT EXISTS app_config (
  id TEXT PRIMARY KEY,
  config_json TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS game_providers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  endpoint TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1,
  adapter TEXT NOT NULL DEFAULT 'playloot',
  auth_header TEXT NOT NULL DEFAULT 'x-api-key',
  api_key_encrypted TEXT,
  data_path TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT OR IGNORE INTO app_config (id, config_json) VALUES ('published', '{"version":1,"branding":{"appName":"PLAYLOOT","lootLabel":"Your Loot","lootIcon":"redeem","accent":"#4cd7f6","highlight":"#d4ff3e"},"navigation":{"enabled":true,"items":[{"id":"arcade","label":"Arcade","icon":"sports_esports","enabled":true},{"id":"ranks","label":"Ranks","icon":"leaderboard","enabled":true},{"id":"loot","label":"Loot","icon":"redeem","enabled":true},{"id":"profile","label":"Profile","icon":"badge","enabled":true}]},"screens":{"arcade":{"enabled":true,"sections":{"hero":true,"featuredCarousel":true,"categories":true,"gameGrid":true,"missions":true,"offers":true},"carousel":{"enabled":true,"count":5,"selectedGameIds":["shadow-fight-2","last-day-on-earth-survival","free-kick-football-3d-soccer","subway-surfers","seashine"]},"categories":{"enabled":true,"selected":[]},"grid":{"enabled":true,"limit":24,"categories":[],"providers":[]}},"ranks":{"enabled":true,"sections":{"leaderboard":true}},"loot":{"enabled":true,"sections":{"balance":true,"daily":true,"rewards":true,"redeem":true}},"profile":{"enabled":true,"sections":{"identity":true,"stats":true,"recentGames":true,"notifications":true,"settings":true}}}}');

INSERT OR IGNORE INTO game_providers (id, name, endpoint, enabled, adapter)
VALUES ('playloot-catalog', 'Current Playloot catalog', 'https://67c7374cbb0988d092ea.appwrite.global/games', 1, 'playloot');
