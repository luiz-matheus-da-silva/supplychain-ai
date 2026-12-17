import { Badge } from '@/components/ui/badge';

const DAY_MS = 24 * 60 * 60 * 1000;

const calendarDay = (value: string) => {
  const date = new Date(value);
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
};

/**
 * Prometido × entregue. Mesma regra do backend: há atraso quando a data real é
 * posterior (data e hora) à estimada. Sem as duas datas, não há classificação.
 */
export function DeliveryStatus({
  delivered,
  estimated,
}: {
  delivered: string | null;
  estimated: string | null;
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

  return (
    <Badge
      variant="outline"
      className={
        late
          ? 'border-destructive/30 bg-destructive/10 text-destructive'
          : 'border-success/30 bg-success/10 text-success'
      }
    >
      {text}
    </Badge>
  );
}
