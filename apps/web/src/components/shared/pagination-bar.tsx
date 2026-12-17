import { ChevronLeft, ChevronRight } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Pagination, PaginationContent, PaginationItem } from '@/components/ui/pagination';
import type { Pagination as PaginationData } from '@/lib/api/pagination';
import { formatInteger } from '@/lib/format';

export function PaginationBar({
  pagination,
  onPage,
}: {
  pagination: PaginationData;
  onPage: (page: number) => void;
}) {
  const { page, totalItems } = pagination;
  const totalPages = Math.max(pagination.totalPages, 1);

  return (
    <div className="flex flex-col items-center justify-between gap-3 pt-3 sm:flex-row">
      <p className="text-sm text-muted-foreground tabular-nums">
        {formatInteger(totalItems)} registros · página {formatInteger(page)} de{' '}
        {formatInteger(totalPages)}
      </p>
      <Pagination className="mx-0 w-auto">
        <PaginationContent className="gap-2">
          <PaginationItem>
            <Button
              variant="outline"
              disabled={page <= 1}
              onClick={() => onPage(Math.min(page - 1, totalPages))}
            >
              <ChevronLeft />
              Anterior
            </Button>
          </PaginationItem>
          <PaginationItem>
            <Button
              variant="outline"
              disabled={page >= totalPages}
              onClick={() => onPage(page + 1)}
            >
              Próxima
              <ChevronRight />
            </Button>
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    </div>
  );
}
