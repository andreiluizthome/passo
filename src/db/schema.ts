import type { SQLiteDatabase } from 'expo-sqlite';

import { getOrCreateDatabaseKey, keyPragma } from './key';

export const DATABASE_NAME = 'passo.db';

/** Each entry upgrades the database by one version. Never edit a released entry: add a new one. */
const MIGRATIONS: string[] = [
  `
  CREATE TABLE profile (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    nickname TEXT NOT NULL,
    goal TEXT NOT NULL CHECK (goal IN ('abstinencia', 'reducao')),
    other_substance TEXT,
    started_on TEXT NOT NULL,
    adult_confirmed_at TEXT NOT NULL
  );
  CREATE TABLE profile_substance (
    substance TEXT PRIMARY KEY
  );
  CREATE TABLE reason (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    text TEXT NOT NULL,
    position INTEGER NOT NULL
  );
  CREATE TABLE setting (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
  `,
];

export async function initializeDatabase(db: SQLiteDatabase): Promise<void> {
  // Must be the first statement on the connection.
  await db.execAsync(keyPragma(await getOrCreateDatabaseKey()));
  // Fails here, not later, if the key does not open this file.
  await db.getFirstAsync('SELECT count(*) FROM sqlite_master');
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;
  while (version < MIGRATIONS.length) {
    const next = version + 1;
    await db.withTransactionAsync(async () => {
      await db.execAsync(MIGRATIONS[version]);
      await db.execAsync(`PRAGMA user_version = ${next}`);
    });
    version = next;
  }
}
