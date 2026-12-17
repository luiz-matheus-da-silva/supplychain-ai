import {
  BadgeCheck,
  CalendarClock,
  ChevronLeft,
  CreditCard,
  MessageSquare,
  Package,
  PackageCheck,
  ShoppingCart,
  Star,
  Truck,
  type LucideIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';

import { DataTable } from '@/components/shared/data-table';
import { DeliveryStatus } from '@/components/shared/delivery-status';
import { Ledger } from '@/components/shared/ledger';
import { StatusBadge } from '@/components/shared/status-badge';
import { PageHeader } from '@/components/shared/page-header';
import { QueryView } from '@/components/shared/query-view';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { TableCell, TableRow } from '@/components/ui/table';
import { MISSING, formatCurrency, formatDate, formatDateTime } from '@/lib/format';
import { formatCity } from '@/lib/city';

import { useOrder } from './api';

const PAYMENT_LABELS: Record<string, string> = {
  credit_card: 'Cartão de crédito',
  debit_card: 'Cartão de débito',
  boleto: 'Boleto',
  voucher: 'Voucher',
  not_defined: 'Não definido',
};

function Section({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <section className="space-y-2">
      <h2 className="flex items-center gap-2 text-base font-semibold">
        <Icon aria-hidden className="size-4 text-muted-foreground" />
        {title}
      </h2>
      {children}
    </section>
  );
}

const Absent = ({ children }: { children: string }) => (
  <p className="text-sm text-muted-foreground">{children}</p>
);

export function OrderDetailsPage() {
  const { id = '' } = useParams();
  const location = useLocation();
  const listSearch = (location.state as { search?: string } | null)?.search ?? '';
  const query = useOrder(id);

  return (
    <>
      <div>
        <Button asChild variant="link" className="px-0">
          <Link to={{ pathname: '/orders', search: listSearch }}>
            <ChevronLeft />
            Pedidos
          </Link>
        </Button>
        <PageHeader
          title="Detalhes do pedido"
          description={<span className="font-mono break-all">{id}</span>}
        />
      </div>

      <QueryView query={query}>
        {({ data: order }) => (
          <div className="space-y-8">
            <Card className="py-6">
              <CardContent className="space-y-6 px-6">
                <div className="mx-auto max-w-xl space-y-2">
                  <DeliveryStatus
                    large
                    delivered={order.deliveredCustomerAt}
                    estimated={order.estimatedDeliveryAt}
                  />
                </div>
                <ol className="grid gap-4 border-t border-dashed pt-4 sm:grid-cols-5">
                  {(
                    [
                      [ShoppingCart, 'Compra', formatDateTime(order.purchaseTimestamp)],
                      [BadgeCheck, 'Aprovação', formatDateTime(order.approvedAt)],
                      [Truck, 'Postagem', formatDateTime(order.deliveredCarrierAt)],
                      [PackageCheck, 'Entrega', formatDateTime(order.deliveredCustomerAt)],
                      [CalendarClock, 'Previsão de entrega', formatDate(order.estimatedDeliveryAt)],
                    ] as const
                  ).map(([Icon, label, value]) => (
                    <li key={label}>
                      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Icon aria-hidden className="size-3.5" />
                        {label}
                      </p>
                      <p className="text-sm font-medium tabular-nums">{value}</p>
                    </li>
                  ))}
                </ol>
                <p className="flex flex-wrap items-center gap-2 text-sm">
                  <StatusBadge status={order.status} />
                  <span className="text-muted-foreground">Cliente</span>
                  <span className="font-mono text-xs break-all">{order.customerId}</span>
                </p>
              </CardContent>
            </Card>

            <Section title="Itens" icon={Package}>
              {order.items.length === 0 ? (
                <Absent>Este pedido não possui itens registrados.</Absent>
              ) : (
                <DataTable
                  columns={[
                    'Item',
                    'Produto',
                    'Categoria',
                    'Vendedor',
                    'Cidade / UF',
                    '#Preço',
                    '#Frete',
                  ]}
                >
                  {order.items.map((item) => (
                    <TableRow key={item.orderItemId}>
                      <TableCell>{item.orderItemId}</TableCell>
                      <TableCell className="font-mono text-xs">{item.productId}</TableCell>
                      <TableCell>{item.categoryName ?? MISSING}</TableCell>
                      <TableCell className="font-mono text-xs">{item.sellerId}</TableCell>
                      <TableCell>
                        {formatCity(item.sellerCity, item.sellerState) ?? MISSING} /{' '}
                        {item.sellerState ?? MISSING}
                      </TableCell>
                      <TableCell className="text-right">{formatCurrency(item.price)}</TableCell>
                      <TableCell className="text-right">
                        {formatCurrency(item.freightValue)}
                      </TableCell>
                    </TableRow>
                  ))}
                </DataTable>
              )}
            </Section>

            <div className="grid gap-6 lg:grid-cols-2">
              <Section title="Pagamentos" icon={CreditCard}>
                {order.payments.length === 0 ? (
                  <Absent>Sem pagamentos registrados.</Absent>
                ) : (
                  <Card>
                    <CardContent>
                      <Ledger
                        lines={order.payments.map((payment) => ({
                          label: PAYMENT_LABELS[payment.type] ?? payment.type,
                          value: formatCurrency(payment.value),
                          hint: `Sequência ${payment.sequential} · ${payment.installments} ${payment.installments === 1 ? 'parcela' : 'parcelas'}`,
                        }))}
                      />
                    </CardContent>
                  </Card>
                )}
              </Section>

              <Section title="Avaliações" icon={MessageSquare}>
                {order.reviews.length === 0 ? (
                  <Absent>Pedido sem avaliação.</Absent>
                ) : (
                  <Card>
                    <CardContent>
                      <ul className="divide-y">
                        {order.reviews.map((review) => (
                          <li key={review.reviewId} className="space-y-1 py-3 first:pt-0 last:pb-0">
                            <p className="flex items-center gap-1 text-sm font-medium tabular-nums">
                              <Star className="size-4 fill-warning text-warning" aria-hidden />
                              Nota {review.score} de 5
                            </p>
                            <p className="text-sm">{review.commentTitle ?? 'Sem título'}</p>
                            <p className="text-sm text-muted-foreground">
                              {review.commentMessage ?? 'Sem comentário'}
                            </p>
                          </li>
                        ))}
                      </ul>
                    </CardContent>
                  </Card>
                )}
              </Section>
            </div>
          </div>
        )}
      </QueryView>
    </>
  );
}
