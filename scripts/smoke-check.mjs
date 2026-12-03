// End-to-end API contract check against an isolated local Worker.
// Usage: node scripts/smoke-check.mjs http://127.0.0.1:8799
import assert from 'node:assert/strict';

const base = process.argv[2] || 'http://127.0.0.1:8799';
let token = '';
let checks = 0;

async function call(path, { method = 'GET', body, type = 'application/json', auth = true } = {}) {
  const headers = {};
  if (auth && token) headers.authorization = `Bearer ${token}`;
  if (body !== undefined) headers['content-type'] = type;
  const response = await fetch(`${base}${path}`, {
    method, headers, body: body === undefined ? undefined : type === 'application/json' ? JSON.stringify(body) : body,
  });
  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : await response.arrayBuffer();
  return { status: response.status, data };
}

function check(label, condition) {
  assert.ok(condition, label);
  checks += 1;
  console.log(`PASS  ${label}`);
}

const email = `smoke-${Date.now()}@example.com`;
const registered = await call('/api/auth/register', {
  method: 'POST', auth: false, body: { name: 'Smoke Player', email, password: 'Playloot@123' },
});
check('register', registered.status === 201 && !!registered.data.token);
token = registered.data.token;

const me = await call('/api/auth/me');
check('session', me.status === 200 && me.data.user.name === 'Smoke Player');
const profile = await call('/api/profile');
check('profile', profile.status === 200 && profile.data.name === 'Smoke Player' && Array.isArray(profile.data.badges));
const wallet = await call('/api/wallet');
check('wallet', wallet.status === 200 && wallet.data.coins === 0);
const board = await call('/api/leaderboard');
check('leaderboard', board.status === 200 && Array.isArray(board.data.players));
const invite = await call('/api/invite');
check('invite', invite.status === 200 && /^[A-Z0-9]{8}$/.test(invite.data.code));
const missions = await call('/api/missions');
check('missions', missions.status === 200 && Array.isArray(missions.data.missions));

const dailyBefore = await call('/api/daily');
check('daily status', dailyBefore.status === 200 && dailyBefore.data.claimed === false);
const dailyClaim = await call('/api/daily/claim', { method: 'POST' });
check('daily claim', dailyClaim.status === 200 && dailyClaim.data.coinsAwarded === 50);
const dailyAfter = await call('/api/daily');
check('daily refresh', dailyAfter.status === 200 && dailyAfter.data.claimed === true);
const dailyAgain = await call('/api/daily/claim', { method: 'POST' });
check('daily duplicate blocked', dailyAgain.status === 409);

const saved = await call('/api/settings', { method: 'PATCH', body: { graphics: 'high', privateProfile: true } });
check('save settings', saved.status === 200 && saved.data.graphics === 'high' && saved.data.privateProfile === true);
const settings = await call('/api/settings');
check('settings refresh', settings.status === 200 && settings.data.graphics === 'high');

const spinBefore = await call('/api/spin');
check('spin status', spinBefore.status === 200 && spinBefore.data.available === true);
const spin = await call('/api/spin', { method: 'POST' });
check('spin award', spin.status === 200 && !!spin.data.prize?.id);
const spinAgain = await call('/api/spin', { method: 'POST' });
check('spin duplicate blocked', spinAgain.status === 409);
const completedMissions = await call('/api/missions');
const spinMission = completedMissions.data.missions.find((mission) => mission.id === 'daily_spin');
check('spin mission completes', spinMission?.complete === true);
const missionClaim = await call('/api/missions/claim', { method: 'POST', body: { id: 'daily_spin' } });
check('mission reward', missionClaim.status === 200);

const rewards = await call('/api/rewards');
check('reward history', rewards.status === 200 && rewards.data.rewards.length >= 2);
const notifications = await call('/api/notifications');
check('notifications', notifications.status === 200 && notifications.data.items.length >= 2);
const balance = await call('/api/wallet');
check('wallet reflects awards', balance.status === 200 && balance.data.coins >= 50);
const options = await call('/api/redeem/options');
check('redeem catalog', options.status === 200 && options.data.options.length > 0);
const redeem = await call('/api/redeem', { method: 'POST', body: { optionId: options.data.options[0].id } });
check('insufficient redeem balance blocked', redeem.status === 400);

const png = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl60Y4AAAAASUVORK5CYII=', 'base64'));
const avatar = await call('/api/avatar', { method: 'POST', body: png, type: 'image/png' });
check('avatar upload', avatar.status === 200 && !!avatar.data.avatarUrl);
const avatarFile = await call(new URL(avatar.data.avatarUrl).pathname, { auth: false });
check('avatar file', avatarFile.status === 200 && avatarFile.data.byteLength === png.length);
const updatedProfile = await call('/api/profile');
check('profile reflects avatar', updatedProfile.status === 200 && !!updatedProfile.data.avatarUrl);

const loggedOut = await call('/api/auth/logout', { method: 'POST' });
check('logout', loggedOut.status === 200);
const afterLogout = await call('/api/auth/me');
check('session revoked', afterLogout.status === 401);

const demo = await call('/api/auth/login', {
  method: 'POST', auth: false, body: { email: 'demo@playloot.gg', password: 'Playloot@123' },
});
check('seeded account login', demo.status === 200 && !!demo.data.token);
token = demo.data.token;
const demoBefore = await call('/api/wallet');
const redeemed = await call('/api/redeem', { method: 'POST', body: { optionId: 'gp-1' } });
check('redeem with sufficient balance', redeemed.status === 200 && redeemed.data.redemption.status === 'pending');
const demoAfter = await call('/api/wallet');
check('redeem debits wallet', demoAfter.data.coins === demoBefore.data.coins - 4800);
const claimHistory = await call('/api/rewards');
check('redeem appears in history', claimHistory.data.claims.some((claim) => claim.id === redeemed.data.redemption.id));

console.log(`\n${checks} checks passed`);
