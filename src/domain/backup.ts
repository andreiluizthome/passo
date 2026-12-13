import { gcm } from '@noble/ciphers/aes.js';
import { pbkdf2Async } from '@noble/hashes/pbkdf2.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { randomBytes, utf8ToBytes } from '@noble/hashes/utils.js';

/**
 * Backup file: AES-256-GCM over the JSON of every table, key from the person's password with
 * PBKDF2-SHA256. Without the password the file is unreadable, including by us.
 */
export const BACKUP_FORMAT = 'passo-copia';
export const BACKUP_VERSION = 1;
export const PBKDF2_ITERATIONS = 150_000;
export const MIN_PASSWORD = 6;

export type BackupPayload = {
  schemaVersion: number;
  createdAt: string;
  tables: Record<string, Record<string, unknown>[]>;
};

type BackupFile = {
  format: typeof BACKUP_FORMAT;
  version: number;
  kdf: { name: 'pbkdf2-sha256'; iterations: number; salt: string };
  nonce: string;
  data: string;
};

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function toBase64(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const [a, b = 0, c = 0] = [bytes[i], bytes[i + 1], bytes[i + 2]];
    const n = (a << 16) | (b << 8) | c;
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63];
    out += i + 1 < bytes.length ? B64[(n >> 6) & 63] : '=';
    out += i + 2 < bytes.length ? B64[n & 63] : '=';
  }
  return out;
}

export function fromBase64(text: string): Uint8Array {
  const clean = text.replace(/[^A-Za-z0-9+/]/g, '');
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let o = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const n =
      (B64.indexOf(clean[i]) << 18) |
      (B64.indexOf(clean[i + 1]) << 12) |
      ((i + 2 < clean.length ? B64.indexOf(clean[i + 2]) : 0) << 6) |
      (i + 3 < clean.length ? B64.indexOf(clean[i + 3]) : 0);
    if (o < out.length) out[o++] = (n >> 16) & 255;
    if (o < out.length) out[o++] = (n >> 8) & 255;
    if (o < out.length) out[o++] = n & 255;
  }
  return out;
}

const decoder = new TextDecoder();

async function deriveKey(password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  return pbkdf2Async(sha256, utf8ToBytes(password.normalize('NFC')), salt, { c: iterations, dkLen: 32 });
}

export async function encryptBackup(
  payload: BackupPayload,
  password: string,
  options: { iterations?: number; random?: (n: number) => Uint8Array } = {},
): Promise<string> {
  const { iterations = PBKDF2_ITERATIONS, random = randomBytes } = options;
  if (password.length < MIN_PASSWORD) throw new Error('weak password');
  const salt = random(16);
  const nonce = random(12);
  const key = await deriveKey(password, salt, iterations);
  const data = gcm(key, nonce).encrypt(utf8ToBytes(JSON.stringify(payload)));
  const file: BackupFile = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    kdf: { name: 'pbkdf2-sha256', iterations, salt: toBase64(salt) },
    nonce: toBase64(nonce),
    data: toBase64(data),
  };
  return JSON.stringify(file);
}

export class BackupError extends Error {
  constructor(public reason: 'not-a-backup' | 'wrong-password' | 'too-new') {
    super(reason);
  }
}

export async function decryptBackup(text: string, password: string, maxSchemaVersion: number): Promise<BackupPayload> {
  let file: BackupFile;
  try {
    file = JSON.parse(text);
  } catch {
    throw new BackupError('not-a-backup');
  }
  if (file?.format !== BACKUP_FORMAT || file.kdf?.name !== 'pbkdf2-sha256') throw new BackupError('not-a-backup');
  if (file.version > BACKUP_VERSION) throw new BackupError('too-new');
  const iterations = Math.min(Math.max(file.kdf.iterations, 10_000), 2_000_000);
  const key = await deriveKey(password, fromBase64(file.kdf.salt), iterations);
  let plain: Uint8Array;
  try {
    plain = gcm(key, fromBase64(file.nonce)).decrypt(fromBase64(file.data));
  } catch {
    throw new BackupError('wrong-password');
  }
  const payload = JSON.parse(decoder.decode(plain)) as BackupPayload;
  if (payload.schemaVersion > maxSchemaVersion) throw new BackupError('too-new');
  return payload;
}
