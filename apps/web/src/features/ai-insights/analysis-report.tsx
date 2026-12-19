import {
  BrainCircuit,
  Calculator,
  ChevronRight,
  ChevronUp,
  ChevronsUp,
  ChevronDown,
  CircleAlert,
  CircleCheck,
  CircleX,
  Info,
  Lightbulb,
  ListChecks,
  ScanSearch,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

import { IconTile, KpiGrid, Panel, SourceLabel, type Kpi } from './report-parts';
import { TONE_BADGE, type Tone } from './tone';

type Sufficiency = {
  status: 'sufficient' | 'limited' | 'insufficient';
  reasons: string[];
};

type Finding = { title: string; description: string; evidence: string };
type Priority = 'low' | 'medium' | 'high';
type Recommendation = { priority: Priority; action: string; rationale: string };

interface Analysis {
  summary: string;
  findings: Finding[];
  recommendations: Recommendation[];
  limitations: string[];
}

/** Nível apurado pelo modelo, já traduzido para tom, ícone e rótulo pela tela. */
export interface Level {
  tone: Tone;
  icon: LucideIcon;
  label: string;
}

const SUFFICIENCY: Record<Sufficiency['status'], { label: string; tone: Tone; icon: LucideIcon }> =
  {
    sufficient: { label: 'Amostra suficiente', tone: 'good', icon: CircleCheck },
    limited: { label: 'Amostra limitada', tone: 'warn', icon: CircleAlert },
    insufficient: { label: 'Amostra insuficiente', tone: 'bad', icon: CircleX },
  };

const PRIORITY: Record<Priority, { label: string; tone: Tone; icon: LucideIcon; order: number }> = {
  high: { label: 'Prioridade alta', tone: 'warn', icon: ChevronsUp, order: 0 },
  medium: { label: 'Prioridade média', tone: 'info', icon: ChevronUp, order: 1 },
  low: { label: 'Prioridade baixa', tone: 'neutral', icon: ChevronDown, order: 2 },
};

function ToneBadge({
  tone,
  icon: Icon,
  children,
}: {
  tone: Tone;
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <Badge variant="outline" className={cn('h-6 gap-1.5 px-2.5', TONE_BADGE[tone])}>
      <Icon aria-hidden />
      {children}
    </Badge>
  );
}

function SampleStatus({ sufficiency }: { sufficiency: Sufficiency }) {
  const { label, tone, icon } = SUFFICIENCY[sufficiency.status];
  return (
    <div className="space-y-2">
      <ToneBadge tone={tone} icon={icon}>
        {label}
      </ToneBadge>
      {sufficiency.reasons.length > 0 && (
        <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
          {sufficiency.reasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Verdict({ level, summary }: { level?: Level | undefined; summary: string }) {
  return (
    <Card>
      <CardContent className="flex gap-4">
        <IconTile
          icon={level?.icon ?? BrainCircuit}
          tone={level?.tone ?? 'info'}
          className="hidden size-12 rounded-xl sm:grid [&>svg]:size-6"
        />
        <div className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold">Resultado</h2>
            {level && (
              <ToneBadge tone={level.tone} icon={level.icon}>
                {level.label}
              </ToneBadge>
            )}
          </div>
          <p className="text-base leading-relaxed [overflow-wrap:anywhere] text-pretty text-foreground">
            {summary}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

function Findings({ findings }: { findings: Finding[] }) {
  return (
    <Panel title="Achados" icon={ScanSearch}>
      <ul className="grid gap-3 lg:grid-cols-2">
        {findings.map((finding) => (
          <li key={finding.title} className="space-y-2 rounded-xl border bg-card p-4">
            <p className="flex items-center gap-2 font-medium text-foreground">
              <IconTile icon={ScanSearch} tone="info" className="size-6" />
              {finding.title}
            </p>
            <p className="text-muted-foreground">{finding.description}</p>
            <p className="text-xs">
              <span className="text-muted-foreground">Evidência: </span>
              <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-foreground">
                {finding.evidence}
              </code>
            </p>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function Recommendations({ items }: { items: Recommendation[] }) {
  // Do mais urgente para o menos urgente; a ordem original desempata.
  const sorted = [...items].sort((a, b) => PRIORITY[a.priority].order - PRIORITY[b.priority].order);

  return (
    <Panel title="Recomendações" icon={ListChecks}>
      <ol className="space-y-3">
        {sorted.map((item) => {
          const priority = PRIORITY[item.priority];
          return (
            <li key={item.action} className="flex gap-3 rounded-xl border bg-card p-4">
              <IconTile icon={Lightbulb} tone={priority.tone} />
              <div className="min-w-0 space-y-1">
                <p className="flex flex-wrap items-center gap-2 font-medium text-foreground">
                  {item.action}
                  <ToneBadge tone={priority.tone} icon={priority.icon}>
                    {priority.label}
                  </ToneBadge>
                </p>
                <p className="text-muted-foreground">{item.rationale}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </Panel>
  );
}

function Limitations({ items }: { items: string[] }) {
  return (
    <details className="group rounded-xl border bg-card px-4 py-3 text-sm">
      <summary className="flex cursor-pointer items-center gap-2 font-medium outline-none select-none focus-visible:ring-2 focus-visible:ring-ring">
        <IconTile icon={Info} tone="warn" className="size-6" />
        Limitações da análise
        <ChevronRight
          aria-hidden
          className="ml-auto size-4 text-muted-foreground transition-transform group-open:rotate-90"
        />
      </summary>
      {items.length > 0 ? (
        <ul className="list-disc space-y-1 pt-3 pl-9 text-muted-foreground">
          {items.map((limitation) => (
            <li key={limitation}>{limitation}</li>
          ))}
        </ul>
      ) : (
        <p className="pt-3 pl-9 text-muted-foreground">O modelo não registrou limitações.</p>
      )}
    </details>
  );
}

/** Estrutura do relatório enquanto o modelo local trabalha, para a tela não pular depois. */
export function ReportSkeleton() {
  return (
    <div aria-hidden className="space-y-4">
      <Skeleton className="h-28 w-full rounded-xl" />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((index) => (
          <Skeleton key={index} className="h-28 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-64 w-full rounded-xl" />
    </div>
  );
}

/**
 * Resultado de uma análise de IA. Dois blocos com origem diferente e rotulada: o que a aplicação
 * calculou (amostra, indicadores, gráficos) e o que o modelo interpretou (resultado, achados,
 * recomendações). O texto do modelo nunca aparece como se fosse número calculado.
 */
export function AnalysisReport({
  sufficiency,
  degraded,
  analysis,
  level,
  kpis,
  charts,
  insufficientText,
}: {
  sufficiency: Sufficiency;
  degraded: { reason: string } | null;
  analysis: Analysis | null;
  level?: Level | undefined;
  kpis: Kpi[];
  /** Gráficos calculados pela aplicação (ex.: recortes). Vêm antes da interpretação. */
  charts?: ReactNode;
  insufficientText: string;
}) {
  return (
    <div className="space-y-4">
      <SampleStatus sufficiency={sufficiency} />

      {analysis && <Verdict level={level} summary={analysis.summary} />}

      {degraded && (
        <Alert variant="warning">
          <TriangleAlert />
          <AlertTitle>Análise não concluída</AlertTitle>
          <AlertDescription>{degraded.reason}</AlertDescription>
        </Alert>
      )}

      {!degraded && !analysis && (
        <Alert variant="info">
          <Info />
          <AlertTitle>Sem interpretação</AlertTitle>
          <AlertDescription>{insufficientText}</AlertDescription>
        </Alert>
      )}

      <section className="space-y-2">
        <h2 className="sr-only">Evidências numéricas</h2>
        <SourceLabel icon={Calculator}>
          Evidências numéricas · calculadas pela aplicação
        </SourceLabel>
        <KpiGrid items={kpis} />
      </section>

      {charts}

      {analysis && (
        <section className="space-y-3">
          <SourceLabel icon={BrainCircuit}>Interpretação · feita pelo modelo local</SourceLabel>
          {analysis.findings.length > 0 && <Findings findings={analysis.findings} />}
          {analysis.recommendations.length > 0 && (
            <Recommendations items={analysis.recommendations} />
          )}
          <Limitations items={analysis.limitations} />
        </section>
      )}
    </div>
  );
}

export function AnalysisError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return (
    <Alert variant="destructive">
      <CircleAlert />
      <AlertTitle>Não foi possível executar a análise</AlertTitle>
      <AlertDescription>
        <p>{error.message}</p>
        <button type="button" className="mt-2 text-sm underline" onClick={onRetry}>
          Tentar novamente
        </button>
      </AlertDescription>
    </Alert>
  );
}
