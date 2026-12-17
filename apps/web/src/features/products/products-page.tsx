import { DataTable } from '@/components/shared/data-table';
import { TextFilters } from '@/components/shared/filters';
import { PageHeader } from '@/components/shared/page-header';
import { PaginationBar } from '@/components/shared/pagination-bar';
import { EmptyBlock, QueryView } from '@/components/shared/query-view';
import { TableCell, TableRow } from '@/components/ui/table';
import { useUrlFilters } from '@/hooks/use-url-filters';
import { formatNumber } from '@/lib/format';

import { useProducts } from './api';

const COLUMNS = [
  'Produto',
  'Categoria original',
  'Categoria traduzida',
  '#Nome (caract.)',
  '#Descrição (caract.)',
  '#Fotos',
  '#Peso (g)',
  '#Comp. (cm)',
  '#Alt. (cm)',
  '#Larg. (cm)',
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
                    <TableCell>{product.categoryName ?? <NotInformed />}</TableCell>
                    <TableCell>{product.categoryNameEnglish ?? <NotInformed />}</TableCell>
                    {[
                      product.nameLength,
                      product.descriptionLength,
                      product.photosQuantity,
                      product.weightG,
                      product.lengthCm,
                      product.heightCm,
                      product.widthCm,
                    ].map((value, index) => (
                      <TableCell key={index} className="text-right">
                        {value === null ? <NotInformed /> : formatNumber(value)}
                      </TableCell>
                    ))}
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
