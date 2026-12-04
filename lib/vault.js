const encoder = new TextEncoder();
const decoder = new TextDecoder();
const ITERATIONS = 310000;

function bytesToBase64(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function base64ToBytes(value) {
  const binary = atob(value);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

async function deriveKey(password, salt, usage) {
  const material = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt,
      iterations: ITERATIONS
    },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    usage
  );
}

export async function encryptConfig(config, password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt, ["encrypt"]);
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    encoder.encode(JSON.stringify(config))
  );
  return {
    version: 1,
    iterations: ITERATIONS,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(ciphertext))
  };
}

export async function decryptConfig(vault, password) {
  if (!vault || vault.version !== 1 || vault.iterations !== ITERATIONS) {
    throw new Error("不支持的保险库格式");
  }
  try {
    const key = await deriveKey(password, base64ToBytes(vault.salt), ["decrypt"]);
    const plaintext = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: base64ToBytes(vault.iv) },
      key,
      base64ToBytes(vault.ciphertext)
    );
    return JSON.parse(decoder.decode(plaintext));
  } catch {
    throw new Error("主密码不正确，或本地数据已损坏");
  }
}

export async function getVault() {
  const { vault } = await chrome.storage.local.get("vault");
  return vault || null;
}

export async function saveVault(vault) {
  await chrome.storage.local.set({ vault });
}

export async function getSessionConfig() {
  const { unlockedConfig } = await chrome.storage.session.get("unlockedConfig");
  return unlockedConfig || null;
}

export async function setSessionConfig(config) {
  await chrome.storage.session.set({ unlockedConfig: config });
}

export async function clearSessionConfig() {
  await chrome.storage.session.remove("unlockedConfig");
}
