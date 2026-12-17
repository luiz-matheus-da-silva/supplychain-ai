import { CircleCheck, Clock, PackageCheck } from 'lucide-react';

import { DeliveryGrid } from '@/components/shared/delivery-grid';
import { DeliveryStatus } from '@/components/shared/delivery-status';
import { Ledger } from '@/components/shared/ledger';
import { PageHeader } from '@/components/shared/page-header';
import { PeriodFilter } from '@/components/shared/period-filter';
import { EmptyBlock, QueryView } from '@/components/shared/query-view';
import { Card, CardContent } from '@/components/ui/card';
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
            <Card className="py-6">
              <CardContent className="grid gap-8 px-6 lg:grid-cols-[1fr_2fr]">
                <div className="space-y-6">
                  <div>
                    <p className="text-8xl leading-none font-bold tracking-tight tabular-nums [font-stretch:65%]">
                      {formatPercent(data.lateDeliveryRate)}
                    </p>
                    <p className="mt-2 text-sm text-muted-foreground">Taxa de atraso</p>
                  </div>
                  <Ledger
                    lines={[
                      {
                        label: 'Pedidos entregues',
                        icon: PackageCheck,
                        value: formatInteger(data.totalDeliveredOrders),
                        hint: 'Com data real e estimada',
                      },
                      {
                        label: 'No prazo',
                        icon: CircleCheck,
                        value: formatInteger(data.onTimeDeliveredOrders),
                      },
                      {
                        label: 'Com atraso',
                        icon: Clock,
                        value: formatInteger(data.lateDeliveredOrders),
                      },
                    ]}
                  />
                </div>
                <DeliveryGrid
                  onTime={data.onTimeDeliveredOrders}
                  late={data.lateDeliveredOrders}
                  lateRate={data.lateDeliveryRate}
                />
              </CardContent>
            </Card>
          )
        }
      </QueryView>

      <section className="grid gap-6 pt-4 lg:grid-cols-[2fr_1fr]">
        <div className="space-y-2 text-sm text-muted-foreground">
          <h2 className="font-semibold text-foreground">Como o atraso é calculado</h2>
          <p className="max-w-prose">
            Há atraso observado quando a data real de entrega é posterior à data estimada. A
            comparação considera data e hora: uma entrega no próprio dia previsto, depois do horário
            registrado na estimativa, conta como atraso.
          </p>
          <p className="max-w-prose">
            Taxa de atraso = pedidos com atraso ÷ pedidos com as duas datas. Pedidos sem data real
            ou estimada ficam fora do cálculo.
          </p>
        </div>
        <figure className="space-y-3">
          <figcaption className="text-sm font-semibold">Como ler a régua de prazo</figcaption>
          <DeliveryStatus delivered="2018-01-04T12:00:00Z" estimated="2018-01-10T12:00:00Z" />
          <DeliveryStatus delivered="2018-01-13T12:00:00Z" estimated="2018-01-10T12:00:00Z" />
          <p className="text-xs text-muted-foreground">
            Exemplo ilustrativo, não são pedidos reais.
          </p>
        </figure>
      </section>
    </>
  );
}
