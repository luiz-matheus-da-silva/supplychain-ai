import {
  Ban,
  CircleAlert,
  CircleCheck,
  CircleSlash,
  History,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';

import { DataTable } from '@/components/shared/data-table';
import { SelectFilter } from '@/components/shared/filters';
import { PaginationBar } from '@/components/shared/pagination-bar';
import { EmptyBlock, ErrorBlock, LoadingBlock, QueryView } from '@/components/shared/query-view';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { TableCell, TableRow } from '@/components/ui/table';
import { MISSING } from '@/lib/format';
import { cn } from '@/lib/utils';

import {
  parseStoredReport,
  useAnalyses,
  useAnalysis,
  type AnalysisDetail,
  type AnalysisSummary,
  type AnalysisWorkflow,
  type ExecutionStatus,
} from './api';
import { DemandResult } from './demand-result';
import { DeliveryResult, SellerResult } from './report-views';
import { TONE_BADGE, type Tone } from './tone';

const WORKFLOWS: Record<AnalysisWorkflow, string> = {
  delivery: 'Delivery Intelligence',
  seller: 'Seller Intelligence',
  demand: 'Demand Intelligence',
};

const STATUSES: Record<ExecutionStatus, { label: string; tone: Tone; icon: LucideIcon }> = {
  completed: { label: 'Concluída', tone: 'good', icon: CircleCheck },
  degraded: { label: 'Sem interpretação do modelo', tone: 'warn', icon: TriangleAlert },
  insufficient_data: { label: 'Amostra insuficiente', tone: 'neutral', icon: CircleSlash },
  failed: { label: 'Falhou', tone: 'bad', icon: Ban },
};

const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'medium' });

/** "42 s", "2 min 8 s": o modelo local leva dezenas de segundos. */
export function formatDuration(ms: number): string {
  const seconds = Math.round(ms / 1000);
  if (seconds < 60) return `${seconds} s`;

  return `${Math.floor(seconds / 60)} min ${seconds % 60} s`;
}

function StatusChip({ status }: { status: ExecutionStatus }) {
  const { label, tone, icon: Icon } = STATUSES[status];

  return (
    <Badge variant="outline" className={cn('h-6 gap-1.5 px-2.5', TONE_BADGE[tone])}>
      <Icon aria-hidden />
      {label}
    </Badge>
  );
}

/** Reabre o relatório guardado com o mesmo componente da execução. */
function StoredResult({ detail }: { detail: AnalysisDetail }) {
  if (detail.result === null || detail.result === undefined) {
    return (
      <p className="text-sm text-muted-foreground">
        Esta execução não gerou relatório{detail.errorMessage ? `: ${detail.errorMessage}` : '.'}
      </p>
    );
  }

  const invalid = (
    <p className="text-sm text-muted-foreground">
      O relatório guardado não está mais no formato atual e não pode ser exibido.
    </p>
  );

  if (detail.workflow === 'delivery') {
    const parsed = parseStoredReport.delivery(detail.result);
    return parsed.success ? <DeliveryResult report={parsed.data} /> : invalid;
  }
  if (detail.workflow === 'seller') {
    const parsed = parseStoredReport.seller(detail.result);
    return parsed.success ? <SellerResult report={parsed.data} /> : invalid;
  }

  const parsed = parseStoredReport.demand(detail.result);
  return parsed.success ? <DemandResult report={parsed.data} /> : invalid;
}

function AnalysisOpened({ id, onClose }: { id: string; onClose: () => void }) {
  const query = useAnalysis(id);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span>Análise aberta</span>
          <Button variant="outline" size="sm" onClick={onClose}>
            Fechar
          </Button>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {query.isPending && <LoadingBlock rows={3} />}
        {query.isError && <ErrorBlock error={query.error} onRetry={() => void query.refetch()} />}
        {query.data && (
          <div className="space-y-4">
            <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <dt className="text-xs text-muted-foreground">Workflow</dt>
                <dd>{WORKFLOWS[query.data.workflow]}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Executada em</dt>
                <dd>{dateTime.format(new Date(query.data.startedAt))}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Duração</dt>
                <dd>{formatDuration(query.data.durationMs)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Modelo</dt>
                <dd>{query.data.model ?? MISSING}</dd>
              </div>
            </dl>
            <StoredResult detail={query.data} />
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function HistoryTab() {
  const [page, setPage] = useState(1);
  const [workflow, setWorkflow] = useState<AnalysisWorkflow | undefined>();
  const [status, setStatus] = useState<ExecutionStatus | undefined>();
  const [openId, setOpenId] = useState<string | undefined>();

  const query = useAnalyses({ page, workflow, status });
  const clear = () => {
    setWorkflow(undefined);
    setStatus(undefined);
    setPage(1);
  };

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <History aria-hidden className="size-4 text-info" />
            Histórico de análises
          </CardTitle>
          <CardDescription>
            Execuções anteriores dos três workflows, da mais recente para a mais antiga. Abrir uma
            análise mostra exatamente o que foi devolvido na época.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-end gap-3">
          <SelectFilter
            label="Workflow"
            allLabel="Todos os workflows"
            value={workflow}
            options={Object.entries(WORKFLOWS).map(([value, label]) => ({ value, label }))}
            onChange={(next) => {
              setWorkflow(next as AnalysisWorkflow | undefined);
              setPage(1);
            }}
          />
          <SelectFilter
            label="Status"
            allLabel="Todos os status"
            value={status}
            options={Object.entries(STATUSES).map(([value, { label }]) => ({ value, label }))}
            onChange={(next) => {
              setStatus(next as ExecutionStatus | undefined);
              setPage(1);
            }}
          />
        </CardContent>
      </Card>

      {openId && <AnalysisOpened id={openId} onClose={() => setOpenId(undefined)} />}

      <QueryView query={query} onClear={clear}>
        {({ data, pagination }) =>
          data.length === 0 ? (
            <EmptyBlock
              title="Nenhuma análise encontrada"
              description="As análises executadas aparecem aqui. Execute uma em qualquer aba."
              onClear={workflow || status ? clear : undefined}
            />
          ) : (
            <div>
              <DataTable columns={['Executada em', 'Workflow', 'Status', '#Duração', 'Resumo', '']}>
                {data.map((item: AnalysisSummary) => (
                  <TableRow key={item.id}>
                    <TableCell className="whitespace-nowrap">
                      {dateTime.format(new Date(item.startedAt))}
                    </TableCell>
                    <TableCell>{WORKFLOWS[item.workflow]}</TableCell>
                    <TableCell>
                      <StatusChip status={item.status} />
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      {formatDuration(item.durationMs)}
                    </TableCell>
                    <TableCell className="max-w-md whitespace-normal">
                      {item.errorMessage ? (
                        <p className="flex items-start gap-1.5 text-muted-foreground">
                          <CircleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" />
                          {item.errorMessage}
                        </p>
                      ) : (
                        <p className="line-clamp-2 text-muted-foreground">
                          {item.summary ?? MISSING}
                        </p>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={item.status === 'failed'}
                        onClick={() => setOpenId(item.id)}
                        aria-label={`Abrir análise de ${WORKFLOWS[item.workflow]} de ${dateTime.format(new Date(item.startedAt))}`}
                      >
                        Abrir
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </DataTable>
              <PaginationBar pagination={pagination} onPage={setPage} />
            </div>
          )
        }
      </QueryView>
    </>
  );
}
