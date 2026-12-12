import { describe, expect, it } from '@jest/globals';

import { emptyEntry, normalizeEntry, entryError, type DailyEntry, type UseStatus } from '../daily';
import { addDays, computeProgress, milestoneMessage, nextMilestone, riskAlert, topTriggers } from '../progress';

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
