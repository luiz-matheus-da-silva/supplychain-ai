import { Link } from 'react-router-dom';

import { EmptyBlock } from '@/components/shared/query-view';
import { Button } from '@/components/ui/button';

export function NotFoundPage() {
  return (
    <>
      <EmptyBlock title="Página não encontrada" description="O endereço acessado não existe." />
      <Button asChild variant="link">
        <Link to="/">Ir para o Dashboard</Link>
      </Button>
    </>
  );
}
