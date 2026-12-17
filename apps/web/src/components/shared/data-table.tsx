import type { ReactNode } from 'react';

import { Card } from '@/components/ui/card';
import { Table, TableBody, TableHead, TableHeader, TableRow } from '@/components/ui/table';

/** Cabeçalho "Nome" alinha à esquerda; "#Nome" é coluna numérica, alinhada à direita. */
export function DataTable({ columns, children }: { columns: string[]; children: ReactNode }) {
  return (
    <Card className="py-0">
      <Table>
        <TableHeader>
          <TableRow>
            {columns.map((column) => (
              <TableHead
                key={column}
                className={column.startsWith('#') ? 'text-right' : undefined}
              >
                {column.replace(/^#/, '')}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody className="tabular-nums">{children}</TableBody>
      </Table>
    </Card>
  );
}
