export const PLAN_SECTIONS = [
  {
    id: 'risco',
    title: 'Minhas situações de risco',
    hint: 'Lugares, pessoas, emoções e horários em que a vontade aparece.',
  },
  {
    id: 'sinais',
    title: 'Sinais de alerta',
    hint: 'Mudanças que costumam vir antes do uso. Ex.: dormir mal, me isolar, pensar "só uma vez".',
  },
  {
    id: 'em_vez',
    title: 'O que eu faço em vez de usar',
    hint: 'Ex.: sair do lugar, ligar para alguém, caminhar, comer, tomar banho, respirar fundo.',
  },
  {
    id: 'lapso',
    title: 'Se eu tiver um lapso',
    hint: 'Passos combinados com você mesmo para o momento depois do uso.',
  },
] as const;

export type PlanSectionId = (typeof PLAN_SECTIONS)[number]['id'];

export const PLAN_ITEM_MAX = 200;

export function isPlanSectionId(value: string): value is PlanSectionId {
  return PLAN_SECTIONS.some((s) => s.id === value);
}

export const HARM_REDUCTION_TIPS = [
  'Evite usar sozinho. Se for usar, tenha alguém por perto.',
  'Não misture substâncias, nem com álcool.',
  'Depois de dias sem usar, o corpo aguenta menos. Use menos do que antes.',
  'Beba água e se alimente.',
] as const;

export const CVV_PHONE = '188';
