import type { ReactNode } from 'react';

import { Card, CardContent } from '@/components/ui/card';

/** Faixa única de filtros, separada do conteúdo que ela controla. */
export function Toolbar({ children }: { children: ReactNode }) {
  return (
    <Card className="py-3">
      <CardContent className="flex flex-wrap items-end gap-3 px-3">{children}</CardContent>
    </Card>
  );
}
