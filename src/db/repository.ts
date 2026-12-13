import type { SQLiteDatabase } from 'expo-sqlite';

import type { Goal, Profile } from '@/domain/profile';
import { isSubstanceId, sortSubstances } from '@/domain/substances';

type ProfileRow = {
  nickname: string;
  goal: Goal;
  other_substance: string | null;
  started_on: string;
};

export async function loadProfile(db: SQLiteDatabase): Promise<Profile | null> {
  const row = await db.getFirstAsync<ProfileRow>(
    'SELECT nickname, goal, other_substance, started_on FROM profile WHERE id = 1',
  );
  if (!row) return null;
  const substances = await db.getAllAsync<{ substance: string }>('SELECT substance FROM profile_substance');
  const reasons = await db.getAllAsync<{ text: string }>('SELECT text FROM reason ORDER BY position');
  return {
    nickname: row.nickname,
    goal: row.goal,
    otherSubstance: row.other_substance,
    startedOn: row.started_on,
    substances: sortSubstances(substances.map((s) => s.substance).filter(isSubstanceId)),
    reasons: reasons.map((r) => r.text),
  };
}

export async function saveProfile(db: SQLiteDatabase, profile: Profile, confirmedAt: Date): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO profile (id, nickname, goal, other_substance, started_on, adult_confirmed_at)
       VALUES (1, ?, ?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET
         nickname = excluded.nickname,
         goal = excluded.goal,
         other_substance = excluded.other_substance`,
      profile.nickname,
      profile.goal,
      profile.otherSubstance,
      profile.startedOn,
      confirmedAt.toISOString(),
    );
    await db.runAsync('DELETE FROM profile_substance');
    for (const substance of profile.substances) {
      await db.runAsync('INSERT INTO profile_substance (substance) VALUES (?)', substance);
    }
    await db.runAsync('DELETE FROM reason');
    for (const [position, text] of profile.reasons.entries()) {
      await db.runAsync('INSERT INTO reason (text, position) VALUES (?, ?)', text, position);
    }
  });
}

export type SettingKey = 'app_lock' | 'hide_counter' | 'help_message';

export async function getSetting(db: SQLiteDatabase, key: SettingKey): Promise<string | null> {
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM setting WHERE key = ?', key);
  return row?.value ?? null;
}

export async function setSetting(db: SQLiteDatabase, key: SettingKey, value: string): Promise<void> {
  await db.runAsync(
    'INSERT INTO setting (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
    key,
    value,
  );
}

/** "Apagar tudo": removes every record the patient made on this phone. */
export async function deleteAllData(db: SQLiteDatabase): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.execAsync(
      `DELETE FROM reason; DELETE FROM profile_substance; DELETE FROM profile; DELETE FROM setting;
       DELETE FROM daily_entry; DELETE FROM custom_trigger; DELETE FROM plan_item; DELETE FROM lapse_reflection; DELETE FROM contact;`,
    );
  });
  await db.execAsync('VACUUM');
}
