import { fail } from "./util.js";

const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const MIN_TOKEN_LENGTH = 10;
const MAX_TOKEN_LENGTH = 2048;
const FALSY = new Set(["off", "false", "0", "no", "disabled"]);

/**
 * Public captcha configuration handed to browsers via GET /api/config.
 * The site key is public by design; the secret never leaves the Worker.
 */
export function turnstileConfig(env) {
  const secret = String(env.TURNSTILE_SECRET_KEY || "").trim();
  const override = String(env.TURNSTILE_ENFORCE ?? "").trim().toLowerCase();
  const enforced = override ? !FALSY.has(override) : Boolean(secret);

  return {
    siteKey: String(env.TURNSTILE_SITE_KEY || "").trim(),
    // Without a secret there is nothing to verify against, so the widget is
    // reported as optional rather than failing every sign-in with a 503.
    required: enforced && Boolean(secret),
  };
}

function isPlausibleToken(token) {
  return typeof token === "string" && token.length >= MIN_TOKEN_LENGTH && token.length <= MAX_TOKEN_LENGTH;
}

function hostnames(env) {
  return String(env.TURNSTILE_HOSTNAMES || "")
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Verifies a Turnstile token server-side.
 *
 * Returns a Response to send back to the client, or null when the request may
 * proceed. Turnstile tokens are single-use and short lived, so callers should
 * run this as early as possible — before password hashing — to keep the cost of
 * a rejected bot request low.
 */
export async function verifyTurnstile(request, env, token, expectedAction = "") {
  const config = turnstileConfig(env);
  if (!config.required) return null;

  if (!isPlausibleToken(token)) {
    return fail("Complete the security check to continue", 400, "turnstile_required");
  }

  const body = new FormData();
  body.set("secret", env.TURNSTILE_SECRET_KEY);
  body.set("response", token);
  const remoteIp = request.headers.get("cf-connecting-ip");
  if (remoteIp) body.set("remoteip", remoteIp);

  let result;
  try {
    const response = await fetch(VERIFY_URL, { method: "POST", body });
    result = response.ok ? await response.json() : null;
  } catch {
    result = null;
  }

  if (!result) {
    // Never fall back to allowing the request: an unreachable verifier is not
    // evidence that a human filled the widget in.
    return fail("Security check is temporarily unavailable. Please try again.", 503, "turnstile_unavailable");
  }

  const allowedHosts = hostnames(env);
  if (result.success && allowedHosts.length > 0) {
    const hostname = String(result.hostname || "").toLowerCase();
    if (!allowedHosts.includes(hostname)) result = { ...result, success: false };
  }

  // The client tags each widget with an action. Checking it stops a token
  // minted on the (cheap) sign-up form being replayed against sign-in, or the
  // reverse, which both bypass the per-flow abuse limits.
  if (result.success && expectedAction && String(result.action || "") !== expectedAction) {
    result = { ...result, success: false };
  }

  if (!result.success) {
    return fail("Security check failed. Please try again.", 401, "turnstile_failed");
  }

  return null;
}