import type { DailyEntry } from './daily';
import { dayInPasso, type Goal } from './profile';

export const MILESTONES = [1, 7, 30, 60, 90, 180, 365] as const;

function dayNumber(isoDate: string): number {
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y, m - 1, d) / 86_400_000;
}

export function addDays(isoDate: string, days: number): string {
  return new Date((dayNumber(isoDate) + days) * 86_400_000).toISOString().slice(0, 10);
}

export type Progress = {
  /** Dias seguidos sem uso (abstinência) ou dentro da meta (redução). Lapso hoje = 0. */
  streak: number;
  /** Dias sem uso / dentro da meta desde o início. Um lapso não apaga esse total. */
  totalGood: number;
  /** Dias desde o início no PASSO. */
  totalDays: number;
  /** Dias sem uso informados pela pessoa, antes de começar o PASSO (já somados em totalGood). */
  priorDays: number;
  label: { streak: string; total: string };
};

/**
 * Days with no record count as good days: the person is not punished for forgetting to log.
 * Only days marked "over" break the streak.
 *
 * cleanSince: first day without use, as told by the person. It may be before the app was installed,
 * so the count does not start from zero. A lapse logged after it still restarts the streak.
 */
export function computeProgress(
  entries: readonly Pick<DailyEntry, 'date' | 'use'>[],
  startedOn: string,
  today: string,
  goal: Goal,
  cleanSince: string | null = null,
): Progress {
  const totalDays = dayInPasso(startedOn, today);
  const overDates = new Set(
    entries.filter((e) => e.use === 'over' && e.date >= startedOn && e.date <= today).map((e) => e.date),
  );
  const lastOver = [...overDates].sort().at(-1);
  const since = cleanSince && cleanSince <= today ? cleanSince : startedOn;
  const afterLapse = lastOver ? addDays(lastOver, 1) : since;
  const streakStart = afterLapse > since ? afterLapse : since;
  const streak = Math.max(0, dayNumber(today) - dayNumber(streakStart) + 1);
  const priorDays = since < startedOn ? dayNumber(startedOn) - dayNumber(since) : 0;
  return {
    streak,
    totalGood: priorDays + Math.max(0, totalDays - overDates.size),
    totalDays,
    priorDays,
    label:
      goal === 'abstinencia'
        ? { streak: 'dias seguidos sem usar', total: 'dias sem uso no total' }
        : { streak: 'dias seguidos dentro da meta', total: 'dias dentro da meta no total' },
  };
}

/** Error message for the "sem usar desde" date, or null when it is fine. */
export function cleanSinceError(date: string | null, today: string): string | null {
  if (!date) return 'Escreva a data no formato DD/MM/AAAA.';
  if (date > today) return 'A data não pode ser depois de hoje.';
  if (dayNumber(today) - dayNumber(date) > 365 * 80) return 'Confira o ano da data.';
  return null;
}

/** Turns "how many days" into the first day without use. Today counts as one day, like the counter. */
export function daysToDate(input: string, today: string): string | null {
  const n = Number(input.trim());
  if (!Number.isInteger(n) || n < 1) return null;
  return addDays(today, -(n - 1));
}

export function nextMilestone(streak: number): number | null {
  return MILESTONES.find((m) => m > streak) ?? null;
}

export function milestoneMessage(streak: number): string | null {
  if (!(MILESTONES as readonly number[]).includes(streak)) return null;
  if (streak === 1) return 'Primeiro dia. Todo caminho começa assim.';
  if (streak === 7) return 'Uma semana! Você está construindo algo importante.';
  if (streak === 365) return 'Um ano. Olhe o quanto você caminhou.';
  return `${streak} dias. Cada dia conta, e você está mostrando isso.`;
}

export type RiskReason = 'craving' | 'mood' | 'medication';

const RISK_DAYS = 3;

/**
 * Looks at the last 3 calendar days ending today (or yesterday, if today has no record yet).
 * Each of those days must have a record that shows the pattern. An invitation, not a diagnosis.
 */
export function riskAlert(entries: readonly DailyEntry[], today: string): RiskReason | null {
  const byDate = new Map(entries.map((e) => [e.date, e]));
  const end = byDate.has(today) ? today : addDays(today, -1);
  const days = Array.from({ length: RISK_DAYS }, (_, i) => byDate.get(addDays(end, -i)));
  if (days.some((d) => d === undefined)) return null;
  const window = days as DailyEntry[];
  if (window.every((d) => d.craving !== null && d.craving >= 7)) return 'craving';
  if (window.every((d) => d.mood === 1)) return 'mood';
  if (window.every((d) => d.tookMedication === false)) return 'medication';
  return null;
}

export const RISK_MESSAGES: Record<RiskReason, string> = {
  craving: 'A fissura tem estado forte nos últimos dias. Que tal olhar seu plano?',
  mood: 'Os últimos dias parecem pesados. Seu plano e as pessoas de confiança podem ajudar.',
  medication: 'Os remédios ficaram de lado nos últimos dias. Vale rever o plano e falar com quem acompanha você.',
};

/** Most frequent triggers, most common first; ties keep the alphabetical order. */
export function topTriggers(entries: readonly Pick<DailyEntry, 'triggers'>[], limit = 5): string[] {
  const counts = new Map<string, number>();
  for (const e of entries) for (const t of e.triggers) counts.set(t, (counts.get(t) ?? 0) + 1);
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR'))
    .slice(0, limit)
    .map(([t]) => t);
}
