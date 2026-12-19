import { ChartNoAxesCombined, History, Loader2, Play, Store, Truck } from 'lucide-react';
import { useState } from 'react';

import { PageHeader } from '@/components/shared/page-header';
import { PeriodFilter } from '@/components/shared/period-filter';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useUrlFilters } from '@/hooks/use-url-filters';
import { formatPeriod } from '@/lib/format';

import { AnalysisError, ReportSkeleton } from './analysis-report';
import { DemandTab } from './demand-tab';
import { HistoryTab } from './history-tab';
import { DeliveryResult, SellerResult } from './report-views';
import { useDeliveryAnalysis, useSellerAnalysis } from './api';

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
      {report && !analysis.isPending && <DeliveryResult report={report} />}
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
      {report && !analysis.isPending && <SellerResult report={report} />}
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
            <TabsTrigger value="history">
              <History aria-hidden />
              Histórico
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
          <DemandTab />
        </TabsContent>
        <TabsContent value="history" className="space-y-4">
          <HistoryTab />
        </TabsContent>
      </Tabs>
    </>
  );
}
