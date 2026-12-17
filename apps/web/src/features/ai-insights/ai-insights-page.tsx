import { Lock, Play } from 'lucide-react';

import { SelectFilter } from '@/components/shared/filters';
import { PageHeader } from '@/components/shared/page-header';
import { PeriodFilter } from '@/components/shared/period-filter';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

const WORKFLOWS = [
  {
    id: 'delivery',
    name: 'Delivery Intelligence',
    description: 'Análise de padrões de prazo e atraso nas entregas.',
    filter: 'Estado',
  },
  {
    id: 'seller',
    name: 'Seller Intelligence',
    description: 'Análise do desempenho operacional de um vendedor.',
    filter: 'ID do vendedor',
  },
  {
    id: 'demand',
    name: 'Demand Intelligence',
    description: 'Análise da demanda histórica por categoria.',
    filter: 'Categoria',
  },
];

const RESULT_AREAS = [
  ['Resultados', 'Nenhuma análise executada.'],
  ['Evidências numéricas', 'Os números que sustentarem cada resultado aparecerão aqui.'],
  ['Limitações', 'As ressalvas de cada análise aparecerão junto do resultado.'],
  ['Histórico de análises', 'Nenhuma análise registrada.'],
];

export function AiInsightsPage() {
  return (
    <>
      <PageHeader
        title="AI Insights"
        description="Área preparada para as análises assistidas por IA."
      />
      <Alert variant="warning">
        <Lock />
        <AlertTitle>Workflows ainda não disponíveis</AlertTitle>
        <AlertDescription>
          Os endpoints de IA serão criados nas próximas etapas. Nenhuma análise é executada ou
          simulada nesta tela.
        </AlertDescription>
      </Alert>

      <Tabs defaultValue="delivery">
        <TabsList className="h-auto! flex-wrap">
          {WORKFLOWS.map((workflow) => (
            <TabsTrigger key={workflow.id} value={workflow.id}>
              {workflow.name}
            </TabsTrigger>
          ))}
        </TabsList>
        {WORKFLOWS.map((workflow) => (
          <TabsContent key={workflow.id} value={workflow.id} className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex flex-wrap items-center gap-2">
                  {workflow.name}
                  <Badge variant="outline">Planejado</Badge>
                </CardTitle>
                <CardDescription>{workflow.description}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap items-end gap-3">
                  <PeriodFilter disabled onChange={() => {}} />
                  {workflow.id === 'delivery' ? (
                    <SelectFilter
                      label={workflow.filter}
                      allLabel="Todos os estados"
                      value={undefined}
                      options={[]}
                      onChange={() => {}}
                      disabled
                    />
                  ) : (
                    <Field className="w-full gap-1 sm:w-56">
                      <FieldLabel htmlFor={`${workflow.id}-filter`}>{workflow.filter}</FieldLabel>
                      <Input id={`${workflow.id}-filter`} disabled />
                    </Field>
                  )}
                  <Button disabled>
                    <Play />
                    Executar análise
                  </Button>
                </div>
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">
                    Progresso: aguardando disponibilidade
                  </p>
                  <Progress value={0} aria-label="Progresso da análise" />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="divide-y divide-dashed">
                {RESULT_AREAS.map(([title, text]) => (
                  <section key={title} className="grid gap-1 py-4 md:grid-cols-[1fr_3fr]">
                    <h2 className="text-sm font-semibold">{title}</h2>
                    <p className="text-sm text-muted-foreground">{text}</p>
                  </section>
                ))}
              </CardContent>
            </Card>
          </TabsContent>
        ))}
      </Tabs>
    </>
  );
}
