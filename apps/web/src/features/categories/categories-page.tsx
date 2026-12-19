import { Info, TriangleAlert } from 'lucide-react';

import { DataTable } from '@/components/shared/data-table';
import { SelectFilter, TextFilters } from '@/components/shared/filters';
import { PageHeader } from '@/components/shared/page-header';
import { PaginationBar } from '@/components/shared/pagination-bar';
import { PeriodFilter } from '@/components/shared/period-filter';
import { EmptyBlock, QueryView } from '@/components/shared/query-view';
import { Toolbar } from '@/components/shared/toolbar';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { TableCell, TableRow } from '@/components/ui/table';
import { useUrlFilters } from '@/hooks/use-url-filters';
import { MISSING, formatCurrency, formatInteger, formatPercent, formatPeriod } from '@/lib/format';

import { useCategories } from './api';

/** Mesma convenção da página de vendedores: abaixo disso a taxa oscila demais para comparar. */
const SMALL_SAMPLE = 30;

/** Nome ordena de A a Z; os indicadores, do maior para o menor. */
const SORT_OPTIONS = [
  { value: 'totalOrders', label: 'Mais pedidos' },
  { value: 'totalItemRevenue', label: 'Maior receita' },
  { value: 'lateDeliveryRate', label: 'Maior taxa de atraso' },
  { value: 'productCount', label: 'Mais produtos' },
];

const COLUMNS = [
  'Categoria · tradução',
  '#Produtos',
  '#Pedidos',
  '#Itens',
  '#Receita de itens',
  '#Elegíveis',
  '#Taxa de atraso',
];

const METRIC_LABELS: Record<string, string> = {
  productCount: 'Produtos',
  totalOrders: 'Pedidos',
  totalItems: 'Itens',
  totalItemRevenue: 'Receita de itens',
  eligibleDeliveredOrders: 'Pedidos elegíveis para atraso',
  lateDeliveredOrders: 'Pedidos entregues com atraso',
  lateDeliveryRate: 'Taxa de atraso',
};

export function CategoriesPage() {
  const filters = useUrlFilters();
  const from = filters.getDay('from');
  const to = filters.getDay('to');
  const sort = filters.get('sort');
  const sortBy = SORT_OPTIONS.some((option) => option.value === sort) ? sort : undefined;
  const query = useCategories({
    page: filters.page,
    search: filters.get('search'),
    from,
    to,
    sortBy,
    sortOrder: sortBy ? 'desc' : undefined,
  });
  const onClear = filters.hasFilters ? filters.clear : undefined;

  return (
    <>
      <PageHeader
        title="Categorias"
        description={`Indicadores de pedidos comprados em: ${formatPeriod(from, to)}. Categorias não somam o total de pedidos.`}
      />
      <Toolbar>
        <TextFilters
          fields={[
            {
              name: 'search',
              label: 'Categoria',
              placeholder: 'Ex.: perfumaria ou perfumery',
              maxLength: 150,
            },
          ]}
          values={filters.get}
          onSubmit={filters.set}
        />
        <SelectFilter
          label="Ordenar por"
          allLabel="Nome (A a Z)"
          value={sortBy}
          options={SORT_OPTIONS}
          onChange={(value) => filters.set({ sort: value })}
        />
        <PeriodFilter from={from} to={to} onChange={filters.set} />
      </Toolbar>

      <QueryView query={query} onClear={onClear}>
        {({ data, pagination, metadata }) => (
          <div className="space-y-4">
            <div className="space-y-2">
              <Alert variant="info">
                <Info />
                <AlertTitle>
                  Período analisado: {formatPeriod(metadata.period.from, metadata.period.to)} (data
                  da compra)
                </AlertTitle>
              </Alert>
              <Alert variant="warning">
                <TriangleAlert />
                <AlertTitle>Cuidados na leitura</AlertTitle>
                <AlertDescription>
                  <ul className="list-disc space-y-1 pl-4">
                    {metadata.limitations.map((limitation) => (
                      <li key={limitation}>{limitation}</li>
                    ))}
                    <li>
                      “Amostra pequena” marca taxas calculadas com menos de {SMALL_SAMPLE} entregas
                      elegíveis; não as use para comparar categorias.
                    </li>
                  </ul>
                </AlertDescription>
              </Alert>
            </div>

            {data.length === 0 ? (
              <EmptyBlock
                title="Nenhuma categoria encontrada"
                description="Não há categorias para os filtros selecionados."
                onClear={onClear}
              />
            ) : (
              <div>
                <DataTable columns={COLUMNS}>
                  {data.map((category) => (
                    <TableRow key={category.categoryName} className="h-11">
                      <TableCell>
                        <p className="font-medium">{category.categoryName}</p>
                        <p className="text-xs text-muted-foreground">
                          {category.categoryNameEnglish ?? 'Sem tradução'}
                        </p>
                      </TableCell>
                      <TableCell className="text-right">
                        {formatInteger(category.productCount)}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatInteger(category.totalOrders)}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatInteger(category.totalItems)}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatCurrency(category.totalItemRevenue)}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatInteger(category.eligibleDeliveredOrders)}
                      </TableCell>
                      <TableCell className="text-right">
                        {category.lateDeliveryRate === null ? (
                          <span className="text-muted-foreground">{MISSING} sem entregas</span>
                        ) : (
                          <div className="flex flex-col items-end gap-1">
                            <span className="font-medium">
                              {formatPercent(category.lateDeliveryRate)}
                            </span>
                            {category.eligibleDeliveredOrders < SMALL_SAMPLE && (
                              <Badge
                                variant="outline"
                                className="border-warning/45 bg-warning/10 text-warning"
                              >
                                Amostra pequena
                              </Badge>
                            )}
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </DataTable>
                <PaginationBar pagination={pagination} onPage={filters.setPage} />
              </div>
            )}

            <section className="space-y-3 pt-4">
              <h2 className="text-sm font-semibold">Como cada métrica é calculada</h2>
              <dl className="grid gap-x-8 gap-y-4 text-sm md:grid-cols-2 xl:grid-cols-3">
                {Object.entries(metadata.metricDefinitions).map(([key, definition]) => (
                  <div key={key} className="border-t border-dashed pt-2">
                    <dt className="text-xs">{METRIC_LABELS[key] ?? key}</dt>
                    <dd className="text-muted-foreground">{definition}</dd>
                  </div>
                ))}
              </dl>
            </section>
          </div>
        )}
      </QueryView>
    </>
  );
}
