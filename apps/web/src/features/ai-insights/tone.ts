/**
 * Tom de um elemento do relatório. A cor aqui sempre carrega significado, e vem acompanhada de
 * ícone e rótulo: good = no prazo/saudável, bad = atraso/crítico, warn = atenção ou ressalva,
 * info = informação e IA, neutral = contagem sem juízo de valor.
 *
 * As classes são literais completas para o Tailwind enxergá-las.
 */
export type Tone = 'neutral' | 'good' | 'bad' | 'warn' | 'info';

/** Bloco do ícone (tinta suave + glifo na cor cheia). */
export const TONE_TILE: Record<Tone, string> = {
  neutral: 'bg-muted text-muted-foreground',
  good: 'bg-success/15 text-success',
  bad: 'bg-destructive/15 text-destructive',
  warn: 'bg-warning/15 text-warning',
  info: 'bg-info/15 text-info',
};

/** Selo (borda + tinta + texto). */
export const TONE_BADGE: Record<Tone, string> = {
  neutral: 'border-border text-muted-foreground',
  good: 'border-success/40 bg-success/10 text-success',
  bad: 'border-destructive/40 bg-destructive/10 text-destructive',
  warn: 'border-warning/45 bg-warning/10 text-warning',
  info: 'border-info/40 bg-info/10 text-info',
};
