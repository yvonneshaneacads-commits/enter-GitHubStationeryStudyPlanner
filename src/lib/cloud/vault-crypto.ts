export interface VaultEntry {
  id: string;
  title: string;
  username: string;
  password: string;
  url: string;
  notes: string;
  tags: string[];
  updatedAt: string;
}

export interface VaultPayload {
  version: 1;
  entries: VaultEntry[];
}



export interface SealedVaultRow {
  salt: string;
  iv: string;
  ciphertext: string;
  iterations: number;
}

export interface VaultSealed {
  version: 1;
  kdf: "PBKDF2-SHA256";
  iterations: number;
  salt: string;
  iv: string;
  ciphertext: string;
  entryCount: number;
}

const KDF_ITERATIONS = 310_000;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

function vaultAad(userId: string): ArrayBuffer {
  const bytes = encoder.encode(`pudding-planner:vault:v1:${userId}`);
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

function bufferOf(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
  }
  return btoa(binary);
}

function fromBase64(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

function randomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(new ArrayBuffer(length));
  crypto.getRandomValues(bytes);
  return bytes;
}

async function deriveKey(passphrase: string, salt: Uint8Array, iterations: number): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey("raw", encoder.encode(passphrase), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: bufferOf(salt), iterations, hash: "SHA-256" },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export function validateVaultPassphrase(passphrase: string): string | null {
  if (passphrase.length < 12) return "Use at least 12 characters.";
  if (!/[A-Za-z]/.test(passphrase) || !/[0-9]/.test(passphrase)) return "Mix letters and at least one number.";
  if (passwordStrength(passphrase).score < 3) {
    return "Choose a stronger passphrase: use a longer phrase, mixed case, or a symbol.";
  }
  return null;
}

export async function sealVault(
  passphrase: string,
  entries: VaultEntry[],
  userId: string,
  existing?: { salt: string; iterations: number },
): Promise<VaultSealed> {
  const salt = existing?.salt ? fromBase64(existing.salt) : randomBytes(16);
  const iterations = existing?.iterations && existing.iterations >= 100_000 ? existing.iterations : KDF_ITERATIONS;
  const key = await deriveKey(passphrase, salt, iterations);
  const iv = randomBytes(12);
  const payload: VaultPayload = { version: 1, entries };
  const plaintext = encoder.encode(JSON.stringify(payload));
  const cipher = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: bufferOf(iv), additionalData: vaultAad(userId) },
    key,
    bufferOf(plaintext),
  );
  return {
    version: 1,
    kdf: "PBKDF2-SHA256",
    iterations,
    salt: toBase64(salt),
    iv: toBase64(iv),
    ciphertext: toBase64(new Uint8Array(cipher)),
    entryCount: entries.length,
  };
}

export async function openVault(passphrase: string, row: SealedVaultRow, userId: string): Promise<VaultEntry[]> {
  const salt = fromBase64(row.salt);
  const key = await deriveKey(passphrase, salt, row.iterations || KDF_ITERATIONS);
  let plaintext: ArrayBuffer;
  try {
    plaintext = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: bufferOf(fromBase64(row.iv)), additionalData: vaultAad(userId) },
      key,
      bufferOf(fromBase64(row.ciphertext)),
    );
  } catch {
    throw new Error("That passphrase does not unlock this vault.");
  }
  const parsed = JSON.parse(decoder.decode(plaintext)) as VaultPayload;
  if (!parsed || !Array.isArray(parsed.entries)) throw new Error("The vault contents are unreadable.");
  return parsed.entries.map((entry) => ({
    id: String(entry.id),
    title: String(entry.title ?? ""),
    username: String(entry.username ?? ""),
    password: String(entry.password ?? ""),
    url: String(entry.url ?? ""),
    notes: String(entry.notes ?? ""),
    tags: Array.isArray(entry.tags) ? entry.tags.map(String) : [],
    updatedAt: String(entry.updatedAt ?? new Date().toISOString()),
  }));
}


const UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const LOWER = "abcdefghijkmnopqrstuvwxyz";
const NUMBERS = "23456789";
const SYMBOLS = "!@#$%^&*-_=+?";

export function generatePassword(length = 20): string {
  const all = UPPER + LOWER + NUMBERS + SYMBOLS;
  const bytes = randomBytes(length);
  const chars = Array.from(bytes, (byte) => all[byte % all.length]);
  chars[0] = UPPER[bytes[0] % UPPER.length];
  chars[1] = LOWER[bytes[1] % LOWER.length];
  chars[2] = NUMBERS[bytes[2] % NUMBERS.length];
  chars[3] = SYMBOLS[bytes[3] % SYMBOLS.length];
  for (let index = chars.length - 1; index > 0; index -= 1) {
    const swap = bytes[index] % (index + 1);
    [chars[index], chars[swap]] = [chars[swap], chars[index]];
  }
  return chars.join("");
}

export function passwordStrength(password: string): { score: number; label: string } {
  if (!password) return { score: 0, label: "Empty" };
  let score = 0;
  if (password.length >= 12) score += 1;
  if (password.length >= 18) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  if (/^(.)\1+$/.test(password) || /^(password|qwerty|123456)/i.test(password)) score = 0;
  const capped = Math.min(4, score);
  return { score: capped, label: ["Very weak", "Weak", "Fair", "Good", "Strong"][capped] };
}

export function newVaultEntry(): VaultEntry {
  return {
    id: `entry-${crypto.randomUUID()}`,
    title: "",
    username: "",
    password: "",
    url: "",
    notes: "",
    tags: [],
    updatedAt: new Date().toISOString(),
  };
}
