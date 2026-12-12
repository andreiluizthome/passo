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
  label: { streak: string; total: string };
};

/**
 * Days with no record count as good days: the person is not punished for forgetting to log.
 * Only days marked "over" break the streak.
 */
export function computeProgress(
  entries: readonly Pick<DailyEntry, 'date' | 'use'>[],
  startedOn: string,
  today: string,
  goal: Goal,
): Progress {
  const totalDays = dayInPasso(startedOn, today);
  const overDates = new Set(
    entries.filter((e) => e.use === 'over' && e.date >= startedOn && e.date <= today).map((e) => e.date),
  );
  const lastOver = [...overDates].sort().at(-1);
  const streak = lastOver ? dayNumber(today) - dayNumber(lastOver) : totalDays;
  return {
    streak,
    totalGood: Math.max(0, totalDays - overDates.size),
    totalDays,
    label:
      goal === 'abstinencia'
        ? { streak: 'dias seguidos sem usar', total: 'dias sem uso no total' }
        : { streak: 'dias seguidos dentro da meta', total: 'dias dentro da meta no total' },
  };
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
