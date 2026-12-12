import type { SQLiteDatabase } from 'expo-sqlite';

import { emptyEntry, type DailyEntry, type Mood, type UseStatus } from '@/domain/daily';
import { isPlanSectionId, type PlanSectionId } from '@/domain/plan';
import { isSubstanceId } from '@/domain/substances';

type EntryRow = {
  date: string;
  mood: number | null;
  mood_words: string;
  craving: number | null;
  use_status: UseStatus | null;
  used_substances: string;
  amount: string;
  triggers: string;
  slept_well: number | null;
  took_medication: number | null;
  note: string;
};

function parseList(json: string): string[] {
  try {
    const value: unknown = JSON.parse(json);
    return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

const toBool = (v: number | null) => (v === null ? null : v === 1);
const fromBool = (v: boolean | null) => (v === null ? null : v ? 1 : 0);

function rowToEntry(row: EntryRow): DailyEntry {
  return {
    ...emptyEntry(row.date),
    mood: row.mood as Mood | null,
    moodWords: parseList(row.mood_words),
    craving: row.craving,
    use: row.use_status,
    usedSubstances: parseList(row.used_substances).filter(isSubstanceId),
    amount: row.amount,
    triggers: parseList(row.triggers),
    sleptWell: toBool(row.slept_well),
    tookMedication: toBool(row.took_medication),
    note: row.note,
  };
}

/** Entries from `fromDate` (inclusive), oldest first. */
export async function listEntries(db: SQLiteDatabase, fromDate = '0000-00-00'): Promise<DailyEntry[]> {
  const rows = await db.getAllAsync<EntryRow>('SELECT * FROM daily_entry WHERE date >= ? ORDER BY date', fromDate);
  return rows.map(rowToEntry);
}

export async function saveEntry(db: SQLiteDatabase, e: DailyEntry): Promise<void> {
  await db.runAsync(
    `INSERT INTO daily_entry
       (date, mood, mood_words, craving, use_status, used_substances, amount, triggers, slept_well, took_medication, note, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (date) DO UPDATE SET
       mood = excluded.mood, mood_words = excluded.mood_words, craving = excluded.craving,
       use_status = excluded.use_status, used_substances = excluded.used_substances, amount = excluded.amount,
       triggers = excluded.triggers, slept_well = excluded.slept_well, took_medication = excluded.took_medication,
       note = excluded.note, updated_at = excluded.updated_at`,
    e.date,
    e.mood,
    JSON.stringify(e.moodWords),
    e.craving,
    e.use,
    JSON.stringify(e.usedSubstances),
    e.amount,
    JSON.stringify(e.triggers),
    fromBool(e.sleptWell),
    fromBool(e.tookMedication),
    e.note,
    new Date().toISOString(),
  );
}

export async function listCustomTriggers(db: SQLiteDatabase): Promise<string[]> {
  const rows = await db.getAllAsync<{ name: string }>('SELECT name FROM custom_trigger ORDER BY name');
  return rows.map((r) => r.name);
}

export async function addCustomTrigger(db: SQLiteDatabase, name: string): Promise<void> {
  await db.runAsync('INSERT OR IGNORE INTO custom_trigger (name) VALUES (?)', name.trim());
}

export type PlanItem = { id: number; section: PlanSectionId; text: string };

export async function listPlanItems(db: SQLiteDatabase): Promise<PlanItem[]> {
  const rows = await db.getAllAsync<{ id: number; section: string; text: string }>(
    'SELECT id, section, text FROM plan_item ORDER BY id',
  );
  return rows.flatMap((r) => (isPlanSectionId(r.section) ? [{ id: r.id, section: r.section, text: r.text }] : []));
}

export async function addPlanItem(db: SQLiteDatabase, section: PlanSectionId, text: string): Promise<void> {
  await db.runAsync(
    'INSERT INTO plan_item (section, text, created_at) VALUES (?, ?, ?)',
    section,
    text.trim(),
    new Date().toISOString(),
  );
}

export async function deletePlanItem(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM plan_item WHERE id = ?', id);
}

export async function saveLapseReflection(
  db: SQLiteDatabase,
  r: { date: string; before: string; trigger: string; nextTime: string },
): Promise<void> {
  await db.runAsync(
    'INSERT INTO lapse_reflection (date, before, trigger, next_time, created_at) VALUES (?, ?, ?, ?, ?)',
    r.date,
    r.before.trim(),
    r.trigger.trim(),
    r.nextTime.trim(),
    new Date().toISOString(),
  );
}
