import {
  ChartNoAxesCombined,
  CircleCheck,
  Clock,
  Loader2,
  PackageCheck,
  Play,
  ReceiptText,
  ShieldAlert,
  ShieldCheck,
  ShieldQuestionMark,
  ShieldX,
  Star,
  Store,
  TimerOff,
  Truck,
  Wallet,
} from 'lucide-react';
import { useState } from 'react';

import { PageHeader } from '@/components/shared/page-header';
import { PeriodFilter } from '@/components/shared/period-filter';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useUrlFilters } from '@/hooks/use-url-filters';
import {
  MISSING,
  formatCurrency,
  formatInteger,
  formatNumber,
  formatPercent,
  formatPeriod,
} from '@/lib/format';

import { AnalysisError, AnalysisReport, ReportSkeleton, type Level } from './analysis-report';
import { DeliveryBreakdownsSection } from './delivery-breakdowns';
import { OnTimeLateBar, ScoreBar, type Kpi } from './report-parts';
import { SellerInsightsSection } from './seller-insights';
import {
  useDeliveryAnalysis,
  useSellerAnalysis,
  type DeliveryReport,
  type SellerReport,
} from './api';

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

function RunningNotice() {
  return (
    <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
      <Loader2 className="size-4 animate-spin" />
      Analisando com o modelo local. Isso pode levar dezenas de segundos.
    </p>
  );
}

function DeliveryTab({ from, to }: { from?: string | undefined; to?: string | undefined }) {
  const analysis = useDeliveryAnalysis();
  const report = analysis.data;

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Truck aria-hidden className="size-4 text-info" />
            Delivery Intelligence
          </CardTitle>
          <CardDescription>
            Análise de padrões de prazo e atraso nas entregas. Período: {formatPeriod(from, to)}.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Button disabled={analysis.isPending} onClick={() => analysis.mutate({ from, to })}>
            <Play />
            Executar análise
          </Button>
          {analysis.isPending && <RunningNotice />}
        </CardContent>
      </Card>
      {analysis.isPending && <ReportSkeleton />}
      {analysis.isError && (
        <AnalysisError error={analysis.error} onRetry={() => analysis.mutate({ from, to })} />
      )}
      {report && !analysis.isPending && (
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
      )}
    </>
  );
}

function SellerTab({ from, to }: { from?: string | undefined; to?: string | undefined }) {
  const [sellerId, setSellerId] = useState('');
  const analysis = useSellerAnalysis();
  const report = analysis.data;
  const id = sellerId.trim();
  const run = () => analysis.mutate({ sellerId: id, from, to });

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Store aria-hidden className="size-4 text-info" />
            Seller Intelligence
          </CardTitle>
          <CardDescription>
            Análise do desempenho operacional de um vendedor. Período: {formatPeriod(from, to)}.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <form
            className="flex flex-wrap items-end gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              if (id) run();
            }}
          >
            <Field className="w-full gap-1 sm:w-96">
              <FieldLabel htmlFor="seller-id">ID do vendedor</FieldLabel>
              <Input
                id="seller-id"
                value={sellerId}
                onChange={(event) => setSellerId(event.target.value)}
              />
            </Field>
            <Button type="submit" disabled={!id || analysis.isPending}>
              <Play />
              Executar análise
            </Button>
          </form>
          {analysis.isPending && <RunningNotice />}
        </CardContent>
      </Card>
      {analysis.isPending && <ReportSkeleton />}
      {analysis.isError && <AnalysisError error={analysis.error} onRetry={run} />}
      {report && !analysis.isPending && (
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
      )}
    </>
  );
}

export function AiInsightsPage() {
  const filters = useUrlFilters();
  const from = filters.getDay('from');
  const to = filters.getDay('to');

  return (
    <>
      <PageHeader
        title="AI Insights"
        description="Análises assistidas por IA. Os números são calculados pela aplicação; o modelo só os interpreta."
        actions={<PeriodFilter from={from} to={to} onChange={filters.set} />}
      />

      <Tabs defaultValue="delivery" className="gap-4">
        <div className="max-w-full overflow-x-auto">
          <TabsList>
            <TabsTrigger value="delivery">
              <Truck aria-hidden />
              Delivery Intelligence
            </TabsTrigger>
            <TabsTrigger value="seller">
              <Store aria-hidden />
              Seller Intelligence
            </TabsTrigger>
            <TabsTrigger value="demand">
              <ChartNoAxesCombined aria-hidden />
              Demand Intelligence
            </TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="delivery" className="space-y-4">
          <DeliveryTab from={from} to={to} />
        </TabsContent>
        <TabsContent value="seller" className="space-y-4">
          <SellerTab from={from} to={to} />
        </TabsContent>
        <TabsContent value="demand" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex flex-wrap items-center gap-2">
                Demand Intelligence
                <Badge variant="outline">Planejado</Badge>
              </CardTitle>
              <CardDescription>
                Análise da demanda histórica por categoria. Ainda não está disponível; nenhuma
                análise é executada ou simulada.
              </CardDescription>
            </CardHeader>
          </Card>
        </TabsContent>
      </Tabs>
    </>
  );
}
