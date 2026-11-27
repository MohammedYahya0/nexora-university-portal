/**
 * تسميات سجل التدقيق العربية — المرحلة الثالثة (المهمة G).
 *
 * ملف نقي (بلا اعتماديات خادم) يُستخدم في مكوّنات العميل والخادم لعرض الإجراءات
 * وأنواع الكيانات بالعربية. المصدر الموثوق للقيم هو قاعدة البيانات؛ هذه تسميات
 * عرض فقط، وأي مفتاح غير معروف يُعرض كما هو (لا نُخفي بيانات غير متوقّعة).
 */

/** تسميات الإجراءات المسمّاة (مرآة لسلاسل `write_audit_log` في الترحيلات). */
const ACTION_LABELS: Record<string, string> = {
  create: "إضافة",
  update: "تعديل",
  archive: "أرشفة",
  "student.create": "إضافة طالب",
  "student.update": "تعديل بيانات طالب",
  "student.enrollment.end": "إنهاء انتساب أكاديمي",
  "enrollment.set": "تعيين انتساب أكاديمي",
  "delegate.assign": "تعيين مندوب",
  "delegate.update": "تعديل تكليف مندوب",
  "delegate.status": "تغيير حالة تكليف مندوب",
  "delegate.revoke": "إلغاء تكليف مندوب",
  "role.assign": "إسناد دور",
  "course.link.add": "ربط مقرر بتخصص/مستوى",
  "course.link.remove": "إزالة ربط مقرر",
  "announcement.publish": "نشر إعلان",
  "announcement.target.add": "إضافة جمهور مستهدف",
  "announcement.target.remove": "حذف جمهور مستهدف",
  "exam.cancel": "إلغاء اختبار",
  "calendar.publish": "نشر حدث تقويم",
};

/** تسميات أنواع الكيانات. */
const ENTITY_LABELS: Record<string, string> = {
  university: "جامعة",
  college: "كلية",
  department: "قسم",
  major: "تخصص",
  level: "مستوى",
  cohort: "دفعة",
  section: "شعبة",
  academic_year: "سنة أكاديمية",
  semester: "فصل دراسي",
  course: "مقرر",
  course_offering: "طرح مقرر",
  course_major_level: "ربط مقرر بتخصص/مستوى",
  schedule: "حصة",
  lecture: "محاضرة",
  exam: "اختبار",
  calendar_event: "حدث تقويم",
  announcement: "إعلان",
  announcement_target: "جمهور مستهدف",
  student: "طالب",
  student_enrollment: "انتساب أكاديمي",
  delegate_assignment: "تكليف مندوب",
  role_assignment: "إسناد دور",
};

/** التسمية العربية لنوع الكيان (أو المفتاح كما هو). */
export function auditEntityLabel(entityType: string): string {
  return ENTITY_LABELS[entityType] ?? entityType;
}

/**
 * التسمية العربية للإجراء. الإجراءات العامة (create/update/archive) تُدمج مع
 * نوع الكيان لتُقرأ «إضافة جامعة» / «تعديل كلية» / «أرشفة مستوى».
 */
export function auditActionLabel(action: string, entityType?: string): string {
  const base = ACTION_LABELS[action];
  if (!base) return action;
  if ((action === "create" || action === "update" || action === "archive") && entityType) {
    return `${base} ${auditEntityLabel(entityType)}`;
  }
  return base;
}

/** نغمة الشارة (لون + أيقونة) لكل مجموعة إجراء — لا تعتمد على اللون وحده. */
export type AuditActionTone = "success" | "info" | "warning" | "danger" | "neutral";

export function auditActionTone(action: string): AuditActionTone {
  if (
    action === "create" ||
    action === "student.create" ||
    action.endsWith(".assign") ||
    action.endsWith(".publish") ||
    action.endsWith(".add")
  ) {
    return "success";
  }
  if (action === "update" || action.endsWith(".update") || action.endsWith(".set")) {
    return "info";
  }
  if (action === "archive" || action.endsWith(".end") || action.endsWith(".status")) {
    return "warning";
  }
  if (action.endsWith(".revoke") || action.endsWith(".remove")) return "danger";
  return "neutral";
}
