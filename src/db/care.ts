import type { SQLiteDatabase } from 'expo-sqlite';

import type { Appointment, DoseLog, DoseStatus, Medication } from '@/domain/reminders';
import type { Note } from '@/domain/report';

import { DATA_TABLES, SCHEMA_VERSION } from './schema';

// Appointments

type AppointmentRow = { id: number; kind: string; starts_at: string; place: string; note: string; attended: number | null };

const toAppointment = (r: AppointmentRow): Appointment => ({
  id: r.id,
  kind: r.kind,
  startsAt: r.starts_at,
  place: r.place,
  note: r.note,
  attended: r.attended === null ? null : r.attended === 1,
});

export async function listAppointments(db: SQLiteDatabase): Promise<Appointment[]> {
  const rows = await db.getAllAsync<AppointmentRow>('SELECT * FROM appointment ORDER BY starts_at');
  return rows.map(toAppointment);
}

export async function getAppointment(db: SQLiteDatabase, id: number): Promise<Appointment | null> {
  const row = await db.getFirstAsync<AppointmentRow>('SELECT * FROM appointment WHERE id = ?', id);
  return row ? toAppointment(row) : null;
}

export async function saveAppointment(db: SQLiteDatabase, a: Omit<Appointment, 'id' | 'attended'> & { id?: number }): Promise<void> {
  if (a.id) {
    await db.runAsync(
      'UPDATE appointment SET kind = ?, starts_at = ?, place = ?, note = ? WHERE id = ?',
      a.kind,
      a.startsAt,
      a.place.trim(),
      a.note.trim(),
      a.id,
    );
  } else {
    await db.runAsync(
      'INSERT INTO appointment (kind, starts_at, place, note) VALUES (?, ?, ?, ?)',
      a.kind,
      a.startsAt,
      a.place.trim(),
      a.note.trim(),
    );
  }
}

export async function setAttended(db: SQLiteDatabase, id: number, attended: boolean): Promise<void> {
  await db.runAsync('UPDATE appointment SET attended = ? WHERE id = ?', attended ? 1 : 0, id);
}

export async function deleteAppointment(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM appointment WHERE id = ?', id);
}

// Medications

type MedicationRow = {
  id: number;
  name: string;
  dose: string;
  times: string;
  start_on: string;
  end_on: string | null;
  stock: number | null;
  units_per_dose: number;
  side_effects: string;
};

function parseTimes(json: string): string[] {
  try {
    const v: unknown = JSON.parse(json);
    return Array.isArray(v) ? v.filter((t): t is string => typeof t === 'string' && /^\d{2}:\d{2}$/.test(t)).sort() : [];
  } catch {
    return [];
  }
}

const toMedication = (r: MedicationRow): Medication => ({
  id: r.id,
  name: r.name,
  dose: r.dose,
  times: parseTimes(r.times),
  startOn: r.start_on,
  endOn: r.end_on,
  stock: r.stock,
  unitsPerDose: r.units_per_dose,
  sideEffects: r.side_effects,
});

export async function listMedications(db: SQLiteDatabase): Promise<Medication[]> {
  const rows = await db.getAllAsync<MedicationRow>('SELECT * FROM medication ORDER BY name');
  return rows.map(toMedication);
}

export async function getMedication(db: SQLiteDatabase, id: number): Promise<Medication | null> {
  const row = await db.getFirstAsync<MedicationRow>('SELECT * FROM medication WHERE id = ?', id);
  return row ? toMedication(row) : null;
}

export async function saveMedication(db: SQLiteDatabase, m: Omit<Medication, 'id'> & { id?: number }): Promise<void> {
  const values = [
    m.name.trim(),
    m.dose.trim(),
    JSON.stringify([...new Set(m.times)].sort()),
    m.startOn,
    m.endOn,
    m.stock,
    m.unitsPerDose,
    m.sideEffects.trim(),
  ] as const;
  if (m.id) {
    await db.runAsync(
      `UPDATE medication SET name = ?, dose = ?, times = ?, start_on = ?, end_on = ?, stock = ?,
       units_per_dose = ?, side_effects = ? WHERE id = ?`,
      ...values,
      m.id,
    );
  } else {
    await db.runAsync(
      `INSERT INTO medication (name, dose, times, start_on, end_on, stock, units_per_dose, side_effects)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      ...values,
    );
  }
}

export async function deleteMedication(db: SQLiteDatabase, id: number): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM dose_log WHERE medication_id = ?', id);
    await db.runAsync('DELETE FROM medication WHERE id = ?', id);
  });
}

export async function listDoseLogs(db: SQLiteDatabase, fromDate: string): Promise<DoseLog[]> {
  const rows = await db.getAllAsync<{ medication_id: number; date: string; time: string; status: DoseStatus }>(
    'SELECT medication_id, date, time, status FROM dose_log WHERE date >= ?',
    fromDate,
  );
  return rows.map((r) => ({ medicationId: r.medication_id, date: r.date, time: r.time, status: r.status }));
}

/**
 * Records a dose. Taking a dose lowers the stock; changing a "tomei" back to "pulei" gives it back,
 * so tapping twice never counts twice.
 */
export async function logDose(db: SQLiteDatabase, medicationId: number, date: string, time: string, status: DoseStatus): Promise<void> {
  await db.withTransactionAsync(async () => {
    const med = await db.getFirstAsync<{ stock: number | null; units_per_dose: number }>(
      'SELECT stock, units_per_dose FROM medication WHERE id = ?',
      medicationId,
    );
    if (!med) return;
    const previous = await db.getFirstAsync<{ status: DoseStatus }>(
      'SELECT status FROM dose_log WHERE medication_id = ? AND date = ? AND time = ?',
      medicationId,
      date,
      time,
    );
    await db.runAsync(
      `INSERT INTO dose_log (medication_id, date, time, status, logged_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (medication_id, date, time) DO UPDATE SET status = excluded.status, logged_at = excluded.logged_at`,
      medicationId,
      date,
      time,
      status,
      new Date().toISOString(),
    );
    if (med.stock === null) return;
    const wasTaken = previous?.status === 'taken';
    const isTaken = status === 'taken';
    const delta = wasTaken === isTaken ? 0 : isTaken ? -med.units_per_dose : med.units_per_dose;
    if (delta !== 0) {
      await db.runAsync('UPDATE medication SET stock = max(0, stock + ?) WHERE id = ?', delta, medicationId);
    }
  });
}

// Notes

export async function listNotes(db: SQLiteDatabase): Promise<Note[]> {
  const rows = await db.getAllAsync<{ id: number; text: string; created_at: string; discussed: number }>(
    'SELECT * FROM note ORDER BY discussed, created_at DESC',
  );
  return rows.map((r) => ({ id: r.id, text: r.text, createdAt: r.created_at, discussed: r.discussed === 1 }));
}

export async function addNote(db: SQLiteDatabase, text: string): Promise<void> {
  await db.runAsync('INSERT INTO note (text, created_at) VALUES (?, ?)', text.trim(), new Date().toISOString());
}

export async function setNoteDiscussed(db: SQLiteDatabase, id: number, discussed: boolean): Promise<void> {
  await db.runAsync('UPDATE note SET discussed = ? WHERE id = ?', discussed ? 1 : 0, id);
}

export async function deleteNote(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM note WHERE id = ?', id);
}

// Backup

export async function exportAllData(db: SQLiteDatabase) {
  const tables: Record<string, Record<string, unknown>[]> = {};
  for (const table of DATA_TABLES) {
    tables[table] = await db.getAllAsync<Record<string, unknown>>(`SELECT * FROM ${table}`);
  }
  return { schemaVersion: SCHEMA_VERSION, createdAt: new Date().toISOString(), tables };
}

const IDENTIFIER = /^[a-z_]+$/;

/** Replaces everything on this phone with the backup. Columns are checked against the real table. */
export async function importAllData(db: SQLiteDatabase, tables: Record<string, Record<string, unknown>[]>): Promise<void> {
  await db.withTransactionAsync(async () => {
    for (const table of DATA_TABLES) await db.execAsync(`DELETE FROM ${table}`);
    for (const table of DATA_TABLES) {
      const rows = tables[table] ?? [];
      if (rows.length === 0) continue;
      const columns = (await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${table})`)).map((c) => c.name);
      for (const row of rows) {
        const keys = Object.keys(row).filter((k) => IDENTIFIER.test(k) && columns.includes(k));
        if (keys.length === 0) continue;
        const values = keys.map((k) => {
          const v = row[k];
          return typeof v === 'string' || typeof v === 'number' || v === null ? v : JSON.stringify(v);
        });
        await db.runAsync(
          `INSERT INTO ${table} (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`,
          ...values,
        );
      }
    }
  });
}
