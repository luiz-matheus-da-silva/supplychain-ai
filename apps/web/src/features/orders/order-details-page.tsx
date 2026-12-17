import { ChevronLeft, Star } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';

import { DataTable } from '@/components/shared/data-table';
import { DeliveryStatus } from '@/components/shared/delivery-status';
import { PageHeader } from '@/components/shared/page-header';
import { QueryView } from '@/components/shared/query-view';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { TableCell, TableRow } from '@/components/ui/table';
import { MISSING, formatCurrency, formatDate, formatDateTime, statusLabel } from '@/lib/format';

import { useOrder } from './api';

const PAYMENT_LABELS: Record<string, string> = {
  credit_card: 'Cartão de crédito',
  debit_card: 'Cartão de débito',
  boleto: 'Boleto',
  voucher: 'Voucher',
  not_defined: 'Não definido',
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-base font-semibold">{title}</h2>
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
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex flex-wrap items-center gap-2">
                  <Badge variant="secondary">{statusLabel(order.status)}</Badge>
                  <DeliveryStatus
                    delivered={order.deliveredCustomerAt}
                    estimated={order.estimatedDeliveryAt}
                  />
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <ol className="grid gap-4 sm:grid-cols-5">
                  {[
                    ['Compra', formatDateTime(order.purchaseTimestamp)],
                    ['Aprovação', formatDateTime(order.approvedAt)],
                    ['Postagem', formatDateTime(order.deliveredCarrierAt)],
                    ['Entrega', formatDateTime(order.deliveredCustomerAt)],
                    ['Previsão de entrega', formatDate(order.estimatedDeliveryAt)],
                  ].map(([label, value], index) => (
                    <li
                      key={label}
                      className={`border-t-2 pt-2 ${index === 4 ? 'border-dashed border-warning' : value === MISSING ? '' : 'border-primary'}`}
                    >
                      <p className="text-xs text-muted-foreground">{label}</p>
                      <p className="text-sm font-medium tabular-nums">{value}</p>
                    </li>
                  ))}
                </ol>
                <p className="text-sm">
                  <span className="text-muted-foreground">Cliente: </span>
                  <span className="font-mono text-xs break-all">{order.customerId}</span>
                </p>
              </CardContent>
            </Card>

            <Section title="Itens">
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
                        {item.sellerCity ?? MISSING} / {item.sellerState ?? MISSING}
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
              <Section title="Pagamentos">
                {order.payments.length === 0 ? (
                  <Absent>Sem pagamentos registrados.</Absent>
                ) : (
                  <DataTable columns={['Sequência', 'Tipo', '#Parcelas', '#Valor']}>
                    {order.payments.map((payment) => (
                      <TableRow key={payment.sequential}>
                        <TableCell>{payment.sequential}</TableCell>
                        <TableCell>{PAYMENT_LABELS[payment.type] ?? payment.type}</TableCell>
                        <TableCell className="text-right">{payment.installments}</TableCell>
                        <TableCell className="text-right">
                          {formatCurrency(payment.value)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </DataTable>
                )}
              </Section>

              <Section title="Avaliações">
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
