/**
 * Aritmética de dias da aba Demand Intelligence. Tudo em UTC e em dias inclusivos (YYYY-MM-DD),
 * a convenção da API: o fuso do navegador nunca desloca um dia.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

export interface DayRange {
  from?: string | undefined;
  to?: string | undefined;
}

export interface FullRange {
  from: string;
  to: string;
}

const MIN_PERIOD_DAYS = 7;
const MAX_PERIOD_DAYS = 1096;

const parse = (day: string) => new Date(`${day}T00:00:00.000Z`);
const format = (date: Date) => date.toISOString().slice(0, 10);

export const isComplete = (range: DayRange): range is FullRange => Boolean(range.from && range.to);

/** Quantidade de dias do intervalo, contando os dois extremos. */
export function daysIn({ from, to }: FullRange): number {
  return Math.round((parse(to).getTime() - parse(from).getTime()) / DAY_MS) + 1;
}

/** Mesmo dia do ano anterior; 29 de fevereiro cai em 28 de fevereiro. */
function shiftYearBack(day: string): string {
  const date = parse(day);
  const month = date.getUTCMonth();
  date.setUTCFullYear(date.getUTCFullYear() - 1);

  // Passou para março: era 29/02 e o ano anterior não é bissexto.
  if (date.getUTCMonth() !== month) date.setUTCDate(0);

  return format(date);
}

/** "Mesmo período do ano anterior": as duas datas deslocadas 12 meses. */
export function sameRangeLastYear({ from, to }: FullRange): FullRange {
  return { from: shiftYearBack(from), to: shiftYearBack(to) };
}

/** "Período imediatamente anterior": mesma duração, terminando na véspera do início atual. */
export function precedingRange(current: FullRange): FullRange {
  const days = daysIn(current);
  const to = new Date(parse(current.from).getTime() - DAY_MS);
  const from = new Date(to.getTime() - (days - 1) * DAY_MS);

  return { from: format(from), to: format(to) };
}

/**
 * Problemas que a API também recusaria (400), avisados antes do envio. Vazio quando o formulário
 * está pronto. Espelha `validateDemandPeriods` da API: tamanho mínimo e máximo, e sem sobreposição.
 */
export function periodProblems(current: DayRange, comparison: DayRange): string[] {
  const problems: string[] = [];
  const named: [string, DayRange][] = [
    ['Período atual', current],
    ['Período de comparação', comparison],
  ];

  for (const [label, range] of named) {
    if (!isComplete(range)) {
      problems.push(`${label}: escolha as datas inicial e final.`);
      continue;
    }

    const days = daysIn(range);
    if (days < MIN_PERIOD_DAYS) {
      problems.push(`${label}: precisa ter ao menos ${MIN_PERIOD_DAYS} dias (tem ${days}).`);
    } else if (days > MAX_PERIOD_DAYS) {
      problems.push(`${label}: pode ter no máximo ${MAX_PERIOD_DAYS} dias (tem ${days}).`);
    }
  }

  if (
    problems.length === 0 &&
    isComplete(current) &&
    isComplete(comparison) &&
    current.from <= comparison.to &&
    comparison.from <= current.to
  ) {
    problems.push('Os períodos não podem se sobrepor.');
  }

  return problems;
}
