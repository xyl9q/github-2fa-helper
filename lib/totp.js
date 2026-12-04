const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function normalizeBase32(value) {
  return String(value ?? "")
    .toUpperCase()
    .replace(/[\s=-]/g, "");
}

export function decodeBase32(value) {
  const normalized = normalizeBase32(value);
  if (!normalized) {
    throw new Error("请输入 TOTP 密钥");
  }
  if (!/^[A-Z2-7]+$/.test(normalized)) {
    throw new Error("密钥不是有效的 Base32 格式");
  }

  let bits = 0;
  let buffer = 0;
  const output = [];

  for (const character of normalized) {
    buffer = (buffer << 5) | BASE32_ALPHABET.indexOf(character);
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      output.push((buffer >>> bits) & 0xff);
    }
    buffer &= (1 << bits) - 1;
  }

  return new Uint8Array(output);
}

export function parseTotpInput(value) {
  const input = String(value ?? "").trim();
  if (!input.toLowerCase().startsWith("otpauth://")) {
    const secret = normalizeBase32(input);
    decodeBase32(secret);
    return {
      secret,
      label: "GitHub",
      digits: 6,
      period: 30,
      algorithm: "SHA-1"
    };
  }

  let url;
  try {
    url = new URL(input);
  } catch {
    throw new Error("otpauth 链接格式无效");
  }
  if (url.hostname.toLowerCase() !== "totp") {
    throw new Error("只支持 TOTP 类型的 otpauth 链接");
  }

  const secret = normalizeBase32(url.searchParams.get("secret"));
  const digits = Number(url.searchParams.get("digits") || 6);
  const period = Number(url.searchParams.get("period") || 30);
  const algorithm = (url.searchParams.get("algorithm") || "SHA1").toUpperCase().replace("SHA1", "SHA-1");

  if (![6, 8].includes(digits)) {
    throw new Error("只支持 6 位或 8 位验证码");
  }
  if (!Number.isInteger(period) || period < 10 || period > 120) {
    throw new Error("验证码周期无效");
  }
  if (algorithm !== "SHA-1") {
    throw new Error("当前版本仅支持 GitHub 使用的 SHA-1 TOTP");
  }

  decodeBase32(secret);
  return {
    secret,
    label: decodeURIComponent(url.pathname.slice(1)) || "GitHub",
    digits,
    period,
    algorithm
  };
}

export async function generateTotp(config, timeMs = Date.now()) {
  const secretBytes = decodeBase32(config.secret);
  const period = config.period || 30;
  const digits = config.digits || 6;
  const counter = Math.floor(timeMs / 1000 / period);
  const message = new ArrayBuffer(8);
  const view = new DataView(message);
  view.setUint32(0, Math.floor(counter / 0x100000000), false);
  view.setUint32(4, counter >>> 0, false);

  const key = await crypto.subtle.importKey(
    "raw",
    secretBytes,
    { name: "HMAC", hash: "SHA-1" },
    false,
    ["sign"]
  );
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, message));
  const offset = signature[signature.length - 1] & 0x0f;
  const binary =
    ((signature[offset] & 0x7f) << 24) |
    (signature[offset + 1] << 16) |
    (signature[offset + 2] << 8) |
    signature[offset + 3];

  return String(binary % 10 ** digits).padStart(digits, "0");
}

export function secondsRemaining(period = 30, timeMs = Date.now()) {
  const elapsed = Math.floor(timeMs / 1000) % period;
  return period - elapsed;
}
