import {
  ArrowRightLeft,
  CalendarClock,
  CircleAlert,
  Info,
  Layers,
  Tag,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';
import {
  Bar,
  BarChart,
  Cell,
  LabelList,
  Line,
  LineChart,
  ReferenceLine,
  XAxis,
  YAxis,
} from 'recharts';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ChartContainer, ChartTooltip } from '@/components/ui/chart';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  MISSING,
  formatCurrency,
  formatDay,
  formatInteger,
  formatNumber,
  formatPoints,
} from '@/lib/format';
import { cn } from '@/lib/utils';

import type { DemandCategoryMove, DemandSeriesPoint, DemandVariations } from './api';
import { ChartBlock, TableDetails, TooltipBox } from './report-parts';
import { TONE_BADGE, type Tone } from './tone';

// ---------------------------------------------------------------------------------------------
// Selo de contexto: a comparação é justa?
// ---------------------------------------------------------------------------------------------

function ContextBadge({
  tone,
  icon: Icon,
  children,
}: {
  tone: Tone;
  icon: LucideIcon;
  children: string;
}) {
  return (
    <Badge variant="outline" className={cn('h-6 gap-1.5 px-2.5', TONE_BADGE[tone])}>
      <Icon aria-hidden />
      {children}
    </Badge>
  );
}

