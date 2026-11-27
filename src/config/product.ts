/**
 * المصدر المركزي للهوية العامة لمنتج «بوابتي الجامعية».
 *
 * تُقرأ هذه الثوابت من الواجهات والبيانات الوصفية حتى لا تتكرر أسماء المنتج
 * والشركة وتاريخ البناء يدوياً. البيانات عامة غير حساسة، لذا لا تُنقل إلى
 * متغيرات بيئة أو أسرار. أي تحديث للهوية يتم هنا أولاً.
 */
export const productIdentity = {
  name: "بوابتي الجامعية",
  englishName: "University Portal",
  category: "University Management & Academic Services Platform",
  tagline: "An independent academic platform.",
  description:
    "منصة إلكترونية عربية لتنظيم ونشر المعلومات الأكاديمية للطلاب: الجداول والمقررات والمحاضرات والملفات والإعلانات والاختبارات والتقويم الأكاديمي.",
  keywords: [
    "بوابتي الجامعية",
    "الجامعة",
    "الطلاب",
    "الجداول الدراسية",
    "المقررات",
    "المحاضرات",
    "University Portal",
    "NEXORA",
  ],

  /** الإصدار الفعلي المأخوذ من package.json؛ لم يُغيَّر كجزء من تحديث الهوية. */
  version: "0.1.0",
  /**
   * معرّف بناء محلي، وليس رقم إصدار رسمياً ولا رابط نشر. يُحدِّد تحديث الهوية
   * بتاريخ 2026-11-21 تحديداً، ولا يعني أن آخر تعديلات الكود (بما فيها 2026-11-22)
   * شمَلها؛ لا تُحدَّث هذه القيمة دون موافقة المالك.
   */
  buildNumber: "local-20261121",
  buildDate: "2026-11-21",
  releaseDate: "غير مُصدَر رسمياً",

  founder: {
    name: "محمد يحيى حاله",
    latinName: "Mohammed Yahya Halah",
  },
  company: {
    name: "NEXORA",
    positioning: "Technology & Software Development",
    role: "الشركة المطورة وجهة التطوير التقني والدعم الفني وحقوق التطوير والملكية وفق العقود والحقوق القانونية.",
  },
  contact: {
    phone: "+967778039621",
    phoneHref: "tel:+967778039621",
  },

  attribution: "A NEXORA Product",
  developerCredit: "Developed by NEXORA",
  footerAttribution: "بوابتي الجامعية | A NEXORA Product",
  copyright: "© 2026 NEXORA. All Rights Reserved.",
} as const;
