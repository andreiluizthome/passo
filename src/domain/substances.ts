export const SUBSTANCES = [
  { id: 'alcool', label: 'Álcool' },
  { id: 'crack', label: 'Crack' },
  { id: 'cocaina', label: 'Cocaína' },
  { id: 'maconha', label: 'Maconha' },
  { id: 'tabaco', label: 'Tabaco' },
  { id: 'outras', label: 'Outras' },
] as const;

export type SubstanceId = (typeof SUBSTANCES)[number]['id'];

const IDS = new Set<string>(SUBSTANCES.map((s) => s.id));

export function isSubstanceId(value: string): value is SubstanceId {
  return IDS.has(value);
}

export function substanceLabel(id: SubstanceId): string {
  return SUBSTANCES.find((s) => s.id === id)?.label ?? id;
}

/** Keeps the app's fixed order (álcool first, outras last), whatever order the user tapped in. */
export function sortSubstances(ids: readonly SubstanceId[]): SubstanceId[] {
  return SUBSTANCES.map((s) => s.id).filter((id) => ids.includes(id));
}
