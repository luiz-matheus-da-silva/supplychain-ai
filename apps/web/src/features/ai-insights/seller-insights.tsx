import {
  Clock,
  Minus,
  Star,
  ThumbsDown,
  ThumbsUp,
  TimerOff,
  TrendingDown,
  TrendingUp,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { Bar, BarChart, Cell, LabelList, Line, LineChart, XAxis, YAxis } from 'recharts';

import { ChartContainer, ChartTooltip } from '@/components/ui/chart';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatInteger, formatNumber, formatPercent, formatPoints } from '@/lib/format';
import { cn } from '@/lib/utils';

import type { PeerComparison, SellerInsights, SellerReport, TrendDirection } from './api';
import { ChartBlock, IconTile, Panel, TableDetails, TooltipBox } from './report-parts';
import { TONE_BADGE, type Tone } from './tone';

type Quarter = SellerInsights['trend']['quarters'][number];

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

// ---------------------------------------------------------------------------------------------
// 1. Comparação com os outros vendedores (gráfico de bala)
// ---------------------------------------------------------------------------------------------

interface BulletProps {
  label: string;
  icon: LucideIcon;
  hint: string;
  value: number;
  comparison: PeerComparison;
  /** Eixo do gráfico, no mesmo unidade do valor. */
  domain: [number, number];
  format: (value: number) => string;
  /** Diferença para a mediana, já formatada com a unidade ("+10 p.p." ou "+0,3"). */
  formatDifference: (value: number) => string;
  lowerIsBetter: boolean;
}

/**
 * Posição do vendedor entre os outros. A faixa clara é onde ficam os 50% do meio dos vendedores
 * (P25 a P75), o traço é a mediana e o ponto é o vendedor. O ponto é verde quando ele está
 * melhor que a mediana e vermelho quando pior; a frase ao lado diz o mesmo com palavras.
 */
function BulletRow({
  label,
  icon,
  hint,
  value,
  comparison,
  domain,
  format,
  formatDifference,
  lowerIsBetter,
}: BulletProps) {
  const [min, max] = domain;
  const position = (point: number) => `${clamp(((point - min) / (max - min)) * 100, 0, 100)}%`;
  const better = lowerIsBetter ? value < comparison.peerMedian : value > comparison.peerMedian;
  const equal = value === comparison.peerMedian;
  const tone: Tone = equal ? 'neutral' : better ? 'good' : 'bad';
  const side = equal ? 'igual à' : better ? 'melhor que a' : 'pior que a';

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="flex items-center gap-2 text-sm font-medium text-foreground">
          <IconTile icon={icon} tone="info" className="size-6" />
          {label}
          <span className="text-xs font-normal text-muted-foreground">{hint}</span>
        </p>
        <p className="text-2xl font-semibold tabular-nums text-foreground">{format(value)}</p>
      </div>

      <div aria-hidden className="relative h-7">
        <span className="absolute inset-x-0 top-1/2 h-2 -translate-y-1/2 rounded-full bg-muted" />
        <span
          className="absolute top-1/2 h-2 -translate-y-1/2 rounded-full bg-info/30"
          style={{
            left: position(comparison.peerP25),
            width: `calc(${position(comparison.peerP75)} - ${position(comparison.peerP25)})`,
          }}
        />
        <span
          className="absolute top-1/2 h-5 w-0.5 -translate-x-1/2 -translate-y-1/2 bg-foreground/70"
          style={{ left: position(comparison.peerMedian) }}
        />
        <span
          className={cn(
            'absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-card',
            tone === 'good' && 'bg-success',
            tone === 'bad' && 'bg-destructive',
            tone === 'neutral' && 'bg-foreground',
          )}
          style={{ left: position(value) }}
        />
      </div>
      <div aria-hidden className="flex justify-between text-xs text-muted-foreground tabular-nums">
        <span>{format(min)}</span>
        <span>{format(max)}</span>
      </div>

      <p className="text-sm text-muted-foreground">
        {formatDifference(comparison.differenceVsMedian)} em relação à mediana de{' '}
        {format(comparison.peerMedian)} ({side} mediana). Metade dos vendedores fica entre{' '}
        {format(comparison.peerP25)} e {format(comparison.peerP75)}. Melhor que{' '}
        <span className="font-medium text-foreground">
          {formatPercent(comparison.betterThanPeersPercent)}
        </span>{' '}
        dos {formatInteger(comparison.peerCount)} outros vendedores.
      </p>
    </div>
  );
}

