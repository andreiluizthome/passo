import type { SQLiteDatabase } from 'expo-sqlite';

import { DEFAULT_HELP_MESSAGE, MAX_CONTACTS, normalizePhone, type Contact } from '@/domain/contacts';

import { getSetting, setSetting } from './repository';

export async function listContacts(db: SQLiteDatabase): Promise<Contact[]> {
  return db.getAllAsync<Contact>('SELECT id, name, phone FROM contact ORDER BY id');
}

/** Stores only name and phone. Refuses a 4th contact. */
export async function addContact(db: SQLiteDatabase, name: string, phone: string): Promise<void> {
  const digits = normalizePhone(phone);
  if (!digits) throw new Error('invalid phone');
  const row = await db.getFirstAsync<{ n: number }>('SELECT count(*) AS n FROM contact');
  if ((row?.n ?? 0) >= MAX_CONTACTS) throw new Error('contact limit');
  await db.runAsync('INSERT INTO contact (name, phone) VALUES (?, ?)', name.trim(), digits);
}

export async function deleteContact(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM contact WHERE id = ?', id);
}

export async function getHelpMessage(db: SQLiteDatabase): Promise<string> {
  return (await getSetting(db, 'help_message'))?.trim() || DEFAULT_HELP_MESSAGE;
}

export async function setHelpMessage(db: SQLiteDatabase, text: string): Promise<void> {
  await setSetting(db, 'help_message', text.trim().slice(0, 300));
}
