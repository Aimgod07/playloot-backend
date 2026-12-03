import test from "node:test";
import assert from "node:assert/strict";
import { uploadPmsIconRoute, pmsAssetRoute } from "./routes/pms.js";

function mediaBinding() {
  const objects = new Map();
  return {
    async put(key, body, options) { objects.set(key, { body, options }); },
    async get(key) {
      const value = objects.get(key);
      if (!value) return null;
      return { body: value.body, httpMetadata: value.options.httpMetadata };
    },
  };
}

test("PMS stores and serves a safe SVG icon", async () => {
  const env = { MEDIA: mediaBinding() };
  const uploaded = await uploadPmsIconRoute(
    new Request("https://api.example.test/api/pms/assets/icon"), env,
    { name: "arcade.svg", svg: '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0h10v10z"/></svg>' },
  );
  assert.match(uploaded.url, /^https:\/\/api\.example\.test\/api\/pms-assets\/pms\/icons\//);
  const response = await pmsAssetRoute(env, uploaded.key);
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type"), /image\/svg\+xml/);
});

test("PMS rejects an active SVG payload", async () => {
  const result = await uploadPmsIconRoute(
    new Request("https://api.example.test/api/pms/assets/icon"), { MEDIA: mediaBinding() },
    { name: "bad.svg", svg: '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>' },
  );
  assert.equal(result.status, 400);
});