function PeerComparisonPanel({
  insights,
  metrics,
}: {
  insights: SellerInsights;
  metrics: SellerReport['metrics'];
}) {
  const { lateDeliveryRate: late, averageReviewScore: score } = insights.benchmark;

  return (
    <Panel
      title="Comparação com os outros vendedores"
      icon={Users}
      description="No mesmo período, só com vendedores de amostra suficiente. O ponto é o vendedor, o traço é a mediana e a faixa clara é onde ficam os 50% do meio."
    >
      {!late && !score ? (
        <p className="text-muted-foreground">
          Não há base para comparar este vendedor com os outros no período. Os motivos estão nas
          ressalvas abaixo.
        </p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {late && metrics.lateDeliveryRate !== null && (
            <div className="rounded-xl border bg-card p-4">
              <BulletRow
                label="Taxa de atraso"
                icon={TimerOff}
                hint="menor é melhor"
                value={metrics.lateDeliveryRate}
                comparison={late}
                domain={[
                  0,
                  Math.ceil(Math.max(late.peerP75 * 1.5, metrics.lateDeliveryRate * 1.2, 5)),
                ]}
                format={formatPercent}
                formatDifference={formatPoints}
                lowerIsBetter
              />
            </div>
          )}
          {score && metrics.averageReviewScore !== null && (
            <div className="rounded-xl border bg-card p-4">
              <BulletRow
                label="Nota média"
                icon={Star}
                hint="maior é melhor"
                value={metrics.averageReviewScore}
                comparison={score}
                domain={[1, 5]}
                format={formatNumber}
                formatDifference={(difference) =>
                  `${difference > 0 ? '+' : difference < 0 ? '−' : ''}${formatNumber(Math.abs(difference))} ponto${Math.abs(difference) === 1 ? '' : 's'}`
                }
                lowerIsBetter={false}
              />
            </div>
          )}
        </div>
      )}
    </Panel>
  );
}

// ---------------------------------------------------------------------------------------------
// 2. Notas dos clientes: distribuição e nota por prazo
// ---------------------------------------------------------------------------------------------

const SCORE_ROWS = ['5', '4', '3', '2', '1'] as const;
const SCORE_FILL: Record<(typeof SCORE_ROWS)[number], string> = {
  '5': 'var(--success)',
  '4': 'var(--success)',
  '3': 'var(--muted-foreground)',
  '2': 'var(--destructive)',
  '1': 'var(--destructive)',
};

function ShareChip({
  icon,
  tone,
  label,
  share,
}: {
  icon: LucideIcon;
  tone: Tone;
  label: string;
  share: number | null;
}) {
  const Icon = icon;
  return (
    <div
      className={cn(
        'flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs',
        TONE_BADGE[tone],
      )}
    >
      <Icon aria-hidden className="size-3.5" />
      <span>{label}</span>
      <span className="font-semibold tabular-nums">{formatPercent(share)}</span>
    </div>
  );
}

