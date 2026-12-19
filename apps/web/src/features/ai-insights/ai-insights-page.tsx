import { Loader2, Play } from 'lucide-react';
import { useState } from 'react';

import type { LedgerLine } from '@/components/shared/ledger';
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

import { AnalysisError, AnalysisReport } from './analysis-report';
import { DeliveryBreakdownsSection } from './delivery-breakdowns';
import {
  useDeliveryAnalysis,
  useSellerAnalysis,
  type DeliveryReport,
  type SellerReport,
} from './api';

const RISK_LABELS = { low: 'Risco baixo', moderate: 'Risco moderado', high: 'Risco alto' };
const PERFORMANCE_LABELS = {
  low: 'Desempenho baixo',
  moderate: 'Desempenho moderado',
  high: 'Desempenho alto',
  undetermined: 'Desempenho indeterminado',
};

function deliveryLines({ metrics }: DeliveryReport): LedgerLine[] {
  return [
    { label: 'Pedidos entregues', value: formatInteger(metrics.totalDeliveredOrders) },
    { label: 'Entregues no prazo', value: formatInteger(metrics.onTimeDeliveredOrders) },
    { label: 'Entregues com atraso', value: formatInteger(metrics.lateDeliveredOrders) },
    { label: 'Taxa de atraso', value: formatPercent(metrics.lateDeliveryRate) },
    { label: 'Taxa no prazo', value: formatPercent(metrics.onTimeDeliveryRate) },
    {
      label: 'Tempo médio de entrega',
      value:
        metrics.averageDeliveryDays === null
          ? MISSING
          : `${formatNumber(metrics.averageDeliveryDays)} dias`,
    },
  ];
}

function sellerLines({ metrics }: SellerReport): LedgerLine[] {
  return [
    { label: 'Pedidos', value: formatInteger(metrics.totalOrders) },
    { label: 'Itens', value: formatInteger(metrics.totalItems) },
    { label: 'Receita de itens', value: formatCurrency(metrics.totalItemRevenue) },
    { label: 'Pedidos elegíveis ao atraso', value: formatInteger(metrics.eligibleDeliveredOrders) },
    { label: 'Taxa de atraso', value: formatPercent(metrics.lateDeliveryRate) },
    {
      label: 'Nota média',
      value: formatNumber(metrics.averageReviewScore),
      hint: `${formatInteger(metrics.reviewCount)} avaliações (a avaliação pertence ao pedido)`,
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
          <CardTitle>Delivery Intelligence</CardTitle>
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
      {analysis.isError && (
        <AnalysisError error={analysis.error} onRetry={() => analysis.mutate({ from, to })} />
      )}
      {report && (
        <AnalysisReport
          sufficiency={report.sufficiency}
          degraded={report.degraded}
          analysis={report.analysis}
          {...(report.analysis && { levelLabel: RISK_LABELS[report.analysis.riskLevel] })}
          metricLines={deliveryLines(report)}
          evidenceExtras={
            report.breakdowns && <DeliveryBreakdownsSection breakdowns={report.breakdowns} />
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
          <CardTitle>Seller Intelligence</CardTitle>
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
      {analysis.isError && <AnalysisError error={analysis.error} onRetry={run} />}
      {report && (
        <AnalysisReport
          sufficiency={report.sufficiency}
          degraded={report.degraded}
          analysis={report.analysis}
          {...(report.analysis && {
            levelLabel: PERFORMANCE_LABELS[report.analysis.performanceLevel],
          })}
          metricLines={sellerLines(report)}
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

      <Tabs defaultValue="delivery">
        <TabsList className="h-auto! flex-wrap">
          <TabsTrigger value="delivery">Delivery Intelligence</TabsTrigger>
          <TabsTrigger value="seller">Seller Intelligence</TabsTrigger>
          <TabsTrigger value="demand">Demand Intelligence</TabsTrigger>
        </TabsList>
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
