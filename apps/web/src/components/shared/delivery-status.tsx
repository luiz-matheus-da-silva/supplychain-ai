import { cn } from '@/lib/utils';

const DAY_MS = 24 * 60 * 60 * 1000;
/** A régua satura aqui; o texto continua informando o número real de dias. */
const RULER_DAYS = 15;

const calendarDay = (value: string) => {
  const date = new Date(value);
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
};

/**
 * Régua de prazo: a marca central é a data prometida; o ponto é a entrega.
 * Mesma regra do backend: há atraso quando a data real é posterior (data e hora) à estimada.
 */
export function DeliveryStatus({
  delivered,
  estimated,
  large = false,
}: {
  delivered: string | null;
  estimated: string | null;
  large?: boolean;
}) {
  if (!delivered || !estimated) {
    return <span className="text-xs text-muted-foreground">Sem comparação de prazo</span>;
  }

  const late = new Date(delivered) > new Date(estimated);
  const days = Math.abs(Math.round((calendarDay(delivered) - calendarDay(estimated)) / DAY_MS));
  const span = `${days} ${days === 1 ? 'dia' : 'dias'}`;
  const text = late
    ? days === 0
      ? 'Atraso no dia previsto'
      : `${span} de atraso`
    : days === 0
      ? 'No dia previsto'
      : `${span} antes`;
  const reach = (Math.min(days, RULER_DAYS) / RULER_DAYS) * 50;
  const tone = late ? 'bg-destructive' : 'bg-success';

  return (
    <div className={cn('flex items-center gap-3', large && 'flex-col items-stretch gap-2')}>
      <div aria-hidden className={cn('relative h-3 shrink-0', large ? 'w-full' : 'w-28')}>
        <span className="absolute inset-x-0 top-1/2 h-px bg-input" />
        <span
          className={cn('absolute top-1/2 h-1 -translate-y-1/2', tone)}
          style={{ left: `${late ? 50 : 50 - reach}%`, width: `${reach}%` }}
        />
        <span className="absolute left-1/2 h-3 w-0.5 -translate-x-1/2 bg-foreground" />
        <span
          className={cn('absolute top-1/2 size-2 -translate-1/2 rounded-full', tone)}
          style={{ left: `${late ? 50 + reach : 50 - reach}%` }}
        />
      </div>
      <span
        className={cn(
          'font-medium',
          large ? 'text-center text-lg' : 'text-xs',
          late ? 'text-destructive' : 'text-success',
        )}
      >
        {text}
      </span>
    </div>
  );
}
