import { Info } from 'lucide-react';

import { DataTable } from '@/components/shared/data-table';
import { SelectFilter, TextFilters } from '@/components/shared/filters';
import { PageHeader } from '@/components/shared/page-header';
import { PaginationBar } from '@/components/shared/pagination-bar';
import { PeriodFilter } from '@/components/shared/period-filter';
import { EmptyBlock, QueryView } from '@/components/shared/query-view';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { TableCell, TableRow } from '@/components/ui/table';
import { useUrlFilters } from '@/hooks/use-url-filters';
import {
  BRAZIL_STATES,
  MISSING,
  formatCurrency,
  formatInteger,
  formatNumber,
  formatPercent,
  formatPeriod,
} from '@/lib/format';

import { useSellers } from './api';

/** Convenção de leitura da interface: abaixo disso, o percentual oscila demais para comparar. */
const SMALL_SAMPLE = 30;

const METRIC_LABELS: Record<string, string> = {
  totalOrders: 'Total de pedidos',
  totalItems: 'Total de itens',
  totalItemRevenue: 'Receita de itens',
  totalFreight: 'Frete',
  eligibleDeliveredOrders: 'Pedidos elegíveis para atraso',
  lateDeliveredOrders: 'Pedidos entregues com atraso',
  lateDeliveryRate: 'Taxa de atraso',
  averageReviewScore: 'Nota média dos pedidos',
  reviewCount: 'Quantidade de avaliações',
};

const COLUMNS = [
  'Vendedor',
  'Cidade / UF · CEP',
  '#Pedidos',
  '#Itens',
  '#Receita de itens',
  '#Frete',
  '#Elegíveis',
  '#Com atraso',
  '#Taxa de atraso',
  '#Nota dos pedidos',
];

const NoData = () => <span className="text-muted-foreground">Sem dados</span>;

export function SellersPage() {
  const filters = useUrlFilters();
  const from = filters.getDay('from');
  const to = filters.getDay('to');
  const state = filters.get('state');
  const query = useSellers({
    page: filters.page,
    search: filters.get('search'),
    sellerId: filters.get('sellerId'),
    city: filters.get('city'),
    state,
    from,
    to,
  });
  const onClear = filters.hasFilters ? filters.clear : undefined;

  return (
    <>
      <PageHeader
        title="Vendedores"
        description={`Métricas de pedidos comprados em: ${formatPeriod(from, to)}. Ordenados por identificador; não é um ranking.`}
      />
      <div className="flex flex-wrap items-end gap-3">
        <TextFilters
          fields={[
            { name: 'search', label: 'Busca', placeholder: 'ID, cidade ou UF' },
            {
              name: 'sellerId',
              label: 'ID do vendedor',
              placeholder: 'ID completo',
              maxLength: 50,
            },
            { name: 'city', label: 'Cidade' },
          ]}
          values={filters.get}
          onSubmit={filters.set}
        />
        <SelectFilter
          label="Estado"
          allLabel="Todos os estados"
          value={state}
          options={BRAZIL_STATES.map((uf) => ({ value: uf, label: uf }))}
          onChange={(value) => filters.set({ state: value })}
        />
        <PeriodFilter from={from} to={to} onChange={filters.set} />
      </div>

      <QueryView query={query} onClear={onClear}>
        {({ data, pagination, metadata }) => (
          <div className="space-y-4">
            <Alert>
              <Info />
              <AlertTitle>
                Período analisado: {formatPeriod(metadata.period.from, metadata.period.to)} (data da
                compra)
              </AlertTitle>
              <AlertDescription>
                <ul className="list-disc space-y-1 pl-4">
                  {metadata.limitations.map((limitation) => (
                    <li key={limitation}>{limitation}</li>
                  ))}
                  <li>
                    “Amostra pequena” marca taxas calculadas com menos de {SMALL_SAMPLE} entregas
                    elegíveis; não as use para comparar vendedores.
                  </li>
                </ul>
              </AlertDescription>
            </Alert>

            {data.length === 0 ? (
              <EmptyBlock
                title="Nenhum vendedor encontrado"
                description="Não há vendedores para os filtros selecionados."
                onClear={onClear}
              />
            ) : (
              <div>
                <DataTable columns={COLUMNS}>
                  {data.map((seller) => (
                    <TableRow key={seller.sellerId} className="h-11">
                      <TableCell className="font-mono text-xs" title={seller.sellerId}>
                        {seller.sellerId.slice(0, 8)}…
                      </TableCell>
                      <TableCell>
                        <p>
                          {seller.city ?? MISSING} / {seller.state ?? MISSING}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          CEP {seller.zipCodePrefix ?? MISSING}
                        </p>
                      </TableCell>
                      <TableCell className="text-right">
                        {formatInteger(seller.totalOrders)}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatInteger(seller.totalItems)}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatCurrency(seller.totalItemRevenue)}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatCurrency(seller.totalFreight)}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatInteger(seller.eligibleDeliveredOrders)}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatInteger(seller.lateDeliveredOrders)}
                      </TableCell>
                      <TableCell className="text-right">
                        {seller.lateDeliveryRate === null ? (
                          <NoData />
                        ) : (
                          <div className="flex flex-col items-end gap-1">
                            <span className="font-medium">
                              {formatPercent(seller.lateDeliveryRate)}
                            </span>
                            {seller.eligibleDeliveredOrders < SMALL_SAMPLE && (
                              <Badge variant="outline" className="text-warning">
                                Amostra pequena
                              </Badge>
                            )}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <p>
                          {seller.averageReviewScore === null ? (
                            <NoData />
                          ) : (
                            formatNumber(seller.averageReviewScore)
                          )}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatInteger(seller.reviewCount)}{' '}
                          {seller.reviewCount === 1 ? 'avaliação' : 'avaliações'}
                        </p>
                      </TableCell>
                    </TableRow>
                  ))}
                </DataTable>
                <PaginationBar pagination={pagination} onPage={filters.setPage} />
              </div>
            )}

            <Card>
              <CardHeader>
                <CardTitle>Como cada métrica é calculada</CardTitle>
              </CardHeader>
              <CardContent>
                <dl className="grid gap-4 text-sm md:grid-cols-2">
                  {Object.entries(metadata.metricDefinitions).map(([key, definition]) => (
                    <div key={key}>
                      <dt className="font-medium">{METRIC_LABELS[key] ?? key}</dt>
                      <dd className="text-muted-foreground">{definition}</dd>
                    </div>
                  ))}
                </dl>
              </CardContent>
            </Card>
          </div>
        )}
      </QueryView>
    </>
  );
}
