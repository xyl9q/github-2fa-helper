import test from "node:test";
import assert from "node:assert/strict";
import { decodeBase32, generateTotp, parseTotpInput, secondsRemaining } from "../lib/totp.js";
import { decryptConfig, encryptConfig } from "../lib/vault.js";

const rfcSecret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
const vectors = [
  [59, "94287082"],
  [1111111109, "07081804"],
  [1111111111, "14050471"],
  [1234567890, "89005924"],
  [2000000000, "69279037"],
  [20000000000, "65353130"]
];

test("matches RFC 6238 SHA-1 vectors", async () => {
  for (const [seconds, expected] of vectors) {
    const actual = await generateTotp(
      { secret: rfcSecret, digits: 8, period: 30, algorithm: "SHA-1" },
      seconds * 1000
    );
    assert.equal(actual, expected);
  }
});

test("parses a GitHub-style otpauth URI", () => {
  const parsed = parseTotpInput(
    "otpauth://totp/GitHub%3Aalice?secret=JBSWY3DPEHPK3PXP&issuer=GitHub"
  );
  assert.deepEqual(parsed, {
    secret: "JBSWY3DPEHPK3PXP",
    label: "GitHub:alice",
    digits: 6,
    period: 30,
    algorithm: "SHA-1"
  });
});

test("rejects invalid Base32 and calculates countdown", () => {
  assert.throws(() => decodeBase32("not_a_secret!"));
  assert.throws(() => parseTotpInput("not_a_secret!"));
  assert.equal(secondsRemaining(30, 59000), 1);
  assert.equal(secondsRemaining(30, 60000), 30);
});

test("encrypts the secret and rejects a wrong password", async () => {
  const config = { secret: "JBSWY3DPEHPK3PXP", label: "GitHub", digits: 6, period: 30 };
  const vault = await encryptConfig(config, "correct horse battery staple");
  assert.equal(JSON.stringify(vault).includes(config.secret), false);
  assert.deepEqual(await decryptConfig(vault, "correct horse battery staple"), config);
  await assert.rejects(() => decryptConfig(vault, "wrong password"), /主密码不正确/);
});
