/** Password, session and recovery-code handling with Web Crypto only. */
const encoder = new TextEncoder();
/** The most workerd allows for PBKDF2. */
const ITERATIONS = 100_000;
/** No 0/O or 1/I, so a code copied by hand reads one way. */
const CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

const hex = (bytes: ArrayBuffer | Uint8Array) =>
  [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, "0")).join("");

export const randomToken = () => hex(crypto.getRandomValues(new Uint8Array(32)));

export const sha256 = async (value: string) => hex(await crypto.subtle.digest("SHA-256", encoder.encode(value)));

export async function hashPassword(password: string, salt = hex(crypto.getRandomValues(new Uint8Array(16)))) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: encoder.encode(salt), iterations: ITERATIONS }, key, 256);
  return { salt, hash: hex(bits) };
}

export function safeEqual(a: string, b: string) {
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

export function newRecoveryCode() {
  const chars = [...crypto.getRandomValues(new Uint8Array(16))].map((byte) => CODE_ALPHABET[byte % 32]);
  return chars.join("").replace(/(.{4})(?=.)/g, "$1-");
}

export const hashRecoveryCode = (code: unknown) =>
  sha256(typeof code === "string" ? code.toUpperCase().replace(/[^0-9A-Z]/g, "") : "");
