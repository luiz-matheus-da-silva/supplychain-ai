import { formatInteger, formatPercent } from '@/lib/format';
import { cn } from '@/lib/utils';

/** Cem entregas: os quadrados vermelhos são a parcela atrasada, arredondada. */
export function DeliveryGrid({
  onTime,
  late,
  lateRate,
}: {
  onTime: number;
  late: number;
  lateRate: number;
}) {
  // Um atraso que arredonda para zero ainda precisa aparecer.
  const lateCells = late > 0 ? Math.max(1, Math.round(lateRate)) : 0;

  return (
    <figure className="space-y-3">
      <div
        role="img"
        aria-label={`${formatPercent(lateRate)} de entregas com atraso`}
        className="grid grid-cols-20 gap-1"
      >
        {Array.from({ length: 100 }, (_, index) => (
          <span
            key={index}
            className={cn(
              'aspect-square rounded-[2px]',
              index >= 100 - lateCells ? 'bg-destructive/80' : 'bg-success/20',
            )}
          />
        ))}
      </div>
      <figcaption className="flex flex-wrap justify-between gap-2 text-sm tabular-nums">
        <span className="text-success">{formatInteger(onTime)} no prazo</span>
        <span className="text-destructive">{formatInteger(late)} com atraso</span>
      </figcaption>
    </figure>
  );
}
