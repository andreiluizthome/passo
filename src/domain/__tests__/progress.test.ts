import { describe, expect, it } from '@jest/globals';

import { emptyEntry, normalizeEntry, entryError, type DailyEntry, type UseStatus } from '../daily';
import { addDays, cleanSinceError, computeProgress, daysToDate, milestoneMessage, nextMilestone, riskAlert, topTriggers } from '../progress';

const use = (date: string, u: UseStatus) => ({ date, use: u });

describe('computeProgress', () => {
  it('counts every day since the start when there is no lapse, even unlogged days', () => {
    const p = computeProgress([use('2026-12-02', 'none')], '2026-12-01', '2026-12-10', 'abstinencia');
    expect(p).toMatchObject({ streak: 10, totalGood: 10, totalDays: 10 });
  });

  it('restarts the streak after a lapse but keeps the total', () => {
    const p = computeProgress([use('2026-12-05', 'over')], '2026-12-01', '2026-12-10', 'abstinencia');
    expect(p).toMatchObject({ streak: 5, totalGood: 9, totalDays: 10 });
  });

  it('shows 0 on the day of a lapse', () => {
    const p = computeProgress([use('2026-12-10', 'over')], '2026-12-01', '2026-12-10', 'abstinencia');
    expect(p.streak).toBe(0);
  });

  it('does not count use within the agreed limit as a lapse in the reduction goal', () => {
    const p = computeProgress(
      [use('2026-12-03', 'within'), use('2026-12-04', 'over'), use('2026-12-08', 'within')],
      '2026-12-01',
      '2026-12-10',
      'reducao',
    );
    expect(p).toMatchObject({ streak: 6, totalGood: 9 });
    expect(p.label.streak).toContain('meta');
  });

  it('ignores records before the start date', () => {
    const p = computeProgress([use('2026-11-30', 'over')], '2026-12-01', '2026-12-01', 'abstinencia');
    expect(p).toMatchObject({ streak: 1, totalGood: 1 });
  });

  it('counts days without use from before the app was installed', () => {
    const p = computeProgress([], '2026-12-01', '2026-12-10', 'abstinencia', '2026-11-01');
    expect(p).toMatchObject({ streak: 40, totalGood: 40, totalDays: 10, priorDays: 30 });
  });

  it('restarts the streak after a lapse logged in the app, keeping the earlier days in the total', () => {
    const p = computeProgress([use('2026-12-05', 'over')], '2026-12-01', '2026-12-10', 'abstinencia', '2026-11-01');
    expect(p).toMatchObject({ streak: 5, totalGood: 39, priorDays: 30 });
  });

  it('starts the streak on a date after the app start, when the person stopped later', () => {
    const p = computeProgress([], '2026-12-01', '2026-12-10', 'abstinencia', '2026-12-08');
    expect(p).toMatchObject({ streak: 3, priorDays: 0, totalGood: 10 });
  });

  it('ignores a date in the future', () => {
    const p = computeProgress([], '2026-12-01', '2026-12-10', 'abstinencia', '2026-12-20');
    expect(p).toMatchObject({ streak: 10, priorDays: 0 });
  });

  it('validates the date without use', () => {
    expect(cleanSinceError(null, '2026-12-10')).not.toBeNull();
    expect(cleanSinceError('2026-12-11', '2026-12-10')).not.toBeNull();
    expect(cleanSinceError('1900-01-01', '2026-12-10')).not.toBeNull();
    expect(cleanSinceError('2025-06-01', '2026-12-10')).toBeNull();
  });

  it('turns a number of days into the first day without use, counting today', () => {
    expect(daysToDate('1', '2026-12-10')).toBe('2026-12-10');
    expect(daysToDate('45', '2026-12-10')).toBe('2026-10-27');
    expect(daysToDate('0', '2026-12-10')).toBeNull();
    expect(daysToDate('abc', '2026-12-10')).toBeNull();
    const p = computeProgress([], '2026-12-10', '2026-12-10', 'abstinencia', daysToDate('45', '2026-12-10'));
    expect(p.streak).toBe(45);
  });
});

describe('milestones', () => {
  it('points to the next milestone', () => {
    expect(nextMilestone(0)).toBe(1);
    expect(nextMilestone(7)).toBe(30);
    expect(nextMilestone(365)).toBeNull();
  });

  it('celebrates only on milestone days', () => {
    expect(milestoneMessage(30)).not.toBeNull();
    expect(milestoneMessage(31)).toBeNull();
  });
});

describe('riskAlert', () => {
  const day = (date: string, patch: Partial<DailyEntry>): DailyEntry => ({ ...emptyEntry(date), ...patch });

  it('flags 3 days in a row of craving 7 or more', () => {
    const entries = ['2026-12-08', '2026-12-09', '2026-12-10'].map((d) => day(d, { craving: 8 }));
    expect(riskAlert(entries, '2026-12-10')).toBe('craving');
  });

  it('uses yesterday as the last day when today is not logged yet', () => {
    const entries = ['2026-12-07', '2026-12-08', '2026-12-09'].map((d) => day(d, { mood: 1 }));
    expect(riskAlert(entries, '2026-12-10')).toBe('mood');
  });

  it('needs all 3 days, with no gap', () => {
    const entries = ['2026-12-07', '2026-12-09', '2026-12-10'].map((d) => day(d, { craving: 9 }));
    expect(riskAlert(entries, '2026-12-10')).toBeNull();
  });

  it('flags missed medication but not an unanswered question', () => {
    const missed = ['2026-12-08', '2026-12-09', '2026-12-10'].map((d) => day(d, { tookMedication: false }));
    expect(riskAlert(missed, '2026-12-10')).toBe('medication');
    const unanswered = ['2026-12-08', '2026-12-09', '2026-12-10'].map((d) => day(d, {}));
    expect(riskAlert(unanswered, '2026-12-10')).toBeNull();
  });
});

describe('helpers', () => {
  it('adds days across months', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('ranks triggers by frequency', () => {
    expect(topTriggers([{ triggers: ['Tédio', 'Festa'] }, { triggers: ['Tédio'] }, { triggers: ['Conflito'] }], 2)).toEqual([
      'Tédio',
      'Conflito',
    ]);
  });

  it('requires mood and use, and clears use details when not used', () => {
    expect(entryError(emptyEntry('2026-12-10'))).not.toBeNull();
    const e = normalizeEntry({
      ...emptyEntry('2026-12-10'),
      mood: 3,
      use: 'none',
      usedSubstances: ['alcool'],
      amount: '2 latas',
      triggers: [' Tédio ', 'Tédio', ''],
    });
    expect(entryError(e)).toBeNull();
    expect(e).toMatchObject({ usedSubstances: [], amount: '', triggers: ['Tédio'] });
  });
});
