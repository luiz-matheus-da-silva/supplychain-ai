import { Database } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, LabelList, XAxis, YAxis } from 'recharts';

import { DeliverySplit } from '@/components/shared/delivery-split';
import { PageHeader } from '@/components/shared/page-header';
import { PeriodFilter } from '@/components/shared/period-filter';
import { EmptyBlock, ErrorBlock, LoadingBlock, QueryView } from '@/components/shared/query-view';
import { StatStrip } from '@/components/shared/stat-strip';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart';
import { useDeliveryMetrics } from '@/features/deliveries/api';
import { useUrlFilters } from '@/hooks/use-url-filters';
import {
  MISSING,
  formatCompactCurrency,
  formatCurrency,
  formatInteger,
  formatNumber,
  formatPercent,
  formatPeriod,
} from '@/lib/format';

import { useDashboardSummary } from './api';

export function DashboardPage() {
  const filters = useUrlFilters();
  const from = filters.getDay('from');
  const to = filters.getDay('to');
  const summary = useDashboardSummary(from, to);
  const deliveries = useDeliveryMetrics(from, to);
  const onClear = filters.hasFilters ? filters.clear : undefined;

  return (
    <>
      <PageHeader
        title="Visão geral da operação"
        description={`Pedidos comprados em: ${formatPeriod(from, to)}.`}
        actions={<PeriodFilter from={from} to={to} onChange={filters.set} />}
      />
      <Alert>
        <Database />
        <AlertDescription>
          Dados históricos do Brazilian E-Commerce Public Dataset by Olist. Não são informações em
          tempo real.
        </AlertDescription>
      </Alert>

      <QueryView query={summary} onClear={onClear}>
        {(data) => {
          if (data.totalOrders === 0) {
            return (
              <EmptyBlock
                title="Nenhum pedido no período"
                description="Não há pedidos comprados no intervalo selecionado."
                onClear={onClear}
              />
            );
          }
          // A API devolve taxa 0 quando não há entregas; isso não é "0% de atraso".
          const noDeliveries = deliveries.data?.totalDeliveredOrders === 0;

          return (
            <div className="space-y-4">
              <StatStrip
                stats={[
                  { label: 'Total de pedidos', value: formatInteger(data.totalOrders) },
                  { label: 'Receita de itens', value: formatCurrency(data.totalItemRevenue) },
                  { label: 'Frete total', value: formatCurrency(data.totalFreight) },
                  {
                    label: 'Ticket médio',
                    value: formatCurrency(data.averageOrderValue),
                    hint: 'Receita de itens ÷ total de pedidos',
                  },
                  {
                    label: 'Nota média',
                    value: formatNumber(data.averageReviewScore),
                    hint:
                      data.averageReviewScore === null ? 'Sem avaliações no período' : 'de 1 a 5',
                  },
                ]}
              />

              <div className="grid gap-4 lg:grid-cols-5">
                <Card className="lg:col-span-3">
                  <CardHeader>
                    <CardTitle>Cumprimento do prazo prometido</CardTitle>
                    <CardDescription>Pedidos entregues depois da data estimada.</CardDescription>
                    <CardAction>
                      <Button asChild variant="link">
                        <Link to={{ pathname: '/deliveries', search: filters.search }}>
                          Ver entregas
                        </Link>
                      </Button>
                    </CardAction>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex flex-wrap items-baseline gap-x-3">
                      <span className="text-5xl font-semibold tracking-tight tabular-nums">
                        {noDeliveries ? MISSING : formatPercent(data.lateDeliveryRate)}
                      </span>
                      <span className="text-sm text-muted-foreground">
                        {noDeliveries
                          ? 'Sem entregas com datas suficientes para calcular'
                          : `de atraso · ${formatInteger(data.lateDeliveredOrders)} pedidos entregues com atraso`}
                      </span>
                    </div>
                    {deliveries.data ? (
                      !noDeliveries && (
                        <DeliverySplit
                          onTime={deliveries.data.onTimeDeliveredOrders}
                          late={deliveries.data.lateDeliveredOrders}
                          lateRate={deliveries.data.lateDeliveryRate}
                        />
                      )
                    ) : deliveries.isError ? (
                      <ErrorBlock
                        title="Detalhe das entregas indisponível"
                        error={deliveries.error}
                        onRetry={() => void deliveries.refetch()}
                      />
                    ) : (
                      <LoadingBlock rows={1} />
                    )}
                  </CardContent>
                </Card>

                <Card className="lg:col-span-2">
                  <CardHeader>
                    <CardTitle>Itens × frete</CardTitle>
                    <CardDescription>Valores somados no período.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <ChartContainer
                      config={{ value: { label: 'Valor', color: 'var(--chart-1)' } }}
                      className="h-40 w-full"
                    >
                      <BarChart
                        accessibilityLayer
                        layout="vertical"
                        data={[
                          { name: 'Itens', value: data.totalItemRevenue },
                          { name: 'Frete', value: data.totalFreight },
                        ]}
                        margin={{ right: 72 }}
                      >
                        <XAxis type="number" hide />
                        <YAxis type="category" dataKey="name" tickLine={false} axisLine={false} />
                        <ChartTooltip content={<ChartTooltipContent />} />
                        <Bar
                          dataKey="value"
                          fill="var(--color-value)"
                          radius={4}
                          isAnimationActive={false}
                        >
                          <LabelList
                            dataKey="value"
                            position="right"
                            className="fill-foreground text-xs"
                            formatter={(value: unknown) => formatCompactCurrency(Number(value))}
                          />
                        </Bar>
                      </BarChart>
                    </ChartContainer>
                  </CardContent>
                </Card>
              </div>
              <p className="text-xs text-muted-foreground">
                A evolução mensal ficará para uma etapa futura: a API ainda não fornece séries
                temporais.
              </p>
            </div>
          );
        }}
      </QueryView>
    </>
  );
}
