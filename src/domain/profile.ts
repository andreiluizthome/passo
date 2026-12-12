import { sortSubstances, type SubstanceId } from './substances';

export type Goal = 'abstinencia' | 'reducao';

export const GOALS: readonly { id: Goal; label: string; description: string }[] = [
  {
    id: 'abstinencia',
    label: 'Parar de usar',
    description: 'Ficar sem usar. O app conta os dias sem uso.',
  },
  {
    id: 'reducao',
    label: 'Usar menos',
    description: 'Diminuir o uso e os riscos, no seu ritmo.',
  },
];

export const LIMITS = {
  nicknameMax: 40,
  otherSubstanceMax: 60,
  reasonMax: 200,
  reasonsMax: 5,
} as const;

export type Profile = {
  nickname: string;
  substances: SubstanceId[];
  otherSubstance: string | null;
  goal: Goal;
  reasons: string[];
  /** Local calendar date, YYYY-MM-DD. */
  startedOn: string;
};

export type ProfileDraft = {
  isAdult: boolean | null;
  nickname: string;
  substances: SubstanceId[];
  otherSubstance: string;
  goal: Goal | null;
  reasons: string[];
};

export const EMPTY_DRAFT: ProfileDraft = {
  isAdult: null,
  nickname: '',
  substances: [],
  otherSubstance: '',
  goal: null,
  reasons: [],
};

export type DraftField = 'isAdult' | 'nickname' | 'substances' | 'otherSubstance' | 'goal' | 'reasons';

export function validateField(draft: ProfileDraft, field: DraftField): string | null {
  switch (field) {
    case 'isAdult':
      return draft.isAdult === true ? null : 'O PASSO é só para maiores de 18 anos.';
    case 'nickname': {
      const name = draft.nickname.trim();
      if (!name) return 'Escreva como quer ser chamado.';
      if (name.length > LIMITS.nicknameMax) return `Use até ${LIMITS.nicknameMax} letras.`;
      return null;
    }
    case 'substances':
      return draft.substances.length > 0 ? null : 'Escolha pelo menos uma opção.';
    case 'otherSubstance': {
      if (!draft.substances.includes('outras')) return null;
      const other = draft.otherSubstance.trim();
      if (!other) return 'Conte qual é a outra substância.';
      if (other.length > LIMITS.otherSubstanceMax) return `Use até ${LIMITS.otherSubstanceMax} letras.`;
      return null;
    }
    case 'goal':
      return draft.goal ? null : 'Escolha uma meta. Você pode mudar depois.';
    case 'reasons': {
      const reasons = cleanReasons(draft.reasons);
      if (reasons.length > LIMITS.reasonsMax) return `Escolha até ${LIMITS.reasonsMax} motivos.`;
      if (reasons.some((r) => r.length > LIMITS.reasonMax)) return `Cada motivo pode ter até ${LIMITS.reasonMax} letras.`;
      return null;
    }
  }
}

const ALL_FIELDS: DraftField[] = ['isAdult', 'nickname', 'substances', 'otherSubstance', 'goal', 'reasons'];

export function cleanReasons(reasons: readonly string[]): string[] {
  return reasons.map((r) => r.trim()).filter((r) => r.length > 0);
}

/** Returns a Profile when every field is valid, otherwise the first error found. */
export function draftToProfile(
  draft: ProfileDraft,
  today: string,
): { ok: true; profile: Profile } | { ok: false; field: DraftField; error: string } {
  for (const field of ALL_FIELDS) {
    const error = validateField(draft, field);
    if (error) return { ok: false, field, error };
  }
  return {
    ok: true,
    profile: {
      nickname: draft.nickname.trim(),
      substances: sortSubstances(draft.substances),
      otherSubstance: draft.substances.includes('outras') ? draft.otherSubstance.trim() : null,
      goal: draft.goal as Goal,
      reasons: cleanReasons(draft.reasons),
      startedOn: today,
    },
  };
}

/** Local calendar date as YYYY-MM-DD (not UTC, so late-night use in Brazil keeps the right day). */
export function toLocalDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function dayNumber(isoDate: string): number {
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y, m - 1, d) / 86_400_000;
}

/** The first day in the app is day 1. */
export function dayInPasso(startedOn: string, today: string): number {
  return Math.max(1, dayNumber(today) - dayNumber(startedOn) + 1);
}
