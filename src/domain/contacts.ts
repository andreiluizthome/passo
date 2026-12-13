export const MAX_CONTACTS = 3;

export const DEFAULT_HELP_MESSAGE = 'Preciso de ajuda agora. Pode me ligar?';

export const INVITE_MESSAGE =
  'Oi! Coloquei você como uma das pessoas de confiança no app que uso para cuidar da minha saúde. ' +
  'Se um dia eu te chamar por ele, é porque preciso de apoio. Tudo bem?';

export type Contact = { id: number; name: string; phone: string };

/**
 * Brazilian phone with area code: keeps digits, drops a leading 0 (carrier prefix style) and the 55 country code.
 * Returns null unless it has 10 (landline) or 11 (mobile) digits.
 */
export function normalizePhone(input: string): string | null {
  let digits = input.replace(/\D/g, '').replace(/^0+/, '');
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith('55')) digits = digits.slice(2);
  return digits.length === 10 || digits.length === 11 ? digits : null;
}

export function formatPhone(digits: string): string {
  if (digits.length === 11) return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  if (digits.length === 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return digits;
}

export function contactError(name: string, phone: string): string | null {
  if (!name.trim()) return 'Escreva o nome da pessoa.';
  if (name.trim().length > 40) return 'Use até 40 letras no nome.';
  if (!normalizePhone(phone)) return 'Confira o telefone com DDD. Ex.: (11) 91234-5678.';
  return null;
}

export const callLink = (digits: string) => `tel:${digits}`;
export const smsLink = (digits: string, text: string) => `sms:${digits}?body=${encodeURIComponent(text)}`;
export const whatsappLink = (digits: string, text: string) => `https://wa.me/55${digits}?text=${encodeURIComponent(text)}`;
