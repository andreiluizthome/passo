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
  `
  CREATE TABLE daily_entry (
    date TEXT PRIMARY KEY,
    mood INTEGER CHECK (mood BETWEEN 1 AND 5),
    mood_words TEXT NOT NULL DEFAULT '[]',
    craving INTEGER CHECK (craving BETWEEN 0 AND 10),
    use_status TEXT CHECK (use_status IN ('none', 'within', 'over')),
    used_substances TEXT NOT NULL DEFAULT '[]',
    amount TEXT NOT NULL DEFAULT '',
    triggers TEXT NOT NULL DEFAULT '[]',
    slept_well INTEGER,
    took_medication INTEGER,
    note TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL
  );
  CREATE TABLE custom_trigger (
    name TEXT PRIMARY KEY
  );
  CREATE TABLE plan_item (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    section TEXT NOT NULL,
    text TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE TABLE lapse_reflection (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    before TEXT NOT NULL DEFAULT '',
    trigger TEXT NOT NULL DEFAULT '',
    next_time TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );
  `,
  `
  CREATE TABLE contact (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT NOT NULL
  );
  `,
  `
  CREATE TABLE appointment (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    kind TEXT NOT NULL,
    starts_at TEXT NOT NULL,
    place TEXT NOT NULL DEFAULT '',
    note TEXT NOT NULL DEFAULT '',
    attended INTEGER
  );
  CREATE TABLE medication (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    dose TEXT NOT NULL DEFAULT '',
    times TEXT NOT NULL DEFAULT '[]',
    start_on TEXT NOT NULL,
    end_on TEXT,
    stock REAL,
    units_per_dose REAL NOT NULL DEFAULT 1,
    side_effects TEXT NOT NULL DEFAULT ''
  );
  CREATE TABLE dose_log (
    medication_id INTEGER NOT NULL,
    date TEXT NOT NULL,
    time TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('taken', 'skipped')),
    logged_at TEXT NOT NULL,
    PRIMARY KEY (medication_id, date, time)
  );
  CREATE TABLE note (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    text TEXT NOT NULL,
    created_at TEXT NOT NULL,
    discussed INTEGER NOT NULL DEFAULT 0
  );
  `,
];

export const SCHEMA_VERSION = MIGRATIONS.length;

/** Every table with the patient's data, in an order safe to restore. */
export const DATA_TABLES = [
  'profile',
  'profile_substance',
  'reason',
  'setting',
  'daily_entry',
  'custom_trigger',
  'plan_item',
  'lapse_reflection',
  'contact',
  'appointment',
  'medication',
  'dose_log',
  'note',
] as const;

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
