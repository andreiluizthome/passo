import { describe, expect, it } from '@jest/globals';

import { BackupError, decryptBackup, encryptBackup, fromBase64, toBase64, type BackupPayload } from '../backup';
import { emptyEntry } from '../daily';
import { describeDateTime, formatDateBR, localDateTime, parseDateBR, parseTime } from '../dates';
import {
  adherence,
  appointmentAlerts,
  daysOfStock,
  dosesOn,
  isActiveOn,
  type DoseLog,
  type Medication,
} from '../reminders';
import { buildReportHtml, escapeHtml, summarize } from '../report';

describe('dates', () => {
  it('parses Brazilian dates and rejects impossible ones', () => {
    expect(parseDateBR('5/1/2027')).toBe('2027-01-05');
    expect(parseDateBR('31/02/2027')).toBeNull();
    expect(parseDateBR('2027-01-05')).toBeNull();
    expect(formatDateBR('2027-01-05T10:00')).toBe('05/01/2027');
  });

  it('parses times in common formats', () => {
    expect(parseTime('8:30')).toBe('08:30');
    expect(parseTime('14h')).toBe('14:00');
    expect(parseTime('14h15')).toBe('14:15');
    expect(parseTime('25:00')).toBeNull();
  });

  it('describes a moment in Portuguese', () => {
    expect(describeDateTime('2026-12-14T09:00')).toBe('segunda, 14/12/2026 às 09:00');
  });
});

describe('appointment alerts', () => {
  it('warns the day before and one hour before', () => {
    const now = new Date(2026, 11, 10, 12, 0);
    const alerts = appointmentAlerts({ startsAt: '2026-12-14T09:30' }, now);
    expect(alerts.map((a) => a.at)).toEqual([new Date(2026, 11, 13, 9, 30), new Date(2026, 11, 14, 8, 30)]);
    expect(alerts[0].body).toContain('09:30');
  });

  it('skips alerts already in the past', () => {
    const now = new Date(2026, 11, 14, 8, 0);
    expect(appointmentAlerts({ startsAt: '2026-12-14T09:30' }, now)).toHaveLength(1);
  });

  it('never names drugs or treatment in notification text', () => {
    const texts = appointmentAlerts({ startsAt: '2026-12-14T09:30' }, new Date(2026, 0, 1)).map((a) => a.body);
    for (const t of texts) expect(t).not.toMatch(/droga|álcool|tratamento|CAPS|dependência/i);
  });
});

const med: Medication = {
  id: 1,
  name: 'Remédio',
  dose: '1 comprimido',
  times: ['08:00', '20:00'],
  startOn: '2026-12-01',
  endOn: '2026-12-10',
  stock: 9,
  unitsPerDose: 1,
  sideEffects: '',
};

describe('medication', () => {
  const logs: DoseLog[] = [
    { medicationId: 1, date: '2026-12-05', time: '08:00', status: 'taken' },
    { medicationId: 1, date: '2026-12-05', time: '20:00', status: 'skipped' },
    { medicationId: 1, date: '2026-12-06', time: '08:00', status: 'taken' },
  ];

  it('knows when it is active', () => {
    expect(isActiveOn(med, '2026-11-30')).toBe(false);
    expect(isActiveOn(med, '2026-12-10')).toBe(true);
    expect(isActiveOn({ ...med, endOn: null }, '2030-01-01')).toBe(true);
  });

  it('lists the doses of a day with their status', () => {
    expect(dosesOn(med, logs, '2026-12-05')).toEqual([
      { time: '08:00', status: 'taken' },
      { time: '20:00', status: 'skipped' },
    ]);
    expect(dosesOn(med, logs, '2026-12-11')).toEqual([]);
  });

  it('computes adherence over expected doses only', () => {
    expect(adherence(med, logs, ['2026-12-05', '2026-12-06'])).toBe(0.5);
    expect(adherence(med, logs, ['2026-11-01'])).toBeNull();
  });

  it('estimates days of stock', () => {
    expect(daysOfStock(med)).toBe(4);
    expect(daysOfStock({ ...med, stock: null })).toBeNull();
  });
});

describe('report', () => {
  it('escapes what the patient typed', () => {
    expect(escapeHtml('<b>"oi"</b> & tchau')).toBe('&lt;b&gt;&quot;oi&quot;&lt;/b&gt; &amp; tchau');
    const html = buildReportHtml({
      nickname: 'Zé <script>',
      today: '2026-12-13',
      notes: [{ id: 1, text: 'Dormir mal\ncom o remédio', createdAt: '2026-12-12T10:00:00Z', discussed: false }],
      summary: null,
    });
    expect(html).toContain('Zé &lt;script&gt;');
    expect(html).toContain('Dormir mal<br/>com o remédio');
    expect(html).not.toContain('Últimos 30 dias');
  });

  it('summarizes the period', () => {
    const entries = [
      { ...emptyEntry('2026-12-01'), mood: 2 as const, craving: 8, use: 'over' as const },
      { ...emptyEntry('2026-12-02'), mood: 4 as const, craving: 3, use: 'none' as const },
    ];
    expect(summarize(entries)).toEqual({ days: 2, avgMood: 3, avgCraving: 5.5, daysUsed: 1 });
  });
});

describe('backup', () => {
  const payload: BackupPayload = {
    schemaVersion: 4,
    createdAt: '2026-12-13T00:00:00Z',
    tables: { profile: [{ id: 1, nickname: 'Zé' }], note: [{ id: 1, text: 'Ação, coração' }] },
  };
  const fast = { iterations: 10_000 };

  it('round-trips with the right password', async () => {
    const file = await encryptBackup(payload, 'senha123', fast);
    expect(file).not.toContain('Zé');
    await expect(decryptBackup(file, 'senha123', 4)).resolves.toEqual(payload);
  });

  it('rejects a wrong password, a foreign file and a newer schema', async () => {
    const file = await encryptBackup(payload, 'senha123', fast);
    await expect(decryptBackup(file, 'senha124', 4)).rejects.toEqual(new BackupError('wrong-password'));
    await expect(decryptBackup('{"hello":1}', 'senha123', 4)).rejects.toEqual(new BackupError('not-a-backup'));
    await expect(decryptBackup(file, 'senha123', 3)).rejects.toEqual(new BackupError('too-new'));
  });

  it('refuses short passwords', async () => {
    await expect(encryptBackup(payload, '123', fast)).rejects.toThrow();
  });

  it('encodes base64 like the standard', () => {
    const bytes = new Uint8Array([0, 1, 2, 250, 251, 252, 253]);
    expect(toBase64(bytes)).toBe('AAEC+vv8/Q==');
    expect(Array.from(fromBase64(toBase64(bytes)))).toEqual(Array.from(bytes));
  });

  it('keeps local time when parsing stored moments', () => {
    expect(localDateTime('2026-12-14T09:30').getHours()).toBe(9);
  });
});
