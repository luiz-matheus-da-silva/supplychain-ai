import type { UseQueryResult } from '@tanstack/react-query';
import { CircleAlert, Inbox } from 'lucide-react';
import type { ReactNode } from 'react';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';

export function LoadingBlock({ rows = 5 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Carregando dados" className="space-y-2">
      {Array.from({ length: rows }, (_, index) => (
        <Skeleton key={index} className="h-10 w-full" />
      ))}
    </div>
  );
}

export function ErrorBlock({
  title = 'Não foi possível carregar os dados',
  error,
  onRetry,
  onClear,
}: {
  title?: string;
  error: Error;
  onRetry: () => void;
  onClear?: (() => void) | undefined;
}) {
  return (
    <Alert variant="destructive">
      <CircleAlert />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>
        <p>{error.message}</p>
        <div className="mt-2 flex gap-2">
          <Button variant="outline" size="sm" onClick={onRetry}>
            Tentar novamente
          </Button>
          {onClear && (
            <Button variant="ghost" size="sm" onClick={onClear}>
              Limpar filtros
            </Button>
          )}
        </div>
      </AlertDescription>
    </Alert>
  );
}

export function EmptyBlock({
  title,
  description,
  onClear,
}: {
  title: string;
  description: string;
  onClear?: (() => void) | undefined;
}) {
  return (
    <Empty className="border bg-card">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Inbox />
        </EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
      {onClear && (
        <EmptyContent>
          <Button variant="outline" onClick={onClear}>
            Limpar filtros
          </Button>
        </EmptyContent>
      )}
    </Empty>
  );
}

/** Carregando → erro → sucesso. O estado vazio é decidido por quem renderiza os dados. */
export function QueryView<T>({
  query,
  onClear,
  children,
}: {
  query: UseQueryResult<T>;
  onClear?: (() => void) | undefined;
  children: (data: T) => ReactNode;
}) {
  if (query.data !== undefined) {
    return (
      <div
        aria-busy={query.isFetching}
        className={query.isPlaceholderData ? 'opacity-60 transition-opacity' : undefined}
      >
        {children(query.data)}
      </div>
    );
  }
  if (query.isError) {
    return (
      <ErrorBlock error={query.error} onRetry={() => void query.refetch()} onClear={onClear} />
    );
  }
  return <LoadingBlock />;
}
