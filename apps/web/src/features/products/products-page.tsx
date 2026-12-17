import { Fragment } from 'react';

import { DataTable } from '@/components/shared/data-table';
import { TextFilters } from '@/components/shared/filters';
import { PageHeader } from '@/components/shared/page-header';
import { PaginationBar } from '@/components/shared/pagination-bar';
import { EmptyBlock, QueryView } from '@/components/shared/query-view';
import { Toolbar } from '@/components/shared/toolbar';
import { TableCell, TableRow } from '@/components/ui/table';
import { useUrlFilters } from '@/hooks/use-url-filters';
import { formatNumber } from '@/lib/format';

import { useProducts } from './api';

const COLUMNS = [
  'Produto',
  'Categoria · tradução',
  '#Nome (caract.)',
  '#Descrição (caract.)',
  '#Fotos',
  '#Peso (g)',
  '#C × A × L (cm)',
];

const NotInformed = () => <span className="text-muted-foreground">Não informado</span>;

export function ProductsPage() {
  const filters = useUrlFilters();
  const query = useProducts({
    page: filters.page,
    search: filters.get('search'),
    category: filters.get('category'),
  });
  const onClear = filters.hasFilters ? filters.clear : undefined;

  return (
    <>
      <PageHeader
        title="Produtos"
        description="O dataset é anonimizado: não há nomes comerciais nem imagens, apenas atributos."
      />
      <Toolbar>
        <TextFilters
          fields={[
            { name: 'search', label: 'ID do produto', placeholder: 'Parte do identificador' },
            {
              name: 'category',
              label: 'Categoria',
              placeholder: 'Ex.: perfumaria ou perfumery',
              maxLength: 150,
            },
          ]}
          values={filters.get}
          onSubmit={filters.set}
        />
      </Toolbar>

      <QueryView query={query} onClear={onClear}>
        {({ data, pagination }) =>
          data.length === 0 ? (
            <EmptyBlock
              title="Nenhum produto encontrado"
              description="Não há produtos para os filtros selecionados."
              onClear={onClear}
            />
          ) : (
            <>
              <DataTable columns={COLUMNS}>
                {data.map((product) => (
                  <TableRow key={product.productId} className="h-11">
                    <TableCell className="font-mono text-xs" title={product.productId}>
                      {product.productId.slice(0, 8)}…
                    </TableCell>
                    <TableCell>
                      <p className="font-medium">{product.categoryName ?? <NotInformed />}</p>
                      <p className="text-xs text-muted-foreground">
                        {product.categoryNameEnglish ?? <NotInformed />}
                      </p>
                    </TableCell>
                    {[
                      product.nameLength,
                      product.descriptionLength,
                      product.photosQuantity,
                      product.weightG,
                    ].map((value, index) => (
                      <TableCell key={index} className="text-right">
                        {value === null ? <NotInformed /> : formatNumber(value)}
                      </TableCell>
                    ))}
                    <TableCell className="text-right">
                      {[product.lengthCm, product.heightCm, product.widthCm].map((value, index) => (
                        <Fragment key={index}>
                          {index > 0 && <span className="text-muted-foreground"> × </span>}
                          {value === null ? <NotInformed /> : formatNumber(value)}
                        </Fragment>
                      ))}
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
