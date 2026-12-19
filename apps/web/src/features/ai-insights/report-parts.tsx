import { ChevronRight, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { formatInteger, formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

import { TONE_TILE, type Tone } from './tone';

/** Quadrado com o ícone, no tom do significado. Decorativo: o texto ao lado diz o mesmo. */
export function IconTile({
  icon: Icon,
  tone = 'neutral',
  className,
}: {
  icon: LucideIcon;
  tone?: Tone;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        'grid size-8 shrink-0 place-items-center rounded-lg',
        TONE_TILE[tone],
        className,
      )}
    >
      <Icon className="size-4" />
    </span>
  );
}

/** Cartão de uma seção do relatório, com ícone no título. */
export function Panel({
  title,
  icon,
  description,
  children,
}: {
  title: string;
  icon: LucideIcon;
  description?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-sm">
          <IconTile icon={icon} />
          <h2>{title}</h2>
        </CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent className="space-y-4">{children}</CardContent>
    </Card>
  );
}

/** Quem produziu o que está logo abaixo: a aplicação (cálculo) ou o modelo (interpretação). */
export function SourceLabel({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
      <Icon aria-hidden className="size-3.5" />
      {children}
    </p>
  );
}

export interface Kpi {
  label: string;
  icon: LucideIcon;
  tone?: Tone;
  value: ReactNode;
  hint?: ReactNode;
  /** Gráfico pequeno que complementa o número (ex.: barra de prazo). */
  visual?: ReactNode;
}

/** Indicadores calculados pela aplicação. */
export function KpiGrid({ items }: { items: Kpi[] }) {
  return (
    <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {items.map((item) => (
        <div key={item.label} className="space-y-2 rounded-xl border bg-card p-4">
          <dt className="flex items-center gap-2 text-xs text-muted-foreground">
            <IconTile icon={item.icon} tone={item.tone ?? 'neutral'} className="size-7" />
            {item.label}
          </dt>
          <dd className="text-2xl font-semibold tabular-nums text-foreground">{item.value}</dd>
          {item.hint && <dd className="text-xs text-muted-foreground">{item.hint}</dd>}
          {item.visual && <dd>{item.visual}</dd>}
        </div>
      ))}
    </dl>
  );
}

/**
 * Barra 100% no prazo × atraso. Cada parte tem rótulo com número, então a cor não é a única
 * pista; o espaço de 2 px entre os segmentos mantém as duas partes distintas.
 */
export function OnTimeLateBar({ onTime, late }: { onTime: number; late: number }) {
  const total = onTime + late;
  if (total === 0) return null;
  const latePct = (late / total) * 100;

  return (
    <figure className="space-y-1.5">
      <div
        role="img"
        aria-label={`${formatInteger(onTime)} no prazo e ${formatInteger(late)} com atraso`}
        className="flex h-2 gap-0.5 overflow-hidden rounded-full"
      >
        <span className="rounded-full bg-success/70" style={{ width: `${100 - latePct}%` }} />
        {late > 0 && (
          // `style` só para a largura calculada; um atraso minúsculo ainda precisa aparecer.
          <span className="min-w-1 rounded-full bg-destructive" style={{ width: `${latePct}%` }} />
        )}
      </div>
      <figcaption className="flex justify-between text-xs tabular-nums">
        <span className="text-success">{formatInteger(onTime)} no prazo</span>
        <span className="text-destructive">{formatInteger(late)} atrasos</span>
      </figcaption>
    </figure>
  );
}

/** Nota de 1 a 5 como barra preenchida. */
export function ScoreBar({ score, max = 5 }: { score: number; max?: number }) {
  const pct = Math.min(100, Math.max(0, (score / max) * 100));
  return (
    <div
      role="img"
      aria-label={`Nota ${formatNumber(score)} de ${max}`}
      className="h-2 overflow-hidden rounded-full bg-muted"
    >
      <span className="block h-full rounded-full bg-warning/80" style={{ width: `${pct}%` }} />
    </div>
  );
}

/**
 * Alternativa em tabela de um gráfico (acessibilidade e conferência dos números exatos).
 * Fechada por padrão; o conteúdo continua no DOM.
 */
export function TableDetails({ children }: { children: ReactNode }) {
  return (
    <details className="group text-xs">
      <summary className="flex w-fit cursor-pointer items-center gap-1 text-muted-foreground outline-none select-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
        <ChevronRight aria-hidden className="size-3.5 transition-transform group-open:rotate-90" />
        Ver como tabela
      </summary>
      <div className="pt-2">{children}</div>
    </details>
  );
}

/** Caixa do tooltip dos gráficos: um título e linhas de texto. */
export function TooltipBox({ title, lines }: { title: string; lines: string[] }) {
  return (
    <div className="grid gap-1 rounded-lg border bg-popover px-3 py-2 text-xs shadow-xl tabular-nums">
      <p className="font-medium text-foreground">{title}</p>
      {lines.map((line) => (
        <p key={line} className="text-muted-foreground">
          {line}
        </p>
      ))}
    </div>
  );
}

/** Bloco de um gráfico dentro de um painel: título com ícone e conteúdo. */
export function ChartBlock({
  title,
  icon,
  aside,
  children,
}: {
  title: string;
  icon: LucideIcon;
  /** Algo à direita do título (ex.: selo de direção da tendência). */
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="min-w-0 space-y-3 rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
          <IconTile icon={icon} className="size-6" />
          {title}
        </h3>
        {aside}
      </div>
      {children}
    </section>
  );
}
