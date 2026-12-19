import { ChartNoAxesCombined, Play } from 'lucide-react';
import { useState } from 'react';

import { SelectFilter } from '@/components/shared/filters';
import { PeriodFilter } from '@/components/shared/period-filter';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

import { AnalysisError, ReportSkeleton } from './analysis-report';
import { useCategoryOptions, useDemandAnalysis } from './api';
import { DemandResult } from './demand-result';
import {
  isComplete,
  periodProblems,
  precedingRange,
  sameRangeLastYear,
  type DayRange,
} from './demand-periods';

function RunningNotice() {
  return (
    <p role="status" className="text-sm text-muted-foreground">
      Analisando com o modelo local. Isso pode levar dezenas de segundos.
    </p>
  );
}

/**
 * Aba Demand Intelligence. Os dois períodos são sempre explícitos: os atalhos só preenchem os
 * campos, e o que viaja para a API são as quatro datas. O filtro de período global da página
 * não vale aqui.
 */
export function DemandTab() {
  const [current, setCurrent] = useState<DayRange>({});
  const [comparison, setComparison] = useState<DayRange>({});
  const [category, setCategory] = useState<string | undefined>();

  const categories = useCategoryOptions();
  const analysis = useDemandAnalysis();
  const report = analysis.data;

  const problems = periodProblems(current, comparison);
  const ready = problems.length === 0 && isComplete(current) && isComplete(comparison);
  const showProblems = (isComplete(current) || isComplete(comparison)) && problems.length > 0;

  const run = () => {
    if (!isComplete(current) || !isComplete(comparison)) return;
    analysis.mutate({ current, comparison, category });
  };

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ChartNoAxesCombined aria-hidden className="size-4 text-info" />
            Demand Intelligence
          </CardTitle>
          <CardDescription>
            Compara a demanda histórica de dois períodos: o que mudou e onde. É uma descrição do
            passado, não uma previsão. O filtro de período da página não vale nesta aba.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <form
            className="space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              if (ready) run();
            }}
          >
            <div className="flex flex-wrap items-end gap-3">
              <PeriodFilter
                label="Período atual"
                emptyLabel="escolha as datas"
                from={current.from}
                to={current.to}
                onChange={setCurrent}
              />
              <PeriodFilter
                label="Período de comparação"
                emptyLabel="escolha as datas"
                from={comparison.from}
                to={comparison.to}
                onChange={setComparison}
              />
              <SelectFilter
                label="Categoria (opcional)"
                allLabel="Todas as categorias"
                value={category}
                options={(categories.data?.data ?? []).map(({ categoryName }) => ({
                  value: categoryName,
                  label: categoryName,
                }))}
                onChange={setCategory}
                disabled={categories.isPending}
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={!isComplete(current)}
                onClick={() => isComplete(current) && setComparison(sameRangeLastYear(current))}
              >
                Mesmo período do ano anterior
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={!isComplete(current)}
                onClick={() => isComplete(current) && setComparison(precedingRange(current))}
              >
                Período imediatamente anterior
              </Button>
            </div>
            {showProblems && (
              <Alert variant="warning">
                <AlertTitle>Revise os períodos</AlertTitle>
                <AlertDescription>
                  <ul className="list-disc pl-5">
                    {problems.map((problem) => (
                      <li key={problem}>{problem}</li>
                    ))}
                  </ul>
                </AlertDescription>
              </Alert>
            )}
            <Button type="submit" disabled={!ready || analysis.isPending}>
              <Play />
              Executar análise
            </Button>
          </form>
          {analysis.isPending && <RunningNotice />}
        </CardContent>
      </Card>
      {analysis.isPending && <ReportSkeleton />}
      {analysis.isError && <AnalysisError error={analysis.error} onRetry={run} />}
      {report && !analysis.isPending && <DemandResult report={report} />}
    </>
  );
}
