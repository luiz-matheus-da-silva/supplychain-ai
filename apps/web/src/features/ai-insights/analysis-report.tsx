import { CircleAlert, Info, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';

import { Ledger, type LedgerLine } from '@/components/shared/ledger';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';

type Sufficiency = {
  status: 'sufficient' | 'limited' | 'insufficient';
  reasons: string[];
};

type Finding = { title: string; description: string; evidence: string };
type Recommendation = { priority: 'low' | 'medium' | 'high'; action: string; rationale: string };

interface Analysis {
  summary: string;
  findings: Finding[];
  recommendations: Recommendation[];
  limitations: string[];
}

const SUFFICIENCY_LABELS: Record<Sufficiency['status'], string> = {
  sufficient: 'Amostra suficiente',
  limited: 'Amostra limitada',
  insufficient: 'Amostra insuficiente',
};

const PRIORITY_LABELS: Record<Recommendation['priority'], string> = {
  high: 'Prioridade alta',
  medium: 'Prioridade média',
  low: 'Prioridade baixa',
};

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-2 py-4 md:grid-cols-[1fr_3fr]">
      <h2 className="text-sm font-semibold">{title}</h2>
      <div className="space-y-3 text-sm">{children}</div>
    </section>
  );
}

/**
 * Resultado de uma análise de IA. Os números vêm das métricas calculadas pela aplicação
 * (`metricLines`); o texto do modelo aparece separado, como interpretação.
 */
export function AnalysisReport({
  sufficiency,
  degraded,
  analysis,
  levelLabel,
  metricLines,
  evidenceExtras,
  insufficientText,
}: {
  sufficiency: Sufficiency;
  degraded: { reason: string } | null;
  analysis: Analysis | null;
  /** Ex.: "Risco moderado". Só existe quando há análise. */
  levelLabel?: string;
  metricLines: LedgerLine[];
  /** Seções calculadas pela aplicação que complementam as evidências (ex.: recortes). Vêm antes da IA. */
  evidenceExtras?: ReactNode;
  insufficientText: string;
}) {
  return (
    <Card>
      <CardContent className="divide-y divide-dashed">
        <Section title="Amostra">
          <Badge variant={sufficiency.status === 'sufficient' ? 'secondary' : 'outline'}>
            {SUFFICIENCY_LABELS[sufficiency.status]}
          </Badge>
          {sufficiency.reasons.length > 0 && (
            <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
              {sufficiency.reasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          )}
        </Section>

        <Section title="Evidências numéricas">
          <Ledger lines={metricLines} />
        </Section>

        {evidenceExtras}

        {degraded && (
          <Section title="Interpretação por IA">
            <Alert variant="warning">
              <TriangleAlert />
              <AlertTitle>Análise não concluída</AlertTitle>
              <AlertDescription>{degraded.reason}</AlertDescription>
            </Alert>
          </Section>
        )}

        {!degraded && !analysis && (
          <Section title="Interpretação por IA">
            <Alert variant="info">
              <Info />
              <AlertTitle>Sem interpretação</AlertTitle>
              <AlertDescription>{insufficientText}</AlertDescription>
            </Alert>
          </Section>
        )}

        {analysis && (
          <>
            <Section title="Resultado">
              {levelLabel && <Badge variant="outline">{levelLabel}</Badge>}
              <p>{analysis.summary}</p>
            </Section>

            {analysis.findings.length > 0 && (
              <Section title="Achados">
                <ul className="space-y-3">
                  {analysis.findings.map((finding) => (
                    <li key={finding.title}>
                      <p className="font-medium">{finding.title}</p>
                      <p className="text-muted-foreground">{finding.description}</p>
                      <p className="text-xs">
                        <span className="text-muted-foreground">Evidência: </span>
                        {finding.evidence}
                      </p>
                    </li>
                  ))}
                </ul>
              </Section>
            )}

            {analysis.recommendations.length > 0 && (
              <Section title="Recomendações">
                <ul className="space-y-3">
                  {analysis.recommendations.map((item) => (
                    <li key={item.action}>
                      <p className="font-medium">
                        {item.action}{' '}
                        <Badge variant="secondary">{PRIORITY_LABELS[item.priority]}</Badge>
                      </p>
                      <p className="text-muted-foreground">{item.rationale}</p>
                    </li>
                  ))}
                </ul>
              </Section>
            )}

            <Section title="Limitações">
              {analysis.limitations.length > 0 ? (
                <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
                  {analysis.limitations.map((limitation) => (
                    <li key={limitation}>{limitation}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted-foreground">O modelo não registrou limitações.</p>
              )}
            </Section>
          </>
        )}
      </CardContent>
    </Card>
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
