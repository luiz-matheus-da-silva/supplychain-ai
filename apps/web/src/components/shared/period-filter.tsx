import { CalendarDays } from 'lucide-react';
import { useState } from 'react';
import type { DateRange } from 'react-day-picker';
import { ptBR } from 'react-day-picker/locale';

import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { formatPeriod } from '@/lib/format';

const YEARS = ['2016', '2017', '2018'];

const toDay = (date: Date) =>
  [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');

const fromDay = (day?: string) => (day ? new Date(`${day}T00:00:00`) : undefined);

export function PeriodFilter({
  from,
  to,
  onChange,
  disabled = false,
  label = 'Período',
  emptyLabel,
}: {
  from?: string | undefined;
  to?: string | undefined;
  onChange: (period: { from: string | undefined; to: string | undefined }) => void;
  disabled?: boolean;
  /** Texto antes das datas (ex.: "Período atual"). */
  label?: string;
  /** Quando definido, "sem datas" mostra este texto e some a opção "Todo o histórico". */
  emptyLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [range, setRange] = useState<DateRange | undefined>();

  const apply = (nextFrom?: string, nextTo?: string) => {
    onChange({ from: nextFrom, to: nextTo });
    setOpen(false);
  };

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) setRange({ from: fromDay(from), to: fromDay(to) });
        setOpen(next);
      }}
    >
      <PopoverTrigger asChild>
        <Button variant="outline" disabled={disabled} className="justify-start font-normal">
          <CalendarDays />
          <span className="text-muted-foreground">{label}:</span>
          {emptyLabel && !from && !to ? emptyLabel : formatPeriod(from, to)}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto space-y-2" align="start">
        <div className="flex flex-wrap gap-1">
          {!emptyLabel && (
            <Button variant="secondary" size="sm" onClick={() => apply()}>
              Todo o histórico
            </Button>
          )}
          {YEARS.map((year) => (
            <Button
              key={year}
              variant="secondary"
              size="sm"
              onClick={() => apply(`${year}-01-01`, `${year}-12-31`)}
            >
              {year}
            </Button>
          ))}
        </div>
        <Calendar
          mode="range"
          locale={ptBR}
          startMonth={new Date(2016, 0)}
          endMonth={new Date(2018, 11)}
          defaultMonth={fromDay(from) ?? new Date(2018, 0)}
          selected={range}
          onSelect={setRange}
        />
        <Button
          className="w-full"
          disabled={!range?.from}
          onClick={() => range?.from && apply(toDay(range.from), toDay(range.to ?? range.from))}
        >
          Aplicar período
        </Button>
      </PopoverContent>
    </Popover>
  );
}
