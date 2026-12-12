import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';

const KEY_NAME = 'passo.db.key.v1';
const HEX_KEY = /^[0-9a-f]{64}$/;

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Returns the 256-bit database key, creating it on first use.
 * It lives only in the phone's secure storage (Android Keystore / iOS Keychain)
 * and never leaves this device.
 */
export async function getOrCreateDatabaseKey(): Promise<string> {
  const options: SecureStore.SecureStoreOptions = {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  };
  const existing = await SecureStore.getItemAsync(KEY_NAME, options);
  if (existing && HEX_KEY.test(existing)) return existing;

  const key = toHex(Crypto.getRandomBytes(32));
  await SecureStore.setItemAsync(KEY_NAME, key, options);
  return key;
}

/** SQLCipher raw-key PRAGMA. The key is validated as 64 hex chars, so interpolation is safe. */
export function keyPragma(key: string): string {
  if (!HEX_KEY.test(key)) throw new Error('Chave do banco de dados inválida.');
  return `PRAGMA key = "x'${key}'";`;
}
