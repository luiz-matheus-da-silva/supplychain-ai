import { Section } from './analysis-report';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatInteger, formatPercent, formatPoints, MISSING } from '@/lib/format';

import type { DeliveryBreakdown, DeliveryBreakdowns } from './api';

function BreakdownTable({ title, breakdown }: { title: string; breakdown: DeliveryBreakdown }) {
  const { groups, eligibleGroups, omittedGroups } = breakdown;

  return (
    <section className="space-y-2">
      <h3 className="text-xs font-semibold text-muted-foreground">{title}</h3>
      {groups.length === 0 ? (
        <p className="text-muted-foreground">
          Nenhum grupo tem entregas suficientes para comparar
          {omittedGroups > 0 &&
            ` (${formatInteger(omittedGroups)} ficaram abaixo da amostra mínima)`}
          .
        </p>
      ) : (
        <>
          <div className="overflow-x-auto">
            <Table className="tabular-nums">
              <TableHeader>
                <TableRow>
                  <TableHead>Grupo</TableHead>
                  <TableHead className="text-right">Entregas</TableHead>
                  <TableHead className="text-right">Atrasos</TableHead>
                  <TableHead className="text-right">Taxa de atraso</TableHead>
                  <TableHead className="text-right">Vs. média nacional</TableHead>
                  <TableHead className="text-right">Dos atrasos nacionais</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {groups.map((group) => (
                  <TableRow key={group.key}>
                    <TableCell className="font-medium">{group.key}</TableCell>
                    <TableCell className="text-right">
                      {formatInteger(group.totalDeliveredOrders)}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatInteger(group.lateDeliveredOrders)}
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {formatPercent(group.lateDeliveryRate)}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatPoints(group.differenceVsNationalPp)}
                    </TableCell>
                    <TableCell className="text-right">
                      {group.shareOfLateOrders === null
                        ? MISSING
                        : formatPercent(group.shareOfLateOrders)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <p className="text-xs text-muted-foreground">
            {formatInteger(groups.length)} de {formatInteger(eligibleGroups)} grupos com amostra
            mínima, do pior para o melhor
            {omittedGroups > 0 && `; ${formatInteger(omittedGroups)} abaixo da amostra mínima`}.
          </p>
        </>
      )}
    </section>
  );
}

/**
 * Onde os atrasos se concentram. Tudo aqui é calculado pela aplicação, então a seção aparece
 * mesmo quando a interpretação por IA falha. Mostra concentração, não causa.
 */
export function DeliveryBreakdownsSection({ breakdowns }: { breakdowns: DeliveryBreakdowns }) {
  return (
    <Section title="Onde os atrasos se concentram">
      <BreakdownTable title="Por UF do cliente" breakdown={breakdowns.customerState} />
      <BreakdownTable
        title="Por rota (UF do vendedor → UF do cliente)"
        breakdown={breakdowns.route}
      />
      <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">
        {breakdowns.limitations.map((limitation) => (
          <li key={limitation}>{limitation}</li>
        ))}
      </ul>
    </Section>
  );
}
