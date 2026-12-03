const encoder = new TextEncoder();
const PREFIX = "v1";

function keyMaterial(env) {
  const raw = String(env.TWO_STEP_ENCRYPTION_KEY || "");
  if (!raw) throw new Error("TWO_STEP_ENCRYPTION_KEY is not configured");
  const bytes = Uint8Array.from(atob(raw), (char) => char.charCodeAt(0));
  if (bytes.length !== 32) throw new Error("TWO_STEP_ENCRYPTION_KEY must be 32 bytes, base64-encoded");
  return crypto.subtle.importKey("raw", bytes, "AES-GCM", false, ["encrypt", "decrypt"]);
}

function b64(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function unb64(value) {
  return Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
}

/**
 * Encrypts a TOTP secret at rest.
 *
 * The secret is the second factor: anyone who reads the row can mint valid
 * codes forever, so it is stored as AES-GCM ciphertext with a per-value IV.
 */
export async function encryptSecret(env, plaintext) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await keyMaterial(env), encoder.encode(plaintext));
  return `${PREFIX}.${b64(iv)}.${b64(new Uint8Array(ciphertext))}`;
}

/**
 * Decrypts a stored secret, tolerating legacy plaintext rows written before
 * encryption was introduced.
 */
export async function decryptSecret(env, stored) {
  const value = String(stored || "");
  if (!value) return "";
  if (!value.startsWith(`${PREFIX}.`)) return value;

  const [, iv, ciphertext] = value.split(".");
  if (!iv || !ciphertext) throw new Error("Malformed encrypted secret");

  const plaintext = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: unb64(iv) },
    await keyMaterial(env),
    unb64(ciphertext),
  );
  return new TextDecoder().decode(plaintext);
}