import { Link, useLocation } from 'react-router-dom';

import { DataTable } from '@/components/shared/data-table';
import { DeliveryStatus } from '@/components/shared/delivery-status';
import { SelectFilter, TextFilters } from '@/components/shared/filters';
import { PageHeader } from '@/components/shared/page-header';
import { PaginationBar } from '@/components/shared/pagination-bar';
import { PeriodFilter } from '@/components/shared/period-filter';
import { EmptyBlock, QueryView } from '@/components/shared/query-view';
import { Badge } from '@/components/ui/badge';
import { TableCell, TableRow } from '@/components/ui/table';
import { useUrlFilters } from '@/hooks/use-url-filters';
import {
  ORDER_STATUSES,
  formatCurrency,
  formatDate,
  formatDateTime,
  formatInteger,
  formatPeriod,
  statusLabel,
} from '@/lib/format';

import { useOrders } from './api';

const COLUMNS = [
  'Pedido',
  'Cliente',
  'Status',
  'Compra',
  'Previsão',
  'Entrega',
  '#Itens',
  '#Valor dos itens',
  '#Frete',
];

export function OrdersPage() {
  const filters = useUrlFilters();
  const location = useLocation();
  const from = filters.getDay('from');
  const to = filters.getDay('to');
  const status = filters.get('status');
  const query = useOrders({
    page: filters.page,
    search: filters.get('search'),
    status,
    from,
    to,
  });
  const onClear = filters.hasFilters ? filters.clear : undefined;

  return (
    <>
      <PageHeader
        title="Pedidos"
        description={`Compras em: ${formatPeriod(from, to)} · status: ${status ? statusLabel(status) : 'todos'}. Mais recentes primeiro.`}
      />
      <div className="flex flex-wrap items-end gap-3">
        <TextFilters
          fields={[
            { name: 'search', label: 'ID do pedido', placeholder: 'Parte do identificador' },
          ]}
          values={filters.get}
          onSubmit={filters.set}
        />
        <SelectFilter
          label="Status"
          allLabel="Todos os status"
          value={status}
          options={ORDER_STATUSES.map((value) => ({ value, label: statusLabel(value) }))}
          onChange={(value) => filters.set({ status: value })}
        />
        <PeriodFilter from={from} to={to} onChange={filters.set} />
      </div>

      <QueryView query={query} onClear={onClear}>
        {({ data, pagination }) =>
          data.length === 0 ? (
            <EmptyBlock
              title="Nenhum pedido encontrado"
              description="Não há pedidos para os filtros selecionados."
              onClear={onClear}
            />
          ) : (
            <>
              <DataTable columns={COLUMNS}>
                {data.map((order) => (
                  <TableRow key={order.orderId}>
                    <TableCell className="font-mono text-xs">
                      <Link
                        className="inline-flex min-h-9 items-center text-primary underline-offset-4 hover:underline"
                        to={`/orders/${order.orderId}`}
                        state={{ search: location.search }}
                        title={order.orderId}
                      >
                        {order.orderId.slice(0, 8)}…
                      </Link>
                    </TableCell>
                    <TableCell className="font-mono text-xs" title={order.customerId}>
                      {order.customerId.slice(0, 8)}…
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">{statusLabel(order.status)}</Badge>
                    </TableCell>
                    <TableCell>{formatDateTime(order.purchaseTimestamp)}</TableCell>
                    <TableCell>{formatDate(order.estimatedDeliveryAt)}</TableCell>
                    <TableCell>
                      <div className="flex flex-col items-start gap-1">
                        <span>{formatDate(order.deliveredCustomerAt)}</span>
                        <DeliveryStatus
                          delivered={order.deliveredCustomerAt}
                          estimated={order.estimatedDeliveryAt}
                        />
                      </div>
                    </TableCell>
                    <TableCell className="text-right">{formatInteger(order.itemCount)}</TableCell>
                    <TableCell className="text-right">
                      {formatCurrency(order.totalItemValue)}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatCurrency(order.totalFreight)}
                    </TableCell>
                  </TableRow>
                ))}
              </DataTable>
              <PaginationBar pagination={pagination} onPage={filters.setPage} />
            </>
          )
        }
      </QueryView>
    </>
  );
}
