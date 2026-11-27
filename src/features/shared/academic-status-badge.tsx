/**
 * شارة حالة أكاديمية موحّدة (نص + أيقونة + لون) — آمنة للعميل.
 */

import { StatusBadge } from "@/components/ui/status-badge";
import { academicStatusLabel, academicStatusTone } from "@/lib/status-labels";

export function AcademicStatusBadge({ status }: { status: string }) {
  return (
    <StatusBadge tone={academicStatusTone(status)}>{academicStatusLabel(status)}</StatusBadge>
  );
}
