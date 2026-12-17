import {
  ArrowRight,
  Banknote,
  Calculator,
  Database,
  ShoppingCart,
  Star,
  Truck,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, XAxis, YAxis } from 'recharts';

import { DeliveryGrid } from '@/components/shared/delivery-grid';
import { Ledger } from '@/components/shared/ledger';
import { PageHeader } from '@/components/shared/page-header';
import { PeriodFilter } from '@/components/shared/period-filter';
import { EmptyBlock, ErrorBlock, LoadingBlock, QueryView } from '@/components/shared/query-view';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart';
import { useDeliveryMetrics } from '@/features/deliveries/api';
import { useUrlFilters } from '@/hooks/use-url-filters';
import {
  MISSING,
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
        title="O prazo está sendo cumprido?"
        description={`Pedidos comprados em: ${formatPeriod(from, to)}.`}
        actions={<PeriodFilter from={from} to={to} onChange={filters.set} />}
      />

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
            <div className="grid gap-8 xl:grid-cols-[2fr_1fr]">
              <Card className="py-6">
                <CardContent className="space-y-6 px-6">
                  <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
                    <p className="text-8xl leading-none font-bold tracking-tight tabular-nums [font-stretch:65%]">
                      {noDeliveries ? MISSING : formatPercent(data.lateDeliveryRate)}
                    </p>
                    <p className="max-w-xs pb-1 text-sm text-muted-foreground">
                      {noDeliveries
                        ? 'Sem entregas com datas suficientes para calcular'
                        : `das entregas chegaram depois do prometido: ${formatInteger(data.lateDeliveredOrders)} pedidos.`}
                    </p>
                  </div>
                  {deliveries.data ? (
                    !noDeliveries && (
                      <DeliveryGrid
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
                    <LoadingBlock rows={3} />
                  )}
                  <Button asChild variant="outline">
                    <Link to={{ pathname: '/deliveries', search: filters.search }}>
                      Ver entregas
                      <ArrowRight />
                    </Link>
                  </Button>
                </CardContent>
              </Card>

              <div className="space-y-8 xl:pt-2">
                <Ledger
                  lines={[
                    {
                      label: 'Total de pedidos',
                      icon: ShoppingCart,
                      value: formatInteger(data.totalOrders),
                    },
                    {
                      label: 'Receita de itens',
                      icon: Banknote,
                      value: formatCurrency(data.totalItemRevenue),
                    },
                    { label: 'Frete total', icon: Truck, value: formatCurrency(data.totalFreight) },
                    {
                      label: 'Ticket médio',
                      icon: Calculator,
                      value: formatCurrency(data.averageOrderValue),
                      hint: 'Receita de itens ÷ total de pedidos',
                    },
                    {
                      label: 'Nota média',
                      icon: Star,
                      value: formatNumber(data.averageReviewScore),
                      hint:
                        data.averageReviewScore === null ? 'Sem avaliações no período' : 'de 1 a 5',
                    },
                  ]}
                />
                <section className="space-y-2">
                  <h2 className="text-sm font-semibold">Itens × frete</h2>
                  <ChartContainer
                    config={{ value: { label: 'Valor', color: 'var(--chart-1)' } }}
                    className="h-20 w-full"
                  >
                    <BarChart
                      accessibilityLayer
                      layout="vertical"
                      data={[
                        { name: 'Itens', value: data.totalItemRevenue },
                        { name: 'Frete', value: data.totalFreight },
                      ]}
                    >
                      <XAxis type="number" hide />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={40}
                        tickLine={false}
                        axisLine={false}
                      />
                      <ChartTooltip content={<ChartTooltipContent />} />
                      <Bar
                        dataKey="value"
                        fill="var(--color-value)"
                        radius={2}
                        isAnimationActive={false}
                      />
                    </BarChart>
                  </ChartContainer>
                </section>
              </div>
            </div>
          );
        }}
      </QueryView>

      <Alert variant="info">
        <Database />
        <AlertDescription>
          Dados históricos do Brazilian E-Commerce Public Dataset by Olist, não em tempo real. A
          evolução mensal depende de séries que a API ainda não fornece.
        </AlertDescription>
      </Alert>
    </>
  );
}