function ContextSeals({ variations }: { variations: DemandVariations }) {
  const { sameSeason, durationMismatch, thinCoverage } = variations.context;

  return (
    <div className="space-y-2">
      <ul className="flex flex-wrap gap-2" aria-label="Contexto da comparação">
        <li>
          {sameSeason ? (
            <ContextBadge tone="info" icon={CalendarClock}>
              Mesma época do ano
            </ContextBadge>
          ) : (
            <ContextBadge tone="warn" icon={CalendarClock}>
              Épocas diferentes
            </ContextBadge>
          )}
        </li>
        {durationMismatch && (
          <li>
            <ContextBadge tone="warn" icon={ArrowRightLeft}>
              Durações diferentes
            </ContextBadge>
          </li>
        )}
        {thinCoverage && (
          <li>
            <ContextBadge tone="warn" icon={CircleAlert}>
              Cobertura incompleta
            </ContextBadge>
          </li>
        )}
      </ul>
      <p className="text-xs text-muted-foreground">
        Variação de demanda é um fato a descrever, não um alerta: o painel mostra o que mudou, sem
        prever o que vem a seguir.
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Série mensal dos dois períodos, alinhada pelo mês de início de cada um
// ---------------------------------------------------------------------------------------------

type Measure = 'items' | 'orders' | 'revenue';

const MEASURES: Record<Measure, { label: string; format: (value: number) => string }> = {
  items: { label: 'Itens', format: formatInteger },
  orders: { label: 'Pedidos', format: formatInteger },
  revenue: { label: 'Receita', format: formatCurrency },
};

interface AlignedPoint {
  step: string;
  current: number | null;
  comparison: number | null;
  currentMonth: string | null;
  comparisonMonth: string | null;
  currentPartial: boolean;
  comparisonPartial: boolean;
}

/** Junta os dois períodos pelo n-ésimo mês de cada um: lacuna (null), nunca zero. */
function alignSeries(
  current: DemandSeriesPoint[],
  comparison: DemandSeriesPoint[],
  measure: Measure,
): AlignedPoint[] {
  const length = Math.max(current.length, comparison.length);

  return Array.from({ length }, (_, index) => ({
    step: `Mês ${index + 1}`,
    current: current[index]?.[measure] ?? null,
    comparison: comparison[index]?.[measure] ?? null,
    currentMonth: current[index]?.month ?? null,
    comparisonMonth: comparison[index]?.month ?? null,
    currentPartial: current[index]?.partial ?? false,
    comparisonPartial: comparison[index]?.partial ?? false,
  }));
}

function SeriesTooltip({ point, measure }: { point: AlignedPoint; measure: Measure }) {
  const { format } = MEASURES[measure];
  const line = (label: string, value: number | null, month: string | null, partial: boolean) =>
    value === null || month === null
      ? `${label}: sem mês`
      : `${label} (${month}${partial ? ', mês parcial' : ''}): ${format(value)}`;

  return (
    <TooltipBox
      title={point.step}
      lines={[
        line('Atual', point.current, point.currentMonth, point.currentPartial),
        line('Comparação', point.comparison, point.comparisonMonth, point.comparisonPartial),
      ]}
    />
  );
}

function SeriesChart({ variations }: { variations: DemandVariations }) {
  const [measure, setMeasure] = useState<Measure>('items');
  const data = alignSeries(variations.series.current, variations.series.comparison, measure);
  const { format } = MEASURES[measure];
  const lastIndex = data.length - 1;

  const endLabel = (field: 'current' | 'comparison') =>
    function EndLabel(props: unknown) {
      const { x, y, value, index } = props as {
        x?: number;
        y?: number;
        value?: unknown;
        index?: number;
      };
      if (index !== lastIndex || value === null || value === undefined) return null;

      return (
        <text
          x={x}
          y={(y ?? 0) - 8}
          textAnchor="end"
          className={cn(
            'text-xs font-medium tabular-nums',
            field === 'current' ? 'fill-foreground' : 'fill-muted-foreground',
          )}
        >
          {format(Number(value))}
        </text>
      );
    };

  return (
    <ChartBlock
      title="Evolução mensal dos dois períodos"
      icon={TrendingUp}
      aside={
        <div role="group" aria-label="Medida do gráfico" className="flex gap-1">
          {(Object.keys(MEASURES) as Measure[]).map((key) => (
            <Button
              key={key}
              size="sm"
              variant={measure === key ? 'secondary' : 'ghost'}
              aria-pressed={measure === key}
              onClick={() => setMeasure(key)}
            >
              {MEASURES[key].label}
            </Button>
          ))}
        </div>
      }
    >
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="h-0.5 w-5 bg-chart-1" />
          Atual ({formatDay(variations.current.from)} a {formatDay(variations.current.to)})
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="w-5 border-t-2 border-dashed border-muted-foreground" />
          Comparação ({formatDay(variations.comparison.from)} a{' '}
          {formatDay(variations.comparison.to)})
        </span>
      </p>
      <ChartContainer
        config={{
          current: { label: 'Atual', color: 'var(--chart-1)' },
          comparison: { label: 'Comparação', color: 'var(--muted-foreground)' },
        }}
        className="h-52 w-full"
      >
        <LineChart
          accessibilityLayer
          data={data}
          margin={{ top: 22, right: 24, bottom: 0, left: 24 }}
        >
          <XAxis
            dataKey="step"
            tickLine={false}
            axisLine={false}
            tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }}
          />
          <YAxis hide domain={[0, 'dataMax']} />
          <ChartTooltip
            cursor={{ stroke: 'var(--muted-foreground)', strokeDasharray: '3 3' }}
            content={({ active, payload }) => {
              const point = payload?.[0]?.payload as AlignedPoint | undefined;
              return active && point ? <SeriesTooltip point={point} measure={measure} /> : null;
            }}
          />
          {/* Lacuna (null) nunca vira zero; mês parcial aparece com o ponto vazado. */}
          <Line
            dataKey="comparison"
            type="linear"
            stroke="var(--muted-foreground)"
            strokeWidth={2}
            strokeDasharray="5 4"
            connectNulls={false}
            isAnimationActive={false}
            dot={(props) => {
              const { cx, cy, payload, index } = props as {
                cx: number;
                cy: number;
                payload: AlignedPoint;
                index: number;
              };
              return (
                <circle
                  key={index}
                  cx={cx}
                  cy={cy}
                  r={4}
                  fill={payload.comparisonPartial ? 'var(--card)' : 'var(--muted-foreground)'}
                  stroke="var(--muted-foreground)"
                  strokeWidth={2}
                />
              );
            }}
          >
            <LabelList dataKey="comparison" content={endLabel('comparison')} />
          </Line>
          <Line
            dataKey="current"
            type="linear"
            stroke="var(--color-chart-1)"
            strokeWidth={2}
            connectNulls={false}
            isAnimationActive={false}
            dot={(props) => {
              const { cx, cy, payload, index } = props as {
                cx: number;
                cy: number;
                payload: AlignedPoint;
                index: number;
              };
              return (
                <circle
                  key={index}
                  cx={cx}
                  cy={cy}
                  r={4}
                  fill={payload.currentPartial ? 'var(--card)' : 'var(--color-chart-1)'}
                  stroke="var(--color-chart-1)"
                  strokeWidth={2}
                />
              );
            }}
          >
            <LabelList dataKey="current" content={endLabel('current')} />
          </Line>
        </LineChart>
      </ChartContainer>
      <p className="text-xs text-muted-foreground">
        Os meses são alinhados pelo início de cada período, não pela data. Ponto vazado é mês
        parcial.
      </p>
      <TableDetails>
        <Table className="tabular-nums">
          <TableHeader>
            <TableRow>
              <TableHead>Posição</TableHead>
              <TableHead>Mês atual</TableHead>
              <TableHead className="text-right">Atual</TableHead>
              <TableHead>Mês de comparação</TableHead>
              <TableHead className="text-right">Comparação</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map((point) => (
              <TableRow key={point.step}>
                <TableCell>{point.step}</TableCell>
                <TableCell>
                  {point.currentMonth ?? MISSING}
                  {point.currentPartial ? ' (parcial)' : ''}
                </TableCell>
                <TableCell className="text-right">
                  {point.current === null ? MISSING : format(point.current)}
                </TableCell>
                <TableCell>
                  {point.comparisonMonth ?? MISSING}
                  {point.comparisonPartial ? ' (parcial)' : ''}
                </TableCell>
                <TableCell className="text-right">
                  {point.comparison === null ? MISSING : format(point.comparison)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableDetails>
    </ChartBlock>
  );
}

// ---------------------------------------------------------------------------------------------
// Maiores ganhos e perdas por categoria (barras divergentes, em itens)
// ---------------------------------------------------------------------------------------------

const ROW_HEIGHT = 36;

const STATUS_SUFFIX: Record<DemandCategoryMove['status'], string> = {
  new: ' (nova)',
  gone: ' (deixou de vender)',
  regular: '',
};

const signedItems = (value: number) =>
  `${value > 0 ? '+' : value < 0 ? '−' : ''}${formatInteger(Math.abs(value))}`;

function movers(variations: DemandVariations): DemandCategoryMove[] {
  const categories = variations.categories;
  if (!categories) return [];

  // Ganhos (maior primeiro) e depois perdas (maior perda por último), sem repetir categoria.
  const seen = new Set<string>();
  return [...categories.topGainers, ...[...categories.topLosers].reverse()].filter((move) => {
    if (seen.has(move.category)) return false;
    seen.add(move.category);
    return true;
  });
}

function MoverTooltip({ move }: { move: DemandCategoryMove }) {
  return (
    <TooltipBox
      title={`${move.category}${STATUS_SUFFIX[move.status]}`}
      lines={[
        `${formatInteger(move.comparisonItems)} → ${formatInteger(move.currentItems)} itens`,
        move.changePercent === null
          ? 'Sem percentual (base pequena ou categoria nova)'
          : `${signedItems(move.change)} itens (${move.changePercent > 0 ? '+' : move.changePercent < 0 ? '−' : ''}${formatNumber(Math.abs(move.changePercent))}%)`,
        ...(move.shareOfTotalChange === null
          ? []
          : [`Explica ${formatNumber(move.shareOfTotalChange)}% da variação total`]),
      ]}
    />
  );
}

function MoversChart({ variations }: { variations: DemandVariations }) {
  const data = movers(variations).map((move) => ({
    ...move,
    label: `${move.category}${STATUS_SUFFIX[move.status]}`,
  }));

  if (data.length === 0) {
    return (
      <p className="text-muted-foreground">
        Nenhuma categoria teve base suficiente para o ranking.
      </p>
    );
  }

  const widest = Math.max(...data.map((move) => Math.abs(move.change)));

  return (
    <>
      <ChartContainer
        config={{ change: { label: 'Variação de itens', color: 'var(--chart-1)' } }}
        className="w-full"
        style={{ height: data.length * ROW_HEIGHT + 16 }}
      >
        <BarChart
          accessibilityLayer
          layout="vertical"
          data={data}
          stackOffset="sign"
          margin={{ top: 8, right: 56, bottom: 8, left: 0 }}
          barCategoryGap={8}
        >
          <XAxis type="number" hide domain={[-widest * 1.2, widest * 1.2]} />
          <YAxis
            type="category"
            dataKey="label"
            width={170}
            tickLine={false}
            axisLine={false}
            tick={{ fill: 'var(--foreground)' }}
            className="font-mono text-xs"
          />
          <ReferenceLine x={0} stroke="var(--muted-foreground)" />
          <ChartTooltip
            cursor={{ fill: 'var(--muted)', opacity: 0.5 }}
            content={({ active, payload }) =>
              active && payload?.[0] ? (
                <MoverTooltip move={payload[0].payload as DemandCategoryMove} />
              ) : null
            }
          />
          <Bar dataKey="change" radius={4} isAnimationActive={false}>
            {data.map((move) => (
              <Cell
                key={move.category}
                fill={move.change >= 0 ? 'var(--color-chart-1)' : 'var(--muted-foreground)'}
                fillOpacity={0.8}
              />
            ))}
            <LabelList
              dataKey="change"
              position="right"
              formatter={(value: unknown) => signedItems(Number(value))}
              className="fill-foreground text-xs font-medium tabular-nums"
            />
          </Bar>
        </BarChart>
      </ChartContainer>
      <p className="text-xs text-muted-foreground">
        Azul: ganhou itens. Cinza: perdeu itens. Em itens absolutos, não em percentual.
      </p>
      <TableDetails>
        <Table className="tabular-nums">
          <TableHeader>
            <TableRow>
              <TableHead>Categoria</TableHead>
              <TableHead className="text-right">Comparação</TableHead>
              <TableHead className="text-right">Atual</TableHead>
              <TableHead className="text-right">Variação</TableHead>
              <TableHead className="text-right">% da variação total</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map((move) => (
              <TableRow key={move.category}>
                <TableCell className="font-mono text-xs">{move.label}</TableCell>
                <TableCell className="text-right">{formatInteger(move.comparisonItems)}</TableCell>
                <TableCell className="text-right">{formatInteger(move.currentItems)}</TableCell>
                <TableCell className="text-right">{signedItems(move.change)}</TableCell>
                <TableCell className="text-right">
                  {move.shareOfTotalChange === null
                    ? MISSING
                    : `${formatNumber(move.shareOfTotalChange)}%`}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableDetails>
    </>
  );
}

// ---------------------------------------------------------------------------------------------
// Mudança de mix
// ---------------------------------------------------------------------------------------------

function MixTable({ variations }: { variations: DemandVariations }) {
  const shifts = variations.categories?.topShareShifts ?? [];

  if (shifts.length === 0) {
    return <p className="text-muted-foreground">O mix de categorias não teve mudança relevante.</p>;
  }

  return (
    <Table className="tabular-nums">
      <TableHeader>
        <TableRow>
          <TableHead>Categoria</TableHead>
          <TableHead className="text-right">Participação antes</TableHead>
          <TableHead className="text-right">Participação depois</TableHead>
          <TableHead className="text-right">Diferença</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {shifts.map((move) => (
          <TableRow key={move.category}>
            <TableCell className="font-mono text-xs">
              {move.category}
              {STATUS_SUFFIX[move.status]}
            </TableCell>
            <TableCell className="text-right">{formatNumber(move.comparisonShare)}%</TableCell>
            <TableCell className="text-right">{formatNumber(move.currentShare)}%</TableCell>
            <TableCell className="text-right font-medium">
              {formatPoints(move.shareChangePp)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

// ---------------------------------------------------------------------------------------------
// Seção completa (tudo calculado pela aplicação)
// ---------------------------------------------------------------------------------------------

export function DemandInsightsSection({ variations }: { variations: DemandVariations }) {
  const categories = variations.categories;

  return (
    <section className="space-y-4" aria-label="Variações calculadas pela aplicação">
      <ContextSeals variations={variations} />

      <SeriesChart variations={variations} />

      {categories ? (
        <>
          <ChartBlock title="Maiores ganhos e perdas por categoria" icon={Tag}>
            <MoversChart variations={variations} />
            {categories.top3ShareOfMovement !== null && (
              <p className="text-xs text-muted-foreground">
                As 3 maiores categorias concentram {formatNumber(categories.top3ShareOfMovement)}%
                do movimento.
              </p>
            )}
          </ChartBlock>
          <ChartBlock title="Mudança de mix" icon={Layers}>
            <MixTable variations={variations} />
          </ChartBlock>
        </>
      ) : (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Info aria-hidden className="size-4" />
          Análise de uma só categoria: o ranking entre categorias e o mix não se aplicam.
        </p>
      )}

      {variations.limitations.length > 0 && (
        <ChartBlock title="Ressalvas da comparação" icon={Info}>
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            {variations.limitations.map((limitation) => (
              <li key={limitation}>{limitation}</li>
            ))}
          </ul>
        </ChartBlock>
      )}
    </section>
  );
}
