export const DAILY_BONUS_COINS = 50;
export const REFERRAL_BONUS_COINS = 200;

// `metric` keys map to columns returned by activityToday() in routes/hub.js,
// so progress is always computed from real activity rather than stored counters.
export const MISSION_CATALOG = [
  { id: "play_minutes", title: "Play for 2 minutes", metric: "seconds", target: 120, reward: 60 },
  { id: "play_sessions", title: "Play 3 games", metric: "sessions", target: 3, reward: 100 },
  { id: "daily_spin", title: "Spin the Lucky Vault", metric: "spins", target: 1, reward: 30 },
  { id: "earn_coins", title: "Earn 200 coins from play", metric: "earned", target: 200, reward: 80 },
];

export const BADGE_CATALOG = [
  { id: "first_game", title: "First steps", check: (s) => s.gamesPlayed >= 1 },
  { id: "ten_games", title: "Regular", check: (s) => s.gamesPlayed >= 10 },
  { id: "hour_play", title: "Time sink", check: (s) => s.hoursPlayed >= 1 },
  { id: "first_spin", title: "Lucky", check: (s) => s.spins >= 1 },
  { id: "first_redeem", title: "Cashout", check: (s) => s.redemptions >= 1 },
  { id: "recruiter", title: "Recruiter", check: (s) => s.referrals >= 1 },
];