// End-to-end two-step check against a running worker.
//   node scripts/two-step-check.mjs [baseUrl]
// Computes real TOTP codes locally and exercises setup -> enable -> disable.

const BASE = process.argv[2] || "http://127.0.0.1:8788";
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function base32ToBytes(secret) {
  const clean = secret.toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = "";
  for (const ch of clean) bits += ALPHABET.indexOf(ch).toString(2).padStart(5, "0");
  const out = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8), 2));
  return new Uint8Array(out);
}

async function totp(secret) {
  const key = await crypto.subtle.importKey("raw", base32ToBytes(secret), { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
  const counter = Math.floor(Date.now() / 30000);
  const buf = new ArrayBuffer(8);
  const view = new DataView(buf);
  view.setUint32(0, Math.floor(counter / 0x100000000));
  view.setUint32(4, counter >>> 0);
  const hash = new Uint8Array(await crypto.subtle.sign("HMAC", key, buf));
  const off = hash[hash.length - 1] & 0x0f;
  const bin = ((hash[off] & 0x7f) << 24) | (hash[off + 1] << 16) | (hash[off + 2] << 8) | hash[off + 3];
  return String(bin % 1000000).padStart(6, "0");
}

const email = `totp-${Date.now()}@example.com`;
let token;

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
function check(label, ok, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? `  (${detail})` : ""}`);
  ok ? pass++ : fail++;
}

// register a throwaway account
const reg = await call("/api/auth/register", {
  method: "POST",
  auth: false,
  body: { name: "Two Step Tester", email, password: "Playloot@123" },
});
check("register", reg.status === 201, `status=${reg.status}`);
token = reg.body.token;

const setup = await call("/api/settings/two-step/setup", { method: "POST" });
check("setup returns 20-char base32 secret", setup.status === 200 && /^[A-Z2-7]{20}$/.test(setup.body.secret), setup.body.secret);
check("two-step still disabled after setup", (await call("/api/settings")).body.twoStep === false);

const bad = await call("/api/settings/two-step/enable", { method: "POST", body: { code: "000000" } });
check("wrong code rejected", bad.status === 400 && bad.body.error.code === "invalid_code");

const short = await call("/api/settings/two-step/enable", { method: "POST", body: { code: "12" } });
check("short code rejected", short.status === 400 && short.body.error.code === "bad_request");

const code = await totp(setup.body.secret);
const enabled = await call("/api/settings/two-step/enable", { method: "POST", body: { code } });
check("valid TOTP enables two-step", enabled.status === 200 && enabled.body.twoStep === true, `code=${code}`);
check("settings reflect two-step", (await call("/api/settings")).body.twoStep === true);

const withoutCode = await call("/api/auth/login", {
  method: "POST", auth: false, body: { email, password: "Playloot@123" },
});
check("sign-in without authenticator code rejected", withoutCode.status === 401 && withoutCode.body.error.code === "two_step_required");
const withCode = await call("/api/auth/login", {
  method: "POST", auth: false, body: { email, password: "Playloot@123", code: await totp(setup.body.secret) },
});
check("sign-in with authenticator code succeeds", withCode.status === 200 && !!withCode.body.token);
const setupAgain = await call("/api/settings/two-step/setup", { method: "POST" });
check("setup cannot disable active two-step", setupAgain.status === 409);

const disable = await call("/api/settings/two-step/disable", { method: "POST", body: { code: await totp(setup.body.secret) } });
check("valid TOTP disables two-step", disable.status === 200 && disable.body.twoStep === false);
check("settings reflect two-step off", (await call("/api/settings")).body.twoStep === false);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
