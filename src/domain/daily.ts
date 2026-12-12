import type { Goal } from './profile';
import type { SubstanceId } from './substances';

export const MOODS = [
  { value: 1, emoji: '😣', label: 'Muito mal' },
  { value: 2, emoji: '🙁', label: 'Mal' },
  { value: 3, emoji: '😐', label: 'Mais ou menos' },
  { value: 4, emoji: '🙂', label: 'Bem' },
  { value: 5, emoji: '😄', label: 'Muito bem' },
] as const;

export type Mood = (typeof MOODS)[number]['value'];

export const MOOD_WORDS = ['Ansioso', 'Triste', 'Irritado', 'Calmo', 'Esperançoso'] as const;

export const DEFAULT_TRIGGERS = [
  'Lugar',
  'Pessoa',
  'Emoção',
  'Horário',
  'Dinheiro no bolso',
  'Conflito',
  'Tédio',
  'Festa',
  'Dor física',
] as const;

/**
 * none: não usou. within: usou dentro do combinado (só na meta de redução).
 * over: usou (abstinência) ou usou mais do que queria (redução). Só "over" abre a tela de lapso.
 */
export type UseStatus = 'none' | 'within' | 'over';

export type DailyEntry = {
  /** YYYY-MM-DD, one entry per day. */
  date: string;
  mood: Mood | null;
  moodWords: string[];
  craving: number | null;
  use: UseStatus | null;
  usedSubstances: SubstanceId[];
  amount: string;
  triggers: string[];
  sleptWell: boolean | null;
  tookMedication: boolean | null;
  note: string;
};

export function emptyEntry(date: string): DailyEntry {
  return {
    date,
    mood: null,
    moodWords: [],
    craving: null,
    use: null,
    usedSubstances: [],
    amount: '',
    triggers: [],
    sleptWell: null,
    tookMedication: null,
    note: '',
  };
}

export function usageOptions(goal: Goal): { id: UseStatus; label: string }[] {
  return goal === 'abstinencia'
    ? [
        { id: 'none', label: 'Não usei' },
        { id: 'over', label: 'Usei' },
      ]
    : [
        { id: 'none', label: 'Não usei' },
        { id: 'within', label: 'Usei dentro do que combinei comigo' },
        { id: 'over', label: 'Usei mais do que queria' },
      ];
}

export function entryError(entry: DailyEntry): string | null {
  if (entry.mood === null) return 'Escolha como você está se sentindo.';
  if (entry.use === null) return 'Conte se usou hoje. Não tem resposta errada.';
  if (entry.craving !== null && (entry.craving < 0 || entry.craving > 10)) return 'A fissura vai de 0 a 10.';
  return null;
}

/** Drops fields that do not apply, so stored data matches what the person saw. */
export function normalizeEntry(entry: DailyEntry): DailyEntry {
  const used = entry.use === 'within' || entry.use === 'over';
  return {
    ...entry,
    usedSubstances: used ? entry.usedSubstances : [],
    amount: used ? entry.amount.trim() : '',
    note: entry.note.trim(),
    triggers: Array.from(new Set(entry.triggers.map((t) => t.trim()).filter(Boolean))),
  };
}
