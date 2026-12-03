// Verifies verifyTurnstile() over the real network against Cloudflare siteverify,
// using Cloudflare's published test secret (which accepts any token) and the
// production secret (which must reject a forged one).
import { verifyTurnstile } from "../src/lib/turnstile.js";

const request = new Request("https://playloot-backend.choudharydeepanshu160.workers.dev/api/auth/login", {
  headers: { "cf-connecting-ip": "203.0.113.9" },
});

const TEST_SECRET = "1x0000000000000000000000000000000AA";
const PROD_SECRET = "0x4AAAAAAFXmAaV2IyXSTrVTC9PnJI9OwyM";

async function check(label, env, token, expected) {
  const result = await verifyTurnstile(request, env, token);
  const got = result ? `${result.status} ${(await result.clone().json()).error.code}` : "PASS";
  const ok = got === expected;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label.padEnd(52)} -> ${got}`);
  return ok;
}

let all = true;

// Happy path: the test secret accepts the token, so the whole function runs
// end to end against the real siteverify endpoint.
all &= await check("test secret + any token", { TURNSTILE_SECRET_KEY: TEST_SECRET }, "dummy-token-abcdefgh", "PASS");

// Forged tokens must fail against the real production secret.
all &= await check("prod secret + forged token", { TURNSTILE_SECRET_KEY: PROD_SECRET }, "dummy-token-abcdefgh", "401 turnstile_failed");

// Production secret must reject Cloudflare's test tokens.
all &= await check("prod secret + test token (must not pass)", { TURNSTILE_SECRET_KEY: PROD_SECRET }, "XXXX.DUMMY.TOKEN.XXXX", "401 turnstile_failed");

// Shape validation happens before any network call.
all &= await check("no token", { TURNSTILE_SECRET_KEY: TEST_SECRET }, undefined, "400 turnstile_required");
all &= await check("oversized token", { TURNSTILE_SECRET_KEY: TEST_SECRET }, "x".repeat(2049), "400 turnstile_required");

// Hostname allowlist: the test secret reports dummy.example.test.
all &= await check(
  "allowlist mismatch is rejected",
  { TURNSTILE_SECRET_KEY: TEST_SECRET, TURNSTILE_HOSTNAMES: "playloot.pages.dev" },
  "dummy-token-abcdefgh",
  "401 turnstile_failed",
);

// Disabled paths.
all &= await check("TURNSTILE_ENFORCE=off bypasses", { TURNSTILE_SECRET_KEY: PROD_SECRET, TURNSTILE_ENFORCE: "off" }, undefined, "PASS");
all &= await check("no secret means not required", { }, "anything", "PASS");

console.log(`\n${all ? "ALL CHECKS PASSED" : "SOME CHECKS FAILED"}`);
// exitCode rather than process.exit(): forcing an exit trips a libuv assert on Windows.
process.exitCode = all ? 0 : 1;