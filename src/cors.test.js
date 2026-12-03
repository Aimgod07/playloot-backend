import test from "node:test";
import assert from "node:assert/strict";
import { corsHeaders } from "./lib/auth.js";

test("PMS origin may publish configuration with PUT", () => {
  const request = new Request("https://api.example.test/api/pms/config", {
    method: "OPTIONS",
    headers: { origin: "https://playloot-pms.pages.dev" },
  });
  const headers = corsHeaders(request, {
    ALLOWED_ORIGINS: "https://playloot.pages.dev,https://playloot-pms.pages.dev",
  });
  assert.equal(headers["access-control-allow-origin"], "https://playloot-pms.pages.dev");
  assert.match(headers["access-control-allow-methods"], /\bPUT\b/);
  assert.match(headers["access-control-allow-headers"], /\bx-admin-key\b/);
});
