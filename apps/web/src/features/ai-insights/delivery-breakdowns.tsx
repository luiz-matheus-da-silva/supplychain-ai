import { ChevronRight, MapPin, Route } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Bar, BarChart, LabelList, ReferenceLine, XAxis, YAxis } from 'recharts';

import { ChartContainer, ChartTooltip } from '@/components/ui/chart';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatInteger, formatPercent, formatPoints, MISSING } from '@/lib/format';

import type { DeliveryBreakdown, DeliveryBreakdowns, DeliveryGroup } from './api';
import { IconTile, Panel } from './report-parts';

const ROW_HEIGHT = 40;

function GroupTooltip({ group }: { group: DeliveryGroup }) {
  return (
    <div className="grid gap-1 rounded-lg border bg-popover px-3 py-2 text-xs shadow-xl tabular-nums">
      <p className="font-medium text-foreground">{group.key}</p>
      <p className="text-muted-foreground">
        {formatInteger(group.lateDeliveredOrders)} atrasos em{' '}
        {formatInteger(group.totalDeliveredOrders)} entregas
      </p>
      <p className="text-muted-foreground">
        {formatPoints(group.differenceVsNationalPp)} vs. média nacional
      </p>
      {group.shareOfLateOrders !== null && (
        <p className="text-muted-foreground">
          {formatPercent(group.shareOfLateOrders)} dos atrasos nacionais
        </p>
      )}
    </div>
  );
}

/**
 * Taxa de atraso por grupo, do pior para o melhor. Uma só medida e uma só cor (atraso); a linha
 * tracejada é a média nacional, para o olho comparar sem somar nada de cabeça.
 */
function BreakdownChart({
  groups,
  nationalRate,
}: {
  groups: DeliveryGroup[];
  nationalRate: number;
}) {
  const widest = Math.max(nationalRate, ...groups.map((group) => group.lateDeliveryRate));

  return (
    <ChartContainer
      config={{ lateDeliveryRate: { label: 'Taxa de atraso', color: 'var(--destructive)' } }}
      className="w-full"
      style={{ height: groups.length * ROW_HEIGHT + 28 }}
    >
      <BarChart
        accessibilityLayer
        layout="vertical"
        data={groups}
        margin={{ top: 22, right: 48, bottom: 0, left: 0 }}
        barCategoryGap={10}
      >
        {/* Sobra espaço à direita para o rótulo do valor não colidir com a borda. */}
        <XAxis type="number" hide domain={[0, widest * 1.15]} />
        <YAxis
          type="category"
          dataKey="key"
          width={64}
          tickLine={false}
          axisLine={false}
          tick={{ fill: 'var(--foreground)' }}
          className="font-mono text-xs"
        />
        <ReferenceLine
          x={nationalRate}
          stroke="var(--muted-foreground)"
          strokeDasharray="4 3"
          label={{
            value: `Média nacional ${formatPercent(nationalRate)}`,
            position: 'top',
            fill: 'var(--muted-foreground)',
            fontSize: 11,
          }}
        />
        <ChartTooltip
          cursor={{ fill: 'var(--muted)', opacity: 0.5 }}
          content={({ active, payload }) =>
            active && payload?.[0] ? (
              <GroupTooltip group={payload[0].payload as DeliveryGroup} />
            ) : null
          }
        />
        <Bar
          dataKey="lateDeliveryRate"
          fill="var(--color-lateDeliveryRate)"
          fillOpacity={0.75}
          radius={[0, 4, 4, 0]}
          isAnimationActive={false}
        >
          <LabelList
            dataKey="lateDeliveryRate"
            position="right"
            formatter={(value: unknown) => formatPercent(Number(value))}
            className="fill-foreground text-xs font-medium tabular-nums"
          />
        </Bar>
      </BarChart>
    </ChartContainer>
  );
}

function BreakdownTable({ groups }: { groups: DeliveryGroup[] }) {
  return (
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
  );
}

function BreakdownBlock({
  title,
  icon,
  breakdown,
  nationalRate,
}: {
  title: string;
  icon: LucideIcon;
  breakdown: DeliveryBreakdown;
  nationalRate: number;
}) {
  const { groups, eligibleGroups, omittedGroups } = breakdown;

  return (
    <section className="min-w-0 space-y-3 rounded-xl border bg-card p-4">
      <h3 className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
        <IconTile icon={icon} className="size-6" />
        {title}
      </h3>
      {groups.length === 0 ? (
        <p className="text-muted-foreground">
          Nenhum grupo tem entregas suficientes para comparar
          {omittedGroups > 0 &&
            ` (${formatInteger(omittedGroups)} ficaram abaixo da amostra mínima)`}
          .
        </p>
      ) : (
        <>
          <BreakdownChart groups={groups} nationalRate={nationalRate} />
          <p className="text-xs text-muted-foreground">
            {formatInteger(groups.length)} de {formatInteger(eligibleGroups)} grupos com amostra
            mínima, do pior para o melhor
            {omittedGroups > 0 && `; ${formatInteger(omittedGroups)} abaixo da amostra mínima`}.
          </p>
          <details className="group text-xs">
            <summary className="flex w-fit cursor-pointer items-center gap-1 text-muted-foreground outline-none select-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
              <ChevronRight
                aria-hidden
                className="size-3.5 transition-transform group-open:rotate-90"
              />
              Ver como tabela
            </summary>
            <div className="pt-2">
              <BreakdownTable groups={groups} />
            </div>
          </details>
        </>
      )}
    </section>
  );
}

/**
 * Onde os atrasos se concentram. Tudo aqui é calculado pela aplicação, então a seção aparece
 * mesmo quando a interpretação por IA falha. Mostra concentração, não causa.
 */
export function DeliveryBreakdownsSection({
  breakdowns,
  nationalRate,
}: {
  breakdowns: DeliveryBreakdowns;
  nationalRate: number;
}) {
  return (
    <Panel
      title="Onde os atrasos se concentram"
      icon={MapPin}
      description="Taxa de atraso dos piores grupos, contra a média nacional."
    >
      <div className="grid gap-3 lg:grid-cols-2">
        <BreakdownBlock
          title="Por UF do cliente"
          icon={MapPin}
          breakdown={breakdowns.customerState}
          nationalRate={nationalRate}
        />
        <BreakdownBlock
          title="Por rota (UF do vendedor → UF do cliente)"
          icon={Route}
          breakdown={breakdowns.route}
          nationalRate={nationalRate}
        />
      </div>
      <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">
        {breakdowns.limitations.map((limitation) => (
          <li key={limitation}>{limitation}</li>
        ))}
      </ul>
    </Panel>
  );
}
