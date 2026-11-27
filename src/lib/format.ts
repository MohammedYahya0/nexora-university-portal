/**
 * تنسيق التواريخ والأوقات والأرقام للواجهة العربية.
 *
 * القرار: استخدام الأرقام اللاتينية (0-9) لأنها الأكثر شيوعاً في السياق
 * الأكاديمي، مع أسماء الأشهر والأيام بالعربية.
 */

const AR = "ar";
const CALENDAR = "gregory";
const NUMBERING = "latn";

const dateFormatter = new Intl.DateTimeFormat(`${AR}-YE-u-ca-${CALENDAR}-nu-${NUMBERING}`, {
  day: "numeric",
  month: "long",
  year: "numeric",
});

const shortDateFormatter = new Intl.DateTimeFormat(`${AR}-YE-u-ca-${CALENDAR}-nu-${NUMBERING}`, {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

const weekdayFormatter = new Intl.DateTimeFormat(`${AR}-YE-u-ca-${CALENDAR}-nu-${NUMBERING}`, {
  weekday: "long",
});

const timeFormatter = new Intl.DateTimeFormat(`${AR}-YE-u-ca-${CALENDAR}-nu-${NUMBERING}`, {
  hour: "2-digit",
  minute: "2-digit",
  hour12: true,
});

const numberFormatter = new Intl.NumberFormat(`${AR}-YE-u-nu-${NUMBERING}`);

/**
 * مرجع زمني ثابت للاستخدام الصريح في البيانات التجريبية/العرض المسبق فقط.
 *
 * لم يَعُد المرجع الافتراضي: الدوال التي تعرض طوابع زمنية حقيقية من قاعدة
 * البيانات تحتاج الوقت الفعلي، وإلا ظهرت تواريخ اليوم/الأمس كأنها في المستقبل.
 * من يحتاج استقرار العرض المسبق (بيانات مثبّتة حول 2026-11-15) يمرّر هذا
 * المرجع صراحةً كوسيطة `now`.
 */
export const REFERENCE_NOW = new Date("2026-11-15T08:00:00");

function toDate(value: Date | string): Date {
  return value instanceof Date ? value : new Date(value);
}

/** مثال: 15 نوفمبر 2026 */
export function formatDate(value: Date | string): string {
  return dateFormatter.format(toDate(value));
}

/** مثال: 15/11/2026 */
export function formatShortDate(value: Date | string): string {
  return shortDateFormatter.format(toDate(value));
}

/** مثال: الأحد */
export function formatWeekday(value: Date | string): string {
  return weekdayFormatter.format(toDate(value));
}

/** مثال: 08:30 ص */
export function formatTime(value: Date | string): string {
  return timeFormatter.format(toDate(value));
}

/** مثال: 1,240 */
export function formatNumber(value: number): string {
  return numberFormatter.format(value);
}

/**
 * حجم ملف بصيغة عربية مقروءة (KB/MB).
 * مثال: 1536000 -> "1.5 م.ب"
 */
export function formatFileSize(bytes: number | null | undefined): string {
  if (bytes == null || !Number.isFinite(bytes) || bytes <= 0) return "—";
  const KB = 1024;
  const MB = KB * 1024;
  if (bytes < KB) return `${formatNumber(Math.round(bytes))} بايت`;
  if (bytes < MB) {
    const kb = bytes / KB;
    return `${formatNumber(Math.round(kb * 10) / 10)} ك.ب`;
  }
  const mb = bytes / MB;
  return `${formatNumber(Math.round(mb * 10) / 10)} م.ب`;
}

/**
 * فرق زمني بصيغة عربية مقروءة (للإعلانات والإشعارات).
 * مثال: "قبل 3 ساعات"
 */
export function formatRelativeTime(value: Date | string, now: Date | string = new Date()): string {
  const then = toDate(value);
  const diffMs = then.getTime() - toDate(now).getTime();
  const rtf = new Intl.RelativeTimeFormat(
    `${AR}-YE-u-ca-${CALENDAR}-nu-${NUMBERING}`,
    { numeric: "auto" },
  );

  const units: Array<[Intl.RelativeTimeFormatUnit, number]> = [
    ["year", 1000 * 60 * 60 * 24 * 365],
    ["month", 1000 * 60 * 60 * 24 * 30],
    ["week", 1000 * 60 * 60 * 24 * 7],
    ["day", 1000 * 60 * 60 * 24],
    ["hour", 1000 * 60 * 60],
    ["minute", 1000 * 60],
  ];

  for (const [unit, ms] of units) {
    if (Math.abs(diffMs) >= ms) {
      return rtf.format(Math.round(diffMs / ms), unit);
    }
  }

  return "الآن";
}

/**
 * تحويل وقت "HH:MM" إلى عرض 12 ساعة بالعربية.
 * مثال: "08:30" -> "08:30 ص"
 */
export function formatClock(hhmm: string): string {
  const [hoursRaw, minutesRaw] = hhmm.split(":");
  const hours = Number(hoursRaw);
  if (Number.isNaN(hours)) return hhmm;

  const suffix = hours < 12 ? "ص" : "م";
  const display = hours % 12 === 0 ? 12 : hours % 12;
  return `${String(display).padStart(2, "0")}:${minutesRaw ?? "00"} ${suffix}`;
}

/** تحويل رقم اليوم (0=الأحد) إلى اسم عربي */
const DAY_NAMES = [
  "الأحد",
  "الاثنين",
  "الثلاثاء",
  "الأربعاء",
  "الخميس",
  "الجمعة",
  "السبت",
] as const;

export function dayName(index: number): string {
  return DAY_NAMES[((index % 7) + 7) % 7] ?? "";
}

export { DAY_NAMES };
