import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

export interface LedgerLine {
  label: string;
  icon?: LucideIcon;
  value: ReactNode;
  hint?: ReactNode;
}

/** Linhas de romaneio: rótulo, pontilhado e valor. */
export function Ledger({ lines }: { lines: LedgerLine[] }) {
  return (
    <dl className="space-y-4">
      {lines.map((line, index) => (
        <div key={index}>
          <div className="flex items-baseline gap-2">
            <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
              {line.icon && <line.icon aria-hidden className="size-3.5 self-center" />}
              {line.label}
            </dt>
            <span aria-hidden className="min-w-4 flex-1 border-b border-dotted border-input" />
            <dd className="text-xl font-semibold tabular-nums">{line.value}</dd>
          </div>
          {line.hint && <dd className="text-xs text-muted-foreground">{line.hint}</dd>}
        </div>
      ))}
    </dl>
  );
}
