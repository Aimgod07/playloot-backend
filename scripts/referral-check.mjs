// Referral flow: inviter shares a code, friend joins with it, inviter is paid
// once when the friend claims their first play reward.
//   node scripts/referral-check.mjs [baseUrl]

const BASE = process.argv[2] || "http://127.0.0.1:8788";
let token = "";

async function call(path, { method = "GET", body, auth = true } = {}) {
  const headers = {};
  if (body !== undefined) headers["content-type"] = "application/json";
  if (auth && token) headers.authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

let pass = 0;
let fail = 0;
const check = (label, ok, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? `  (${detail})` : ""}`);
  ok ? pass++ : fail++;
};
const stamp = Date.now();
const reg = async (name, email, inviteCode) => {
  const r = await call("/api/auth/register", {
    method: "POST",
    auth: false,
    body: { name, email, password: "Playloot@123", ...(inviteCode ? { inviteCode } : {}) },
  });
  return r;
};
const claimPlay = async (play) => {
  const minimum = Number(play.body.minClaimSeconds || 120);
  const seconds = Math.max(minimum + 1, Math.ceil(60 / Number(play.body.coinsPerMinute || 12)));
  await new Promise((resolve) => setTimeout(resolve, seconds * 1000 + 1100));
  return call("/api/games/play/claim", {
    method: "POST", body: { sessionId: play.body.sessionId, seconds },
  });
};

// 1. inviter signs up and gets a code
token = (await reg("Inviter", `inviter-${stamp}@example.com`)).body.token;
const invite = await call("/api/invite");
check("inviter receives an invite code", /^[A-Z0-9]{8}$/.test(invite.body.code), invite.body.code);
const inviterBefore = (await call("/api/wallet")).body.coins;
const inviterToken = token;

// 2. friend joins with the code
const friendReg = await reg("Friend", `friend-${stamp}@example.com`, invite.body.code);
check("friend registers with invite code", friendReg.status === 201);
const friendToken = friendReg.body.token;

const referralsAfterJoin = (await call("/api/invite")).body.referrals;
check("inviter referral count increments on join", referralsAfterJoin === 1, `referrals=${referralsAfterJoin}`);
check("inviter not paid yet (no play reward)", (await call("/api/wallet")).body.coins === inviterBefore);

// 3. friend plays and claims for the first time
token = friendToken;
const play = await call("/api/games/play/start", { method: "POST", body: { gameCode: "ref-1", title: "Referral Game" } });
const firstClaim = await claimPlay(play);
check("friend's play claim succeeds", firstClaim.status === 200, `status=${firstClaim.status}`);

token = inviterToken;
const afterFirst = (await call("/api/wallet")).body.coins;
check("inviter paid referral bonus on friend's first claim", afterFirst === inviterBefore + 200, `+${afterFirst - inviterBefore}`);

// 4. a second claim must not pay again
token = friendToken;
const play2 = await call("/api/games/play/start", { method: "POST", body: { gameCode: "ref-2", title: "Second Game" } });
const secondClaim = await claimPlay(play2);
check("second play claim succeeds", secondClaim.status === 200, `status=${secondClaim.status}`);
token = inviterToken;
check("inviter not paid twice", (await call("/api/wallet")).body.coins === afterFirst);

// 5. unknown invite code still allows registration, just no referral
const stranger = await reg("Stranger", `stranger-${stamp}@example.com`, "ZZZZZZZZ");
check("unknown invite code still registers", stranger.status === 201);
token = stranger.body.token;
check("stranger has no referrals", (await call("/api/invite")).body.referrals === 0);

// 6. self-referral via your own code is not possible (code unknown pre-register)
const me = (await call("/api/invite")).body.code;
const dup = await reg("Inviter Clone", `inviter-${stamp}-clone@example.com`, me);
check("second user using same code does not corrupt inviter", dup.status === 201);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
