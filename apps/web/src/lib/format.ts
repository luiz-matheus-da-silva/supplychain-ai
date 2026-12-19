const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const compact = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  notation: 'compact',
});
const integer = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });
const date = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium' });
const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeStyle: 'short' });

/** Marcador de informação ausente. Nunca usar para o valor zero. */
export const MISSING = '—';

export const formatCurrency = (value: number) => currency.format(value);
export const formatCompactCurrency = (value: number) => compact.format(value);
export const formatInteger = (value: number) => integer.format(value);
export const formatNumber = (value: number | null) =>
  value === null ? MISSING : decimal.format(value);
export const formatPercent = (value: number | null) =>
  value === null ? MISSING : `${decimal.format(value)}%`;
/** Diferença em pontos percentuais, sempre com sinal: "+10,5 p.p.", "−2 p.p.". */
export const formatPoints = (value: number) =>
  `${value > 0 ? '+' : value < 0 ? '−' : ''}${decimal.format(Math.abs(value))} p.p.`;
export const formatDate = (value: string | null) =>
  value === null ? MISSING : date.format(new Date(value));
export const formatDateTime = (value: string | null) =>
  value === null ? MISSING : dateTime.format(new Date(value));

/** "2018-03-01" → data local, sem deslocar o dia pelo fuso. */
export const formatDay = (day: string) => date.format(new Date(`${day}T00:00:00`));

export function formatPeriod(from: string | null | undefined, to: string | null | undefined) {
  if (from && to) return `${formatDay(from)} a ${formatDay(to)}`;
  if (from) return `a partir de ${formatDay(from)}`;
  if (to) return `até ${formatDay(to)}`;
  return 'todo o histórico';
}

const STATUS_LABELS: Record<string, string> = {
  delivered: 'Entregue',
  shipped: 'Enviado',
  canceled: 'Cancelado',
  unavailable: 'Indisponível',
  invoiced: 'Faturado',
  processing: 'Em processamento',
  created: 'Criado',
  approved: 'Aprovado',
};

export const ORDER_STATUSES = Object.keys(STATUS_LABELS);
export const statusLabel = (status: string) => STATUS_LABELS[status] ?? status;

export const BRAZIL_STATES =
  'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');
