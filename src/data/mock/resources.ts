/**
 * مكتبة الملفات والمحاضرات التجريبية.
 * لا تُحمَّل أي ملفات فعلية — هذه أوصاف للعرض فقط.
 */

import type { ResourceItem, ResourceType } from "@/types";

function resource(
  id: string,
  title: string,
  description: string,
  type: ResourceType,
  courseId: string,
  sizeLabel: string,
  uploadedAt: string,
  uploadedBy: string,
  downloads: number,
): ResourceItem {
  return {
    id,
    title,
    description,
    type,
    courseId,
    sizeLabel,
    uploadedAt,
    uploadedBy,
    downloads,
  };
}

export const resources: ResourceItem[] = [
  resource(
    "res-01",
    "محاضرة 3 — نماذج تقييم المخاطر الائتمانية",
    "شرائح المحاضرة مع أمثلة تطبيقية على تصنيف العملاء الائتمانيين.",
    "lecture",
    "crs-fin402",
    "2.4 م.ب",
    "2026-11-13T10:00:00",
    "د. سامي الحداد",
    148,
  ),
  resource(
    "res-02",
    "محاضرة 4 — تحليل النسب المالية",
    "شرائح المحاضرة وأوراق العمل الخاصة بتمارين النسب المالية.",
    "lecture",
    "crs-fin403",
    "3.1 م.ب",
    "2026-11-11T13:20:00",
    "د. نادية الشرعبي",
    203,
  ),
  resource(
    "res-03",
    "ملزمة الإدارة المالية المتقدمة — الفصل الأول",
    "ملزمة شاملة تغطي قرارات الاستثمار والتمويل مع مسائل محلولة.",
    "document",
    "crs-fin401",
    "8.7 م.ب",
    "2026-11-08T09:00:00",
    "د. عبدالله المخلافي",
    412,
  ),
  resource(
    "res-04",
    "تسجيل مراجعة — المحاسبة المتقدمة",
    "تسجيل مرئي لجلسة مراجعة المعايير المحاسبية المتقدمة.",
    "video",
    "crs-acc401",
    "142 م.ب",
    "2026-11-06T16:45:00",
    "د. محمد الأهدل",
    96,
  ),
  resource(
    "res-05",
    "أوراق عمل — الأساليب الكمية",
    "مجموعة تمارين على الانحدار وتحليل السلاسل الزمنية مع الحلول.",
    "document",
    "crs-sta401",
    "1.8 م.ب",
    "2026-11-05T11:10:00",
    "د. ياسر الشميري",
    167,
  ),
  resource(
    "res-06",
    "محاضرة 5 — صيغ المرابحة والمشاركة",
    "مقارنة تفصيلية بين صيغ التمويل الإسلامي وحالات عملية.",
    "lecture",
    "crs-bnk401",
    "2.9 م.ب",
    "2026-11-03T08:30:00",
    "د. أحمد باوزير",
    134,
  ),
  resource(
    "res-07",
    "مرجع خارجي — تقارير المصرف المركزي",
    "رابط إلى النشرات الإحصائية الرسمية المستخدمة في تمارين المقرر.",
    "link",
    "crs-eco401",
    "—",
    "2026-11-01T12:00:00",
    "د. هدى العماري",
    58,
  ),
  resource(
    "res-08",
    "نموذج عقد بنكي — للتحليل القانوني",
    "نموذج تجريبي لتحليل البنود التعاقدية في العقود البنكية.",
    "document",
    "crs-law401",
    "640 ك.ب",
    "2026-10-29T15:30:00",
    "د. فاطمة النهمي",
    77,
  ),
  resource(
    "res-09",
    "تسجيل ورشة — إدارة المحافظ الاستثمارية",
    "تسجيل الورشة التعريفية عن بناء وتقييم المحافظ الاستثمارية.",
    "video",
    "crs-fin403",
    "98 م.ب",
    "2026-10-27T10:15:00",
    "د. نادية الشرعبي",
    121,
  ),
  resource(
    "res-10",
    "محاضرة 2 — السياسات النقدية",
    "شرائح المحاضرة مع الرسوم البيانية التوضيحية.",
    "lecture",
    "crs-eco401",
    "2.2 م.ب",
    "2026-10-22T09:40:00",
    "د. هدى العماري",
    102,
  ),
];

export const resourceTypeLabels: Record<ResourceType, string> = {
  lecture: "محاضرة",
  document: "مستند",
  video: "تسجيل مرئي",
  link: "رابط",
};

export const latestResources: ResourceItem[] = [...resources].sort((a, b) =>
  b.uploadedAt.localeCompare(a.uploadedAt),
);

export function getResource(id: string): ResourceItem | undefined {
  return resources.find((item) => item.id === id);
}

export function getResourcesByCourse(courseId: string): ResourceItem[] {
  return latestResources.filter((item) => item.courseId === courseId);
}
