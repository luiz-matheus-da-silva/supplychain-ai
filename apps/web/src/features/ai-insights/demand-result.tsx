import { Minus, TrendingDown, TrendingUp } from 'lucide-react';

import { AnalysisReport, type Level } from './analysis-report';
import type { DemandReport } from './api';
import { DemandInsightsSection } from './demand-insights';
import { demandKpis } from './demand-kpis';

const DIRECTION_LEVELS: Record<
  NonNullable<DemandReport['variations']>['overall']['direction'],
  Level
> = {
  growth: { tone: 'info', icon: TrendingUp, label: 'Demanda em alta' },
  decline: { tone: 'neutral', icon: TrendingDown, label: 'Demanda em queda' },
  stable: { tone: 'neutral', icon: Minus, label: 'Demanda estável' },
};

/** Resultado de uma análise de demanda: o mesmo na execução e no histórico. */
export function DemandResult({ report }: { report: DemandReport }) {
  return (
    <AnalysisReport
      sufficiency={report.sufficiency}
      degraded={report.degraded}
      analysis={report.analysis}
      level={report.variations ? DIRECTION_LEVELS[report.variations.overall.direction] : undefined}
      kpis={demandKpis(report)}
      charts={report.variations && <DemandInsightsSection variations={report.variations} />}
      insufficientText="Um dos períodos tem poucos pedidos ou itens para uma comparação responsável, então o modelo não foi chamado."
    />
  );
}
