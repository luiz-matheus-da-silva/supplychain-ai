import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from 'recharts';

import { DeliverySplit } from '@/components/shared/delivery-split';
import { PageHeader } from '@/components/shared/page-header';
import { PeriodFilter } from '@/components/shared/period-filter';
import { EmptyBlock, QueryView } from '@/components/shared/query-view';
import { StatStrip } from '@/components/shared/stat-strip';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart';
import { useUrlFilters } from '@/hooks/use-url-filters';
import { formatInteger, formatPercent, formatPeriod } from '@/lib/format';

import { useDeliveryMetrics } from './api';

export function DeliveriesPage() {
  const filters = useUrlFilters();
  const from = filters.getDay('from');
  const to = filters.getDay('to');
  const query = useDeliveryMetrics(from, to);
  const onClear = filters.hasFilters ? filters.clear : undefined;

  return (
    <>
      <PageHeader
        title="Entregas"
        description={`Histórico de pedidos comprados em: ${formatPeriod(from, to)}. Sem rastreamento em tempo real.`}
        actions={<PeriodFilter from={from} to={to} onChange={filters.set} />}
      />

      <QueryView query={query} onClear={onClear}>
        {(data) =>
          data.totalDeliveredOrders === 0 ? (
            <EmptyBlock
              title="Nenhuma entrega no período"
              description="Não há pedidos com data real e data estimada de entrega neste intervalo."
              onClear={onClear}
            />
          ) : (
            <div className="space-y-4">
              <StatStrip
                stats={[
                  {
                    label: 'Pedidos entregues',
                    value: formatInteger(data.totalDeliveredOrders),
                    hint: 'Com data real e estimada',
                  },
                  { label: 'No prazo', value: formatInteger(data.onTimeDeliveredOrders) },
                  { label: 'Com atraso', value: formatInteger(data.lateDeliveredOrders) },
                  { label: 'Taxa de atraso', value: formatPercent(data.lateDeliveryRate) },
                ]}
              />
              <Card>
                <CardHeader>
                  <CardTitle>No prazo × com atraso</CardTitle>
                  <CardDescription>Quantidade de pedidos entregues no período.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <ChartContainer config={{ orders: { label: 'Pedidos' } }} className="h-64 w-full">
                    <BarChart
                      accessibilityLayer
                      data={[
                        { name: 'No prazo', orders: data.onTimeDeliveredOrders },
                        { name: 'Com atraso', orders: data.lateDeliveredOrders },
                      ]}
                    >
                      <CartesianGrid vertical={false} />
                      <XAxis dataKey="name" tickLine={false} axisLine={false} />
                      <YAxis
                        tickLine={false}
                        axisLine={false}
                        width={64}
                        tickFormatter={(value) => formatInteger(Number(value))}
                      />
                      <ChartTooltip content={<ChartTooltipContent />} />
                      <Bar dataKey="orders" radius={4} maxBarSize={96} isAnimationActive={false}>
                        <Cell fill="var(--success)" />
                        <Cell fill="var(--destructive)" />
                      </Bar>
                    </BarChart>
                  </ChartContainer>
                  <DeliverySplit
                    onTime={data.onTimeDeliveredOrders}
                    late={data.lateDeliveredOrders}
                    lateRate={data.lateDeliveryRate}
                  />
                </CardContent>
              </Card>
            </div>
          )
        }
      </QueryView>

      <Card>
        <CardHeader>
          <CardTitle>Como o atraso é calculado</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>
            Há atraso observado quando a data real de entrega é posterior à data estimada. A
            comparação considera data e hora: uma entrega no próprio dia previsto, depois do horário
            registrado na estimativa, conta como atraso.
          </p>
          <p>
            Taxa de atraso = pedidos com atraso ÷ pedidos com as duas datas. Pedidos sem data real ou
            estimada ficam fora do cálculo.
          </p>
        </CardContent>
      </Card>
    </>
  );
}
