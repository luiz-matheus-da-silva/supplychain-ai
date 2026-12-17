import type { ReactNode } from 'react';

import { Card } from '@/components/ui/card';

export interface Stat {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
}

/** Indicadores lado a lado num único cartão, separados por linhas finas. */
export function StatStrip({ stats }: { stats: Stat[] }) {
  return (
    <Card className="p-0">
      <dl className="grid gap-px overflow-hidden rounded-[inherit] bg-border sm:grid-cols-2 xl:auto-cols-fr xl:grid-flow-col xl:grid-cols-none">
        {stats.map((stat) => (
          <div key={stat.label} className="space-y-1 bg-card p-5">
            <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              {stat.label}
            </dt>
            <dd className="text-2xl font-semibold tracking-tight tabular-nums">{stat.value}</dd>
            {stat.hint && <dd className="text-xs text-muted-foreground">{stat.hint}</dd>}
          </div>
        ))}
      </dl>
    </Card>
  );
}
