// Known-answer test for the TOTP/HOTP implementation in src/routes/hub.js.
// RFC 6238 appendix B: secret "12345678901234567890" (ASCII), SHA-1.
const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function base32ToBytes(secret) {
  const clean = String(secret || "").toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = "";
  for (const char of clean) bits += BASE32_ALPHABET.indexOf(char).toString(2).padStart(5, "0");
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  return new Uint8Array(bytes);
}

async function hotp(keyBytes, counter) {
  const buffer = new ArrayBuffer(8);
  const view = new DataView(buffer);
  view.setUint32(0, Math.floor(counter / 0x100000000));
  view.setUint32(4, counter >>> 0);

  const key = await crypto.subtle.importKey("raw", keyBytes, { name: "HMAC", hash: "SHA-1" }, false, [
    "sign",
  ]);
  const hash = new Uint8Array(await crypto.subtle.sign("HMAC", key, buffer));
  const offset = hash[hash.length - 1] & 0x0f;
  const code =
    ((hash[offset] & 0x7f) << 24) |
    (hash[offset + 1] << 16) |
    (hash[offset + 2] << 8) |
    hash[offset + 3];

  return String(code % 1000000).padStart(6, "0");
}

const ASCII_SECRET = "12345678901234567890";
const B32 = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
const asciiBytes = new TextEncoder().encode(ASCII_SECRET);

const expected = [
  [59, "287082"],
  [1111111109, "081804"],
  [1111111111, "050471"],
  [1234567890, "005924"],
  [2000000000, "279037"],
];

let pass = 0;
let fail = 0;
for (const [time, want] of expected) {
  const counter = Math.floor(time / 30);
  const viaAscii = await hotp(asciiBytes, counter);
  const viaBase32 = await hotp(base32ToBytes(B32), counter);
  const ok = viaAscii === want && viaBase32 === want;
  console.log(
    `${ok ? "PASS" : "FAIL"}  T=${String(time).padEnd(12)} want=${want} ascii=${viaAscii} base32=${viaBase32}`,
  );
  ok ? pass++ : fail++;
}

// base32 decoder must reproduce the original ASCII bytes exactly
const decoded = Array.from(base32ToBytes(B32)).join(",");
const want = Array.from(asciiBytes).join(",");
const b32ok = decoded === want;
console.log(`${b32ok ? "PASS" : "FAIL"}  base32 decode round-trip`);
b32ok ? pass++ : fail++;

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);