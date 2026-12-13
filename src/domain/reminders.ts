import { localDateTime } from './dates';

export const APPOINTMENT_KINDS = [
  'Consulta médica',
  'Psicoterapia',
  'CAPS AD',
  'Grupo de apoio',
  'Exame',
  'Outro',
] as const;

export type Appointment = {
  id: number;
  kind: string;
  /** Local 'YYYY-MM-DDTHH:MM'. */
  startsAt: string;
  place: string;
  note: string;
  /** Answer to "Você foi?". null = not answered. */
  attended: boolean | null;
};

export type Medication = {
  id: number;
  name: string;
  dose: string;
  /** 'HH:MM', sorted. */
  times: string[];
  startOn: string;
  endOn: string | null;
  /** Units in hand (comprimidos, gotas...). null = not tracked. */
  stock: number | null;
  unitsPerDose: number;
  sideEffects: string;
};

export type DoseStatus = 'taken' | 'skipped';
export type DoseLog = { medicationId: number; date: string; time: string; status: DoseStatus };

/** Discreet texts: nothing about drugs or treatment shows on a locked screen. */
export const NOTIFICATION_TEXT = {
  dayBefore: (time: string) => `Você tem um compromisso amanhã às ${time}.`,
  hourBefore: 'Seu compromisso começa em 1 hora.',
  medication: 'Hora do seu remédio.',
} as const;

export type AppointmentAlert = { at: Date; body: string };

/** Day before (same time) and 1 hour before, skipping any moment already past. */
export function appointmentAlerts(a: Pick<Appointment, 'startsAt'>, now: Date): AppointmentAlert[] {
  const start = localDateTime(a.startsAt);
  const dayBefore = new Date(start);
  dayBefore.setDate(dayBefore.getDate() - 1);
  const hourBefore = new Date(start.getTime() - 60 * 60_000);
  return [
    { at: dayBefore, body: NOTIFICATION_TEXT.dayBefore(a.startsAt.slice(11, 16)) },
    { at: hourBefore, body: NOTIFICATION_TEXT.hourBefore },
  ].filter((x) => x.at > now);
}

export function isActiveOn(m: Pick<Medication, 'startOn' | 'endOn'>, date: string): boolean {
  return m.startOn <= date && (m.endOn === null || date <= m.endOn);
}

export function appointmentError(kind: string, startsAt: string | null): string | null {
  if (!kind) return 'Escolha o tipo de compromisso.';
  if (!startsAt) return 'Confira a data (DD/MM/AAAA) e o horário (HH:MM).';
  return null;
}

export function medicationError(m: Pick<Medication, 'name' | 'times' | 'unitsPerDose'> & { stockText: string; endText: string }): string | null {
  if (!m.name.trim()) return 'Escreva o nome do remédio.';
  if (m.times.length === 0) return 'Adicione pelo menos um horário.';
  if (!(m.unitsPerDose > 0)) return 'A quantidade por dose precisa ser maior que zero.';
  if (m.stockText.trim() && !(Number(m.stockText.replace(',', '.')) >= 0)) return 'Confira a quantidade em casa.';
  return null;
}

export type DoseSlot = { time: string; status: DoseStatus | null };

export function dosesOn(m: Medication, logs: readonly DoseLog[], date: string): DoseSlot[] {
  if (!isActiveOn(m, date)) return [];
  return m.times.map((time) => ({
    time,
    status: logs.find((l) => l.medicationId === m.id && l.date === date && l.time === time)?.status ?? null,
  }));
}

/** Share of expected doses marked "tomei" in [from, to]. null when nothing was expected. */
export function adherence(m: Medication, logs: readonly DoseLog[], dates: readonly string[]): number | null {
  const expected = dates.filter((d) => isActiveOn(m, d)).length * m.times.length;
  if (expected === 0) return null;
  const taken = logs.filter((l) => l.medicationId === m.id && l.status === 'taken' && dates.includes(l.date)).length;
  return Math.min(1, taken / expected);
}

/** Whole days the stock lasts at the current schedule, or null when stock is not tracked. */
export function daysOfStock(m: Pick<Medication, 'stock' | 'unitsPerDose' | 'times'>): number | null {
  if (m.stock === null || m.times.length === 0) return null;
  return Math.floor(m.stock / (m.unitsPerDose * m.times.length));
}

export const LOW_STOCK_DAYS = 5;
