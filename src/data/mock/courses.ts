/**
 * المقررات التجريبية لتخصص «علوم مالية ومصرفية» — المستوى الرابع.
 * بيانات خيالية الشكل واقعية المضمون، للعرض فقط.
 */

import type { Course, CourseColorKey } from "@/types";

const LEVEL_4 = "lvl-4";
const MAJOR = "maj-finance-banking";

function course(
  id: string,
  code: string,
  title: string,
  instructor: string,
  credits: number,
  colorKey: CourseColorKey,
  progress: number,
  description: string,
): Course {
  return {
    id,
    code,
    title,
    instructor,
    credits,
    majorId: MAJOR,
    levelId: LEVEL_4,
    colorKey,
    description,
    progress,
  };
}

export const courses: Course[] = [
  course(
    "crs-fin401",
    "FIN401",
    "الإدارة المالية المتقدمة",
    "د. عبدالله المخلافي",
    3,
    "primary",
    72,
    "قرارات الاستثمار والتمويل وهيكل رأس المال وسياسات توزيع الأرباح.",
  ),
  course(
    "crs-fin402",
    "FIN402",
    "إدارة المخاطر المصرفية",
    "د. سامي الحداد",
    3,
    "accent",
    64,
    "تصنيف المخاطر الائتمانية والتشغيلية والسوقية وأدوات قياسها والحد منها.",
  ),
  course(
    "crs-fin403",
    "FIN403",
    "التحليل المالي والاستثمار",
    "د. نادية الشرعبي",
    3,
    "info",
    58,
    "تحليل القوائم المالية والنسب المالية وتقييم الأدوات الاستثمارية.",
  ),
  course(
    "crs-acc401",
    "ACC401",
    "المحاسبة المتقدمة",
    "د. محمد الأهدل",
    3,
    "warning",
    45,
    "المعايير المحاسبية المتقدمة والاندماج والاستثمارات المالية.",
  ),
  course(
    "crs-bnk401",
    "BNK401",
    "عمليات المصارف الإسلامية",
    "د. أحمد باوزير",
    3,
    "success",
    51,
    "صيغ التمويل الإسلامي: المرابحة والمشاركة والمضاربة والإجارة.",
  ),
  course(
    "crs-eco401",
    "ECO401",
    "الاقتصاد الكلي المتقدم",
    "د. هدى العماري",
    3,
    "primary",
    60,
    "النماذج الكلية والسياسات النقدية والمالية والتضخم والنمو.",
  ),
  course(
    "crs-sta401",
    "STA401",
    "الأساليب الكمية والإحصاء التطبيقي",
    "د. ياسر الشميري",
    2,
    "info",
    38,
    "الانحدار وتحليل السلاسل الزمنية وتطبيقاتها في القرارات المالية.",
  ),
  course(
    "crs-law401",
    "LAW401",
    "القانون التجاري والبنكي",
    "د. فاطمة النهمي",
    2,
    "warning",
    30,
    "الأعمال التجارية والعقود البنكية والأوراق التجارية والتشريعات ذات الصلة.",
  ),
];

export function getCourse(id: string): Course | undefined {
  return courses.find((item) => item.id === id);
}

export function getCoursesByIds(ids: string[]): Course[] {
  return ids
    .map((id) => getCourse(id))
    .filter((item): item is Course => item !== undefined);
}

/** إجمالي الساعات المعتمدة للمستوى */
export const totalCredits = courses.reduce((sum, item) => sum + item.credits, 0);