function ScoreDistributionBlock({
  distribution,
}: {
  distribution: SellerInsights['scoreDistribution'];
}) {
  const { totalReviews, counts } = distribution;
  const data = SCORE_ROWS.map((score) => ({
    score,
    label: `Nota ${score}`,
    count: counts[score],
    share: totalReviews === 0 ? 0 : (counts[score] / totalReviews) * 100,
  }));

  return (
    <ChartBlock title="Distribuição das notas" icon={Star}>
      {totalReviews === 0 ? (
        <p className="text-muted-foreground">Nenhuma avaliação neste período.</p>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            <ShareChip
              icon={ThumbsDown}
              tone="bad"
              label="Negativas (1 e 2)"
              share={distribution.negativeShare}
            />
            <ShareChip
              icon={Minus}
              tone="neutral"
              label="Neutras (3)"
              share={distribution.neutralShare}
            />
            <ShareChip
              icon={ThumbsUp}
              tone="good"
              label="Positivas (4 e 5)"
              share={distribution.positiveShare}
            />
          </div>
          <ChartContainer
            config={{ count: { label: 'Avaliações', color: 'var(--chart-1)' } }}
            className="h-44 w-full"
          >
            <BarChart
              accessibilityLayer
              layout="vertical"
              data={data}
              margin={{ top: 4, right: 72, bottom: 0, left: 0 }}
              barCategoryGap={6}
            >
              <XAxis type="number" hide domain={[0, 'dataMax']} />
              <YAxis
                type="category"
                dataKey="label"
                width={58}
                tickLine={false}
                axisLine={false}
                tick={{ fill: 'var(--foreground)' }}
                className="text-xs"
              />
              <ChartTooltip
                cursor={{ fill: 'var(--muted)', opacity: 0.5 }}
                content={({ active, payload }) => {
                  const row = payload?.[0]?.payload as (typeof data)[number] | undefined;
                  return active && row ? (
                    <TooltipBox
                      title={row.label}
                      lines={[
                        `${formatInteger(row.count)} avaliações (${formatPercent(Math.round(row.share * 100) / 100)})`,
                      ]}
                    />
                  ) : null;
                }}
              />
              <Bar
                dataKey="count"
                radius={[0, 4, 4, 0]}
                isAnimationActive={false}
                fillOpacity={0.8}
              >
                {data.map((row) => (
                  <Cell key={row.score} fill={SCORE_FILL[row.score]} />
                ))}
                <LabelList
                  dataKey="count"
                  position="right"
                  formatter={(value: unknown) => formatInteger(Number(value))}
                  className="fill-foreground text-xs font-medium tabular-nums"
                />
              </Bar>
            </BarChart>
          </ChartContainer>
          <TableDetails>
            <Table className="tabular-nums">
              <TableHeader>
                <TableRow>
                  <TableHead>Nota</TableHead>
                  <TableHead className="text-right">Avaliações</TableHead>
                  <TableHead className="text-right">Participação</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.map((row) => (
                  <TableRow key={row.score}>
                    <TableCell className="font-medium">{row.label}</TableCell>
                    <TableCell className="text-right">{formatInteger(row.count)}</TableCell>
                    <TableCell className="text-right">
                      {formatPercent(Math.round(row.share * 100) / 100)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableDetails>
        </>
      )}
    </ChartBlock>
  );
}

function PunctualityBlock({ data }: { data: SellerInsights['scoreByPunctuality'] }) {
  const bars = [
    { key: 'onTime', label: 'No prazo', ...data.onTime, fill: 'var(--success)' },
    { key: 'late', label: 'Com atraso', ...data.late, fill: 'var(--destructive)' },
  ];
  const chartRows = bars.map((bar) => ({ ...bar, score: bar.averageScore ?? 0 }));

  return (
    <ChartBlock title="Nota por prazo de entrega" icon={Clock}>
      {data.gap === null ? (
        <p className="text-muted-foreground">
          Sem base para comparar: é preciso ao menos 10 avaliações em pedidos no prazo e em pedidos
          atrasados ({formatInteger(data.onTime.reviewCount)} no prazo,{' '}
          {formatInteger(data.late.reviewCount)} com atraso).
        </p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            A nota média é{' '}
            <span className="font-medium text-foreground">
              {formatNumber(data.gap)} ponto{Math.abs(data.gap) === 1 ? '' : 's'}
            </span>{' '}
            {data.gap >= 0 ? 'menor' : 'maior'} nos pedidos entregues com atraso. É uma associação
            observada, não prova de causa.
          </p>
          <ChartContainer
            config={{ score: { label: 'Nota média', color: 'var(--chart-1)' } }}
            className="h-28 w-full"
          >
            <BarChart
              accessibilityLayer
              layout="vertical"
              data={chartRows}
              margin={{ top: 4, right: 40, bottom: 0, left: 0 }}
              barCategoryGap={10}
            >
              {/* Escala fixa de 1 a 5, a mesma da nota: barras de tamanhos comparáveis. */}
              <XAxis type="number" hide domain={[0, 5]} />
              <YAxis
                type="category"
                dataKey="label"
                width={74}
                tickLine={false}
                axisLine={false}
                tick={{ fill: 'var(--foreground)' }}
                className="text-xs"
              />
              <ChartTooltip
                cursor={{ fill: 'var(--muted)', opacity: 0.5 }}
                content={({ active, payload }) => {
                  const row = payload?.[0]?.payload as (typeof chartRows)[number] | undefined;
                  return active && row ? (
                    <TooltipBox
                      title={`Entregue ${row.label.toLowerCase()}`}
                      lines={[
                        `Nota média ${formatNumber(row.averageScore)} em ${formatInteger(row.reviewCount)} avaliações`,
                      ]}
                    />
                  ) : null;
                }}
              />
              <Bar
                dataKey="score"
                radius={[0, 4, 4, 0]}
                isAnimationActive={false}
                fillOpacity={0.8}
              >
                {chartRows.map((row) => (
                  <Cell key={row.key} fill={row.fill} />
                ))}
                <LabelList
                  dataKey="score"
                  position="right"
                  formatter={(value: unknown) => formatNumber(Number(value))}
                  className="fill-foreground text-xs font-medium tabular-nums"
                />
              </Bar>
            </BarChart>
          </ChartContainer>
        </>
      )}
      <TableDetails>
        <Table className="tabular-nums">
          <TableHeader>
            <TableRow>
              <TableHead>Entrega</TableHead>
              <TableHead className="text-right">Avaliações</TableHead>
              <TableHead className="text-right">Nota média</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {bars.map((bar) => (
              <TableRow key={bar.key}>
                <TableCell className="font-medium">{bar.label}</TableCell>
                <TableCell className="text-right">{formatInteger(bar.reviewCount)}</TableCell>
                <TableCell className="text-right">{formatNumber(bar.averageScore)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableDetails>
    </ChartBlock>
  );
}

// ---------------------------------------------------------------------------------------------
// 3. Evolução por trimestre
// ---------------------------------------------------------------------------------------------

const DIRECTION: Record<TrendDirection, { label: string; icon: LucideIcon; tone: Tone }> = {
  improving: { label: 'Melhorando', icon: TrendingUp, tone: 'good' },
  worsening: { label: 'Piorando', icon: TrendingDown, tone: 'bad' },
  stable: { label: 'Estável', icon: Minus, tone: 'neutral' },
  insufficient: { label: 'Sem base para tendência', icon: Minus, tone: 'neutral' },
};

function DirectionBadge({ direction }: { direction: TrendDirection }) {
  const { label, icon: Icon, tone } = DIRECTION[direction];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs',
        TONE_BADGE[tone],
      )}
    >
      <Icon aria-hidden className="size-3" />
      {label}
    </span>
  );
}

interface TrendLineProps {
  title: string;
  icon: LucideIcon;
  quarters: Quarter[];
  /** Qual medida do trimestre desenhar. */
  field: 'lateDeliveryRate' | 'averageReviewScore';
  domain: [number, number];
  format: (value: number) => string;
  direction: TrendDirection;
  change: string | null;
  /** Texto do tooltip para o ponto do trimestre. */
  tooltipLine: (quarter: Quarter) => string;
}

function TrendLine({
  title,
  icon,
  quarters,
  field,
  domain,
  format,
  direction,
  change,
  tooltipLine,
}: TrendLineProps) {
  const lastIndex = quarters.length - 1;
  const hasPoints = quarters.some((quarter) => quarter[field] !== null);

  return (
    <ChartBlock title={title} icon={icon} aside={<DirectionBadge direction={direction} />}>
      {change && <p className="text-xs text-muted-foreground">{change}</p>}
      {quarters.length < 2 || !hasPoints ? (
        <p className="text-muted-foreground">
          {quarters.length < 2
            ? 'Só há um trimestre com pedidos: não dá para ver a evolução.'
            : 'Nenhum trimestre tem amostra suficiente para este indicador.'}
        </p>
      ) : (
        <ChartContainer
          config={{ [field]: { label: title, color: 'var(--chart-1)' } }}
          className="h-40 w-full"
        >
          <LineChart
            accessibilityLayer
            data={quarters}
            margin={{ top: 18, right: 24, bottom: 0, left: 24 }}
          >
            <XAxis
              dataKey="quarter"
              tickLine={false}
              axisLine={false}
              tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }}
            />
            <YAxis hide domain={domain} />
            <ChartTooltip
              cursor={{ stroke: 'var(--muted-foreground)', strokeDasharray: '3 3' }}
              content={({ active, payload }) => {
                const quarter = payload?.[0]?.payload as Quarter | undefined;
                return active && quarter ? (
                  <TooltipBox title={quarter.quarter} lines={[tooltipLine(quarter)]} />
                ) : null;
              }}
            />
            {/* Linha reta (sem suavizar: não existem valores entre trimestres) e lacuna, nunca zero, sem amostra. */}
            <Line
              dataKey={field}
              type="linear"
              stroke="var(--color-chart-1)"
              strokeWidth={2}
              connectNulls={false}
              isAnimationActive={false}
              dot={{ r: 4, fill: 'var(--color-chart-1)', stroke: 'var(--card)', strokeWidth: 2 }}
            >
              {/* Rótulo só no primeiro e no último ponto, nunca um número em cada ponto. */}
              <LabelList
                dataKey={field}
                position="top"
                content={(props) => {
                  const { x, y, value, index } = props as {
                    x?: number;
                    y?: number;
                    value?: unknown;
                    index?: number;
                  };
                  if (
                    (index !== 0 && index !== lastIndex) ||
                    value === null ||
                    value === undefined
                  ) {
                    return null;
                  }
                  return (
                    <text
                      x={x}
                      y={(y ?? 0) - 8}
                      textAnchor="middle"
                      className="fill-foreground text-xs font-medium tabular-nums"
                    >
                      {format(Number(value))}
                    </text>
                  );
                }}
              />
            </Line>
          </LineChart>
        </ChartContainer>
      )}
    </ChartBlock>
  );
}

function TrendTable({ quarters }: { quarters: Quarter[] }) {
  return (
    <Table className="tabular-nums">
      <TableHeader>
        <TableRow>
          <TableHead>Trimestre</TableHead>
          <TableHead className="text-right">Pedidos elegíveis</TableHead>
          <TableHead className="text-right">Atrasos</TableHead>
          <TableHead className="text-right">Taxa de atraso</TableHead>
          <TableHead className="text-right">Avaliações</TableHead>
          <TableHead className="text-right">Nota média</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {quarters.map((quarter) => (
          <TableRow key={quarter.quarter}>
            <TableCell className="font-medium">{quarter.quarter}</TableCell>
            <TableCell className="text-right">
              {formatInteger(quarter.eligibleDeliveredOrders)}
            </TableCell>
            <TableCell className="text-right">
              {formatInteger(quarter.lateDeliveredOrders)}
            </TableCell>
            <TableCell className="text-right">{formatPercent(quarter.lateDeliveryRate)}</TableCell>
            <TableCell className="text-right">{formatInteger(quarter.reviewCount)}</TableCell>
            <TableCell className="text-right">{formatNumber(quarter.averageReviewScore)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function TrendPanel({ trend }: { trend: SellerInsights['trend'] }) {
  const { quarters } = trend;
  const lateMax = Math.max(5, ...quarters.map((quarter) => quarter.lateDeliveryRate ?? 0));

  return (
    <Panel
      title="Evolução por trimestre"
      icon={TrendingUp}
      description="Duas medidas, dois gráficos. A tendência compara os dois trimestres mais recentes com os anteriores."
    >
      {quarters.length === 0 ? (
        <p className="text-muted-foreground">Nenhum pedido no período.</p>
      ) : (
        <>
          <div className="grid gap-3 lg:grid-cols-2">
            <TrendLine
              title="Taxa de atraso"
              icon={TimerOff}
              quarters={quarters}
              field="lateDeliveryRate"
              domain={[0, Math.ceil(lateMax * 1.2)]}
              format={formatPercent}
              direction={trend.lateDeliveryRate.direction}
              change={
                trend.lateDeliveryRate.changePp === null
                  ? null
                  : `${formatPoints(trend.lateDeliveryRate.changePp)} no período recente contra o anterior.`
              }
              tooltipLine={(quarter) =>
                quarter.lateDeliveryRate === null
                  ? `Sem amostra: ${formatInteger(quarter.eligibleDeliveredOrders)} pedidos elegíveis`
                  : `${formatPercent(quarter.lateDeliveryRate)} (${formatInteger(quarter.lateDeliveredOrders)} de ${formatInteger(quarter.eligibleDeliveredOrders)})`
              }
            />
            <TrendLine
              title="Nota média"
              icon={Star}
              quarters={quarters}
              field="averageReviewScore"
              domain={[1, 5]}
              format={formatNumber}
              direction={trend.averageReviewScore.direction}
              change={
                trend.averageReviewScore.change === null
                  ? null
                  : `${trend.averageReviewScore.change > 0 ? '+' : trend.averageReviewScore.change < 0 ? '−' : ''}${formatNumber(Math.abs(trend.averageReviewScore.change))} ponto no período recente contra o anterior.`
              }
              tooltipLine={(quarter) =>
                quarter.averageReviewScore === null
                  ? `Sem amostra: ${formatInteger(quarter.reviewCount)} avaliações`
                  : `Nota ${formatNumber(quarter.averageReviewScore)} em ${formatInteger(quarter.reviewCount)} avaliações`
              }
            />
          </div>
          <TableDetails>
            <TrendTable quarters={quarters} />
          </TableDetails>
        </>
      )}
    </Panel>
  );
}

// ---------------------------------------------------------------------------------------------

/**
 * Tudo que a aplicação calculou sobre o vendedor além dos seis indicadores: comparação com os
 * outros vendedores, notas e evolução. Aparece mesmo quando a interpretação por IA falha. Mostra
 * associação, não causa.
 */
export function SellerInsightsSection({
  insights,
  metrics,
}: {
  insights: SellerInsights;
  metrics: SellerReport['metrics'];
}) {
  return (
    <>
      <PeerComparisonPanel insights={insights} metrics={metrics} />
      <Panel
        title="Notas dos clientes"
        icon={Star}
        description="A avaliação pertence ao pedido: em pedido com vários vendedores, a mesma nota conta para cada um."
      >
        <div className="grid gap-3 lg:grid-cols-2">
          <ScoreDistributionBlock distribution={insights.scoreDistribution} />
          <PunctualityBlock data={insights.scoreByPunctuality} />
        </div>
      </Panel>
      <TrendPanel trend={insights.trend} />
      <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">
        {insights.limitations.map((limitation) => (
          <li key={limitation}>{limitation}</li>
        ))}
      </ul>
    </>
  );
}
