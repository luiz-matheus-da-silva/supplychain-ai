import {
  ArrowDown,
  ArrowUp,
  Minus,
  ReceiptText,
  ShoppingBasket,
  TrendingUp,
  Wallet,
} from 'lucide-react';

import { MISSING, formatCurrency, formatInteger, formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

import type { DemandReport, DemandVariation } from './api';
import type { Kpi } from './report-parts';

// ---------------------------------------------------------------------------------------------
// Variação com seta e sinal (a demanda subir ou cair não é, por si, bom ou ruim)
// ---------------------------------------------------------------------------------------------

/** "+50%" ou "−12,5%". Sem percentual (base zero), mostra a diferença absoluta. */
function formatVariation(variation: DemandVariation, format: (value: number) => string): string {
  const sign = variation.change > 0 ? '+' : variation.change < 0 ? '−' : '';
  if (variation.changePercent === null) {
    return `${sign}${format(Math.abs(variation.change))} (sem base de comparação)`;
  }

  return `${sign}${formatNumber(Math.abs(variation.changePercent))}%`;
}

/**
 * Seta azul para alta e cinza para queda: sempre com texto e ícone, nunca só cor. Verde e
 * vermelho ficam reservados a alertas.
 */
function VariationLine({
  variation,
  format,
  comparisonLabel,
}: {
  variation: DemandVariation;
  format: (value: number) => string;
  comparisonLabel: string;
}) {
  const Icon = variation.change > 0 ? ArrowUp : variation.change < 0 ? ArrowDown : Minus;
  const direction = variation.change > 0 ? 'alta' : variation.change < 0 ? 'queda' : 'estável';

  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <span
        className={cn(
          'flex items-center gap-1 font-medium tabular-nums',
          variation.change > 0 ? 'text-info' : 'text-muted-foreground',
        )}
      >
        <Icon aria-hidden className="size-3.5" />
        <span className="sr-only">{direction}: </span>
        {formatVariation(variation, format)}
      </span>
      <span>
        {comparisonLabel}: {format(variation.comparison)}
      </span>
    </span>
  );
}

export function demandKpis(report: DemandReport): Kpi[] {
  const { totals, variations } = report;
  const overall = variations?.overall;

  const hint = (variation: DemandVariation | null | undefined, format: (v: number) => string) =>
    variation ? (
      <VariationLine variation={variation} format={format} comparisonLabel="Comparação" />
    ) : undefined;

  return [
    {
      label: 'Pedidos',
      icon: ReceiptText,
      tone: 'info',
      value: formatInteger(totals.current.orders),
      hint: overall
        ? hint(overall.orders, formatInteger)
        : `Comparação: ${formatInteger(totals.comparison.orders)}`,
    },
    {
      label: 'Itens vendidos',
      icon: ShoppingBasket,
      tone: 'info',
      value: formatInteger(totals.current.items),
      hint: overall
        ? hint(overall.items, formatInteger)
        : `Comparação: ${formatInteger(totals.comparison.items)}`,
    },
    {
      label: 'Receita de itens',
      icon: Wallet,
      tone: 'info',
      value: formatCurrency(totals.current.revenue),
      hint: overall
        ? hint(overall.revenue, formatCurrency)
        : `Comparação: ${formatCurrency(totals.comparison.revenue)}`,
    },
    {
      label: 'Ticket médio',
      icon: TrendingUp,
      value:
        totals.current.averageTicket === null
          ? MISSING
          : formatCurrency(totals.current.averageTicket),
      hint: overall
        ? hint(overall.averageTicket, formatCurrency)
        : totals.comparison.averageTicket === null
          ? undefined
          : `Comparação: ${formatCurrency(totals.comparison.averageTicket)}`,
    },
  ];
}
