import { describe, expect, it } from '@jest/globals';
import { dayInPasso, draftToProfile, EMPTY_DRAFT, toLocalDate, validateField, type ProfileDraft } from '../profile';
import { sortSubstances, SUBSTANCES } from '../substances';

const valid: ProfileDraft = {
  isAdult: true,
  nickname: '  Zé ',
  substances: ['tabaco', 'alcool'],
  otherSubstance: '',
  goal: 'reducao',
  reasons: ['  Minha filha ', '', 'Saúde'],
};

describe('substances', () => {
  it('lists álcool, crack, cocaína, maconha, tabaco and outras in this order', () => {
    expect(SUBSTANCES.map((s) => s.label)).toEqual(['Álcool', 'Crack', 'Cocaína', 'Maconha', 'Tabaco', 'Outras']);
  });

  it('keeps the fixed order whatever the tap order', () => {
    expect(sortSubstances(['outras', 'tabaco', 'alcool'])).toEqual(['alcool', 'tabaco', 'outras']);
  });
});

describe('validateField', () => {
  it('blocks anyone who is not 18 or older', () => {
    expect(validateField({ ...EMPTY_DRAFT, isAdult: false }, 'isAdult')).not.toBeNull();
    expect(validateField({ ...EMPTY_DRAFT, isAdult: null }, 'isAdult')).not.toBeNull();
    expect(validateField({ ...EMPTY_DRAFT, isAdult: true }, 'isAdult')).toBeNull();
  });

  it('asks which substance when "outras" is picked', () => {
    const draft = { ...valid, substances: ['outras' as const], otherSubstance: '  ' };
    expect(validateField(draft, 'otherSubstance')).not.toBeNull();
    expect(validateField({ ...draft, otherSubstance: 'ketamina' }, 'otherSubstance')).toBeNull();
  });

  it('lets reasons be empty but caps them at 5', () => {
    expect(validateField({ ...valid, reasons: [] }, 'reasons')).toBeNull();
    expect(validateField({ ...valid, reasons: ['a', 'b', 'c', 'd', 'e', 'f'] }, 'reasons')).not.toBeNull();
  });
});

describe('draftToProfile', () => {
  it('trims text, drops empty reasons and sorts substances', () => {
    const result = draftToProfile(valid, '2026-12-12');
    expect(result).toEqual({
      ok: true,
      profile: {
        nickname: 'Zé',
        substances: ['alcool', 'tabaco'],
        otherSubstance: null,
        goal: 'reducao',
        reasons: ['Minha filha', 'Saúde'],
        startedOn: '2026-12-12',
      },
    });
  });

  it('reports the first invalid field', () => {
    const result = draftToProfile({ ...valid, isAdult: false }, '2026-12-12');
    expect(result).toMatchObject({ ok: false, field: 'isAdult' });
  });
});

describe('dates', () => {
  it('counts the first day as day 1, across months and years', () => {
    expect(dayInPasso('2026-12-12', '2026-12-12')).toBe(1);
    expect(dayInPasso('2026-12-12', '2027-01-11')).toBe(31);
    expect(dayInPasso('2026-12-12', '2026-12-01')).toBe(1);
  });

  it('uses the local date, not UTC', () => {
    // 23:30 in local time stays on the same calendar day.
    expect(toLocalDate(new Date(2026, 11, 12, 23, 30))).toBe('2026-12-12');
  });
});
