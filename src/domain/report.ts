import type { DailyEntry } from './daily';
import { formatDateBR } from './dates';

export type Note = { id: number; text: string; createdAt: string; discussed: boolean };

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export type Summary = { days: number; avgMood: number | null; avgCraving: number | null; daysUsed: number };

export function summarize(entries: readonly DailyEntry[]): Summary {
  const avg = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null);
  return {
    days: entries.length,
    avgMood: avg(entries.flatMap((e) => (e.mood === null ? [] : [e.mood]))),
    avgCraving: avg(entries.flatMap((e) => (e.craving === null ? [] : [e.craving]))),
    daysUsed: entries.filter((e) => e.use === 'within' || e.use === 'over').length,
  };
}

const fmt = (n: number | null) => (n === null ? '—' : String(n).replace('.', ','));

/** The PDF the patient chooses to take to a consultation. Only what they selected goes in. */
export function buildReportHtml(opts: {
  nickname: string;
  today: string;
  notes: readonly Note[];
  summary: Summary | null;
}): string {
  const notes = opts.notes.length
    ? `<ol>${opts.notes.map((n) => `<li><p>${escapeHtml(n.text).replace(/\n/g, '<br/>')}</p><small>${formatDateBR(n.createdAt)}</small></li>`).join('')}</ol>`
    : '<p>Sem anotações.</p>';
  const summary = opts.summary
    ? `<h2>Últimos 30 dias</h2>
       <table>
         <tr><td>Dias com registro</td><td>${opts.summary.days}</td></tr>
         <tr><td>Humor médio (1 a 5)</td><td>${fmt(opts.summary.avgMood)}</td></tr>
         <tr><td>Fissura média (0 a 10)</td><td>${fmt(opts.summary.avgCraving)}</td></tr>
         <tr><td>Dias com uso</td><td>${opts.summary.daysUsed}</td></tr>
       </table>`
    : '';
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"/>
<style>
  body { font-family: -apple-system, Roboto, Arial, sans-serif; color: #1F2A2E; margin: 32px; font-size: 14px; }
  h1 { font-size: 22px; margin: 0 0 4px; } h2 { font-size: 17px; margin-top: 28px; }
  .meta { color: #5A666B; margin-bottom: 24px; }
  li { margin-bottom: 12px; } li p { margin: 0; } small { color: #5A666B; }
  table { border-collapse: collapse; } td { padding: 6px 16px 6px 0; border-bottom: 1px solid #D9D5CC; }
</style></head><body>
<h1>Anotações para a consulta</h1>
<div class="meta">${escapeHtml(opts.nickname)} · ${formatDateBR(opts.today)}</div>
<h2>O que quero conversar</h2>
${notes}
${summary}
</body></html>`;
}
