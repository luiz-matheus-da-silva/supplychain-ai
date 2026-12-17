import {
  Ban,
  CircleCheck,
  CircleDashed,
  CircleSlash,
  FileText,
  PackageOpen,
  ThumbsUp,
  Truck,
} from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { statusLabel } from '@/lib/format';

/** Uma cor por status do Olist; o nome continua escrito, a cor não é o único sinal. */
const TONES: Record<string, string> = {
  delivered: 'border-success/40 bg-success/10 text-success',
  shipped: 'border-info/40 bg-info/10 text-info',
  invoiced: 'border-status-invoiced/40 bg-status-invoiced/10 text-status-invoiced',
  processing: 'border-status-processing/40 bg-status-processing/10 text-status-processing',
  approved: 'border-status-approved/40 bg-status-approved/10 text-status-approved',
  created: 'border-input bg-muted text-muted-foreground',
  unavailable: 'border-warning/45 bg-warning/10 text-warning',
  canceled: 'border-destructive/40 bg-destructive/10 text-destructive',
};

const ICONS: Record<string, typeof Truck> = {
  delivered: CircleCheck,
  shipped: Truck,
  invoiced: FileText,
  processing: PackageOpen,
  approved: ThumbsUp,
  created: CircleDashed,
  unavailable: CircleSlash,
  canceled: Ban,
};

export function StatusBadge({ status }: { status: string }) {
  const Icon = ICONS[status] ?? CircleDashed;

  return (
    <Badge variant="outline" className={TONES[status] ?? TONES.created}>
      <Icon aria-hidden />
      {statusLabel(status)}
    </Badge>
  );
}
