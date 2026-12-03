import test from "node:test";
import assert from "node:assert/strict";
import {
  generatePassword,
  openVault,
  passwordStrength,
  sealVault,
  validateVaultPassphrase,
  type VaultEntry,
} from "./vault-crypto.ts";

const entries: VaultEntry[] = [
  {
    id: "entry-1",
    title: "Student portal",
    username: "onnie@example.com",
    password: "correct-horse-42",
    url: "https://example.com",
    notes: "Advisor login",
    tags: ["school"],
    updatedAt: new Date().toISOString(),
  },
];

test("vault round-trips and rejects the wrong passphrase or account", async () => {
  const sealed = await sealVault("pudding-cup-2026", entries, "user-a");
  assert.ok(sealed.ciphertext.length > 0);
  assert.ok(!sealed.ciphertext.includes("correct-horse-42"));

  const opened = await openVault(
    "pudding-cup-2026",
    { salt: sealed.salt, iv: sealed.iv, ciphertext: sealed.ciphertext, iterations: sealed.iterations },
    "user-a",
  );
  assert.equal(opened.length, 1);
  assert.equal(opened[0].password, "correct-horse-42");
  assert.equal(opened[0].title, "Student portal");

  await assert.rejects(() =>
    openVault(
      "wrong-passphrase-9",
      { salt: sealed.salt, iv: sealed.iv, ciphertext: sealed.ciphertext, iterations: sealed.iterations },
      "user-a",
    ),
  );

  await assert.rejects(() =>
    openVault(
      "pudding-cup-2026",
      { salt: sealed.salt, iv: sealed.iv, ciphertext: sealed.ciphertext, iterations: sealed.iterations },
      "user-b",
    ),
  );
});

test("vault validation and generated passwords stay in expected bounds", () => {
  assert.equal(validateVaultPassphrase("short"), "Use at least 12 characters.");
  assert.ok(validateVaultPassphrase("alllettersonly"));
  assert.equal(validateVaultPassphrase("pudding-cup-2026"), null);

  const password = generatePassword(24);
  assert.equal(password.length, 24);
  assert.match(password, /[A-Z]/);
  assert.match(password, /[a-z]/);
  assert.match(password, /\d/);
  assert.ok(passwordStrength(password).score >= 3);
});
