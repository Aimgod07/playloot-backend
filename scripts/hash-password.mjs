// Generates the PBKDF2 credentials used by migrations/0002_seed.sql.
// Usage: node scripts/hash-password.mjs Playloot@123
import { pbkdf2, randomBytes } from "node:crypto";

const password = process.argv[2] || "Playloot@123";
const salt = randomBytes(16).toString("hex");
const iterations = 100000;

const hash = await new Promise((resolve, reject) => {
  pbkdf2(password, salt, iterations, 32, "sha256", (err, key) =>
    err ? reject(err) : resolve(key.toString("hex")),
  );
});

console.log(JSON.stringify({ password, salt, iterations, hash }, null, 2));