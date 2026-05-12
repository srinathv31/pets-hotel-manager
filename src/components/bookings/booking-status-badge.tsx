import { Badge } from "@/components/ui/badge";
import type { BookingStatus } from "@/lib/schemas";

const STATUS_CONFIG: Record<
  BookingStatus,
  {
    label: string;
    variant: "outline" | "default" | "secondary" | "destructive";
  }
> = {
  confirmed: { label: "Confirmed", variant: "outline" },
  checked_in: { label: "Checked in", variant: "default" },
  checked_out: { label: "Checked out", variant: "secondary" },
  cancelled: { label: "Cancelled", variant: "destructive" },
};

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  const config = STATUS_CONFIG[status];
  return <Badge variant={config.variant}>{config.label}</Badge>;
}
