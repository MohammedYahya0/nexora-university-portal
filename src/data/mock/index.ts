/**
 * نقطة تصدير موحدة لطبقة البيانات التجريبية.
 *
 * الهدف: استبدال هذه الطبقة لاحقاً بمصدر API حقيقي دون تغيير المكونات.
 * كل الصفحات تستورد من هنا، لا من الملفات الفرعية مباشرة.
 */

export * from "./university";
export * from "./courses";
export * from "./schedule";
export * from "./announcements";
export * from "./exams";
export * from "./resources";
export * from "./calendar";
export * from "./notifications";
export * from "./student";
export * from "./delegate";
export * from "./admin";

/** تنبيه موحّد يوضح أن ما يُعرض بيانات تجريبية */
export const MOCK_DATA_NOTICE =
  "البيانات المعروضة تجريبية لأغراض العرض والتصميم، وغير متصلة بأي قاعدة بيانات.";
