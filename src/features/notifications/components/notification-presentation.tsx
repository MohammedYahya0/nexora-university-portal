import type { ReactNode } from "react";
import { BookOpen, CalendarDays, ClipboardList, FileText, Megaphone } from "lucide-react";
import type { NotificationType } from "@/types/database";
import { NOTIFICATION_TYPE_LABELS } from "../types";

/** أيقونة نوع الإشعار (للعرض فقط، لا تحمل دلالة أمنية). */
export function notificationIcon(type: NotificationType): ReactNode {
  switch (type) {
    case "announcement":
      return <Megaphone aria-hidden="true" />;
    case "schedule":
      return <CalendarDays aria-hidden="true" />;
    case "lecture_resource":
      return <BookOpen aria-hidden="true" />;
    case "exam":
      return <ClipboardList aria-hidden="true" />;
    case "administrative":
    default:
      return <FileText aria-hidden="true" />;
  }
}

export function notificationLabel(type: NotificationType): string {
  return NOTIFICATION_TYPE_LABELS[type] ?? "إشعار";
}

/** مسار داخلي فقط؛ أي قيمة مشبوهة تُستبدل بمركز الإشعارات. */
export function safeActionPath(path: string | null | undefined): string {
  if (typeof path !== "string" || path.length === 0 || path.length > 512) {
    return "/notifications";
  }
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("://") || path.includes("\\")) {
    return "/notifications";
  }
  return path;
}
