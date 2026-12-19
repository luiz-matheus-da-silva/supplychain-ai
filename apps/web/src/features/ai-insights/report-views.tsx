import {
  CircleCheck,
  Clock,
  PackageCheck,
  ReceiptText,
  ShieldAlert,
  ShieldCheck,
  ShieldQuestionMark,
  ShieldX,
  Star,
  TimerOff,
  Wallet,
} from 'lucide-react';

import { MISSING, formatCurrency, formatInteger, formatNumber, formatPercent } from '@/lib/format';

import { AnalysisReport, type Level } from './analysis-report';
import type { DeliveryReport, SellerReport } from './api';
import { DeliveryBreakdownsSection } from './delivery-breakdowns';
import { OnTimeLateBar, ScoreBar, type Kpi } from './report-parts';
import { SellerInsightsSection } from './seller-insights';

const RISK_LEVELS: Record<'low' | 'moderate' | 'high', Level> = {
  low: { tone: 'good', icon: ShieldCheck, label: 'Risco baixo' },
  moderate: { tone: 'warn', icon: ShieldAlert, label: 'Risco moderado' },
  high: { tone: 'bad', icon: ShieldX, label: 'Risco alto' },
};

const PERFORMANCE_LEVELS: Record<'low' | 'moderate' | 'high' | 'undetermined', Level> = {
  high: { tone: 'good', icon: ShieldCheck, label: 'Desempenho alto' },
  moderate: { tone: 'warn', icon: ShieldAlert, label: 'Desempenho moderado' },
  low: { tone: 'bad', icon: ShieldX, label: 'Desempenho baixo' },
  undetermined: { tone: 'neutral', icon: ShieldQuestionMark, label: 'Desempenho indeterminado' },
};

function deliveryKpis({ metrics }: DeliveryReport): Kpi[] {
  return [
    {
      label: 'Pedidos entregues',
      icon: PackageCheck,
      tone: 'info',
      value: formatInteger(metrics.totalDeliveredOrders),
    },
    {
      label: 'Taxa de atraso',
      icon: TimerOff,
      tone: 'bad',
      value: formatPercent(metrics.lateDeliveryRate),
      visual: (
        <OnTimeLateBar onTime={metrics.onTimeDeliveredOrders} late={metrics.lateDeliveredOrders} />
      ),
    },
    {
      label: 'Taxa no prazo',
      icon: CircleCheck,
      tone: 'good',
      value: formatPercent(metrics.onTimeDeliveryRate),
    },
    {
      label: 'Tempo médio de entrega',
      icon: Clock,
      value:
        metrics.averageDeliveryDays === null
          ? MISSING
          : `${formatNumber(metrics.averageDeliveryDays)} dias`,
    },
  ];
}

function sellerKpis({ metrics }: SellerReport): Kpi[] {
  const onTime = metrics.eligibleDeliveredOrders - metrics.lateDeliveredOrders;
  return [
    {
      label: 'Pedidos',
      icon: ReceiptText,
      tone: 'info',
      value: formatInteger(metrics.totalOrders),
      hint: `${formatInteger(metrics.totalItems)} itens`,
    },
    {
      label: 'Receita de itens',
      icon: Wallet,
      tone: 'info',
      value: formatCurrency(metrics.totalItemRevenue),
    },
    {
      label: 'Taxa de atraso',
      icon: TimerOff,
      tone: 'bad',
      value: formatPercent(metrics.lateDeliveryRate),
      hint: `${formatInteger(metrics.eligibleDeliveredOrders)} pedidos elegíveis ao atraso`,
      visual: <OnTimeLateBar onTime={onTime} late={metrics.lateDeliveredOrders} />,
    },
    {
      label: 'Nota média',
      icon: Star,
      tone: 'warn',
      value: formatNumber(metrics.averageReviewScore),
      hint: `${formatInteger(metrics.reviewCount)} avaliações (a avaliação pertence ao pedido)`,
      visual:
        metrics.averageReviewScore === null ? null : (
          <ScoreBar score={metrics.averageReviewScore} />
        ),
    },
  ];
}

/** Resultado de uma análise de entregas: o mesmo na execução e no histórico. */
export function DeliveryResult({ report }: { report: DeliveryReport }) {
  return (
    <AnalysisReport
      sufficiency={report.sufficiency}
      degraded={report.degraded}
      analysis={report.analysis}
      level={report.analysis ? RISK_LEVELS[report.analysis.riskLevel] : undefined}
      kpis={deliveryKpis(report)}
      charts={
        report.breakdowns && (
          <DeliveryBreakdownsSection
            breakdowns={report.breakdowns}
            nationalRate={report.metrics.lateDeliveryRate}
          />
        )
      }
      insufficientText="Há poucos pedidos entregues no período para uma conclusão responsável, então o modelo não foi chamado."
    />
  );
}

/** Resultado de uma análise de vendedor: o mesmo na execução e no histórico. */
export function SellerResult({ report }: { report: SellerReport }) {
  return (
    <AnalysisReport
      sufficiency={report.sufficiency}
      degraded={report.degraded}
      analysis={report.analysis}
      level={report.analysis ? PERFORMANCE_LEVELS[report.analysis.performanceLevel] : undefined}
      kpis={sellerKpis(report)}
      charts={
        report.insights && (
          <SellerInsightsSection insights={report.insights} metrics={report.metrics} />
        )
      }
      insufficientText="O vendedor tem poucos pedidos no período para uma conclusão responsável, então o modelo não foi chamado."
    />
  );
}
