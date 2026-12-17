import { Progress } from '@/components/ui/progress';
import { formatInteger, formatPercent } from '@/lib/format';

/** Divisão no prazo × atrasado, com os números escritos ao lado da barra. */
export function DeliverySplit({
  onTime,
  late,
  lateRate,
}: {
  onTime: number;
  late: number;
  lateRate: number;
}) {
  const total = onTime + late;

  return (
    <div className="space-y-2">
      <Progress
        value={total === 0 ? 0 : (onTime / total) * 100}
        aria-label={`${formatPercent(lateRate)} de entregas com atraso`}
        className="h-2.5 bg-destructive *:data-[slot=progress-indicator]:bg-success"
      />
      <div className="flex justify-between gap-3 text-sm tabular-nums">
        <span className="text-success">{formatInteger(onTime)} no prazo</span>
        <span className="text-destructive">{formatInteger(late)} com atraso</span>
      </div>
    </div>
  );
}
