/**
 * أنواع العرض (View Models) للهيكل الأكاديمي — المرحلة الثالثة.
 *
 * هذه الأنواع **آمنة للعميل** (لا تستورد أي وحدة خادم). تُبنى في طبقة البيانات
 * `@/lib/data/academic` من صفوف قاعدة البيانات (snake_case) إلى شكل camelCase
 * يستهلكه واجهة الإدارة.
 *
 * ملاحظة: الأسماء هنا مختلفة عمداً عن `@/types/database` (الذي يصف صفوف القاعدة)
 * وعن `@/types` (الأنواع التجريبية القديمة) لتفادي أي التباس.
 */

/* ============================ الحالات ============================ */

/** حالة السجل للعناصر الأكاديمية العامة. */
export type AcademicRecordStatus = "active" | "inactive" | "archived";
/** حالة الدفعة (تسمح بحالة «مغلقة»). */
export type AcademicCohortStatus = "active" | "closed" | "archived";
/** حالة السنة/الفصل الدراسي. */
export type AcademicPeriodStatus = "planned" | "open" | "closed" | "archived";

/* ============================ الكيانات ============================ */

/**
 * مفاتيح كيانات الهيكل الأكاديمي القابلة للإدارة.
 * تُستخدم لتوجيه إجراءات الخادم إلى الجدول/الصلاحية الصحيحة عبر قائمة سماح
 * على الخادم (لا يُوثق بالمفتاح القادم من العميل بحد ذاته).
 */
export type AcademicEntity =
  | "university"
  | "college"
  | "department"
  | "major"
  | "level"
  | "cohort"
  | "section"
  | "academic_year"
  | "semester"
  | "course"
  | "course_offering"
  | "schedule"
  | "lecture"
  | "announcement"
  | "exam"
  | "calendar_event";

/* ============================ نتيجة الإجراء ============================ */

/** نتيجة إجراء خادم على الهيكل الأكاديمي. */
export type AcademicActionResult =
  | { status: "success"; message: string }
  | { status: "error"; message: string; fieldErrors?: Record<string, string> };

/* ============================ نماذج العرض ============================ */

export interface AcademicUniversity {
  id: string;
  name: string;
  code: string;
  status: AcademicRecordStatus;
  createdAt: string;
  updatedAt: string;
}

export interface AcademicCollege {
  id: string;
  universityId: string;
  universityName: string;
  name: string;
  code: string;
  status: AcademicRecordStatus;
  createdAt: string;
  updatedAt: string;
}

export interface AcademicDepartment {
  id: string;
  collegeId: string;
  collegeName: string;
  name: string;
  code: string;
  status: AcademicRecordStatus;
  createdAt: string;
  updatedAt: string;
}

export interface AcademicMajor {
  id: string;
  collegeId: string;
  collegeName: string;
  departmentId: string | null;
  departmentName: string | null;
  name: string;
  code: string;
  status: AcademicRecordStatus;
  createdAt: string;
  updatedAt: string;
}

export interface AcademicLevel {
  id: string;
  majorId: string;
  majorName: string;
  collegeName: string;
  ordinal: number;
  name: string;
  status: AcademicRecordStatus;
  createdAt: string;
  updatedAt: string;
}

export interface AcademicCohort {
  id: string;
  levelId: string;
  levelName: string;
  majorName: string;
  name: string;
  status: AcademicCohortStatus;
  createdAt: string;
  updatedAt: string;
}

export interface AcademicSection {
  id: string;
  cohortId: string;
  cohortName: string;
  levelName: string;
  code: string;
  status: AcademicRecordStatus;
  createdAt: string;
  updatedAt: string;
}

export interface AcademicYear {
  id: string;
  universityId: string;
  universityName: string;
  label: string;
  startDate: string;
  endDate: string;
  status: AcademicPeriodStatus;
  createdAt: string;
  updatedAt: string;
}

export interface AcademicSemester {
  id: string;
  academicYearId: string;
  academicYearLabel: string;
  label: string;
  startDate: string;
  endDate: string;
  status: AcademicPeriodStatus;
  createdAt: string;
  updatedAt: string;
}

/** أعداد السجلات الفعلية في الهيكل الأكاديمي (لإحصاءات لوحة الإدارة). */
export interface AcademicOverview {
  universities: number;
  colleges: number;
  departments: number;
  majors: number;
  levels: number;
  cohorts: number;
  sections: number;
  academicYears: number;
  semesters: number;
}

/* ============================ المقررات والطرح (المرحلة الرابعة) ============================ */

/** نموذج عرض المقرر (صف `courses` + أسماء الآباء). */
export interface AcademicCourse {
  id: string;
  universityId: string;
  universityName: string;
  collegeId: string | null;
  collegeName: string | null;
  code: string;
  nameAr: string;
  nameEn: string | null;
  description: string | null;
  creditHours: number | null;
  status: AcademicRecordStatus;
  createdAt: string;
  updatedAt: string;
}

/** نموذج عرض ربط المقرر بتخصص/مستوى (صف `course_major_levels` + الأسماء). */
export interface AcademicCourseLink {
  id: string;
  courseId: string;
  majorId: string;
  majorName: string;
  levelId: string | null;
  levelName: string | null;
  createdAt: string;
}

/** نموذج عرض طرح المقرر (صف `course_offerings` + أسماء الآباء). */
export interface AcademicCourseOffering {
  id: string;
  courseId: string;
  courseCode: string;
  courseName: string;
  universityId: string;
  universityName: string;
  collegeId: string;
  collegeName: string;
  majorId: string;
  majorName: string;
  levelId: string;
  levelName: string;
  cohortId: string | null;
  cohortName: string | null;
  sectionId: string | null;
  sectionCode: string | null;
  academicYearId: string;
  academicYearLabel: string;
  semesterId: string;
  semesterLabel: string;
  instructorName: string | null;
  status: AcademicRecordStatus;
  createdAt: string;
  updatedAt: string;
}

/** أعداد المقررات والطرح (لإحصاءات لوحة الإدارة). */
export interface CoursesOverview {
  courses: number;
  offerings: number;
}

/* ============================ الجداول والمحاضرات (المرحلة الرابعة) ============================ */

/** حالة الحصة/المحاضرة. */
export type AcademicScheduleStatus = "scheduled" | "cancelled" | "modified" | "archived";

/** نموذج عرض الحصة الأسبوعية (صف `schedules` + بيانات الطرح). */
export interface AcademicSchedule {
  id: string;
  offeringId: string;
  offeringLabel: string;
  universityId: string;
  universityName: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  room: string | null;
  sessionType: string;
  status: AcademicScheduleStatus;
  createdAt: string;
  updatedAt: string;
}

/** نموذج عرض المحاضرة المؤرّخة (صف `lectures` + بيانات الطرح). */
export interface AcademicLecture {
  id: string;
  offeringId: string;
  offeringLabel: string;
  universityId: string;
  universityName: string;
  scheduleId: string | null;
  lectureDate: string;
  startTime: string | null;
  endTime: string | null;
  room: string | null;
  topic: string | null;
  status: AcademicScheduleStatus;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

/** أعداد الحصص والمحاضرات (لإحصاءات لوحة الإدارة). */
export interface SchedulesOverview {
  schedules: number;
  lectures: number;
}

/* ============================ الإعلانات والاستهداف (المرحلة الرابعة) ============================ */

/** حالة الإعلان. */
export type AcademicAnnouncementStatus = "draft" | "published" | "archived";
/** أولوية الإعلان. */
export type AcademicAnnouncementPriority = "low" | "normal" | "high" | "urgent";
/** نطاق جمهور الإعلان. */
export type AcademicAnnouncementAudience = "university" | "targeted";

/**
 * نموذج عرض الإعلان (صف `announcements` + بيانات محسوبة على الخادم).
 * `targetCount` و`audienceSummary` محسوبان من صفوف الاستهداف، و`createdByName`
 * يأتي من قراءة `profiles` (مقيّدة بـRLS، وتبقى "—" عند تعذّر قراءتها).
 */
export interface AcademicAnnouncement {
  id: string;
  universityId: string;
  universityName: string;
  title: string;
  body: string;
  status: AcademicAnnouncementStatus;
  priority: AcademicAnnouncementPriority;
  audienceScope: AcademicAnnouncementAudience;
  targetCount: number;
  audienceSummary: string;
  publishedAt: string | null;
  startsAt: string | null;
  endsAt: string | null;
  createdByName: string | null;
  createdAt: string;
  updatedAt: string;
}

/** نموذج عرض صف استهداف الإعلان (صف `announcement_targets` + الأسماء والتسمية). */
export interface AcademicAnnouncementTarget {
  id: string;
  announcementId: string;
  universityId: string;
  collegeId: string | null;
  collegeName: string | null;
  departmentId: string | null;
  departmentName: string | null;
  majorId: string | null;
  majorName: string | null;
  levelId: string | null;
  levelName: string | null;
  cohortId: string | null;
  cohortName: string | null;
  sectionId: string | null;
  sectionCode: string | null;
  /** تسمية عربية مركّبة (من الأضيق إلى الأوسع) لعرض الصف. */
  label: string;
  createdAt: string;
}

/** أعداد الإعلانات (لإحصاءات لوحة الإدارة). */
export interface AnnouncementsOverview {
  total: number;
  published: number;
  drafts: number;
}

/* ============================ المكتبة الإلكترونية (المرحلة الرابعة) ============================ */

/** حالة المورد في المكتبة. */
export type AcademicResourceStatus = "active" | "archived";
/** نوع محتوى المورد في المكتبة. */
export type AcademicResourceType =
  | "lecture"
  | "summary"
  | "reference"
  | "book"
  | "assignment"
  | "sample"
  | "other";

/**
 * نموذج عرض مورد المكتبة (صف `resources` + أسماء الآباء).
 * لا يحتوي رابطاً عاماً للملف: التنزيل عبر signed URL يُولَّد على الخادم.
 */
export interface AcademicResource {
  id: string;
  universityId: string;
  universityName: string;
  collegeId: string | null;
  collegeName: string | null;
  courseId: string | null;
  courseName: string | null;
  courseCode: string | null;
  offeringId: string | null;
  offeringLabel: string | null;
  /** وصف عربي مركّب لنطاق المورد (طرح، أو سلسلة أكاديمية، أو عموم الجامعة). */
  scopeSummary: string;
  title: string;
  description: string | null;
  resourceType: AcademicResourceType;
  fileName: string | null;
  mimeType: string | null;
  fileSize: number | null;
  status: AcademicResourceStatus;
  uploadedByName: string | null;
  createdAt: string;
  updatedAt: string;
}

/** أعداد مواد المكتبة (لإحصاءات لوحة الإدارة). */
export interface ResourcesOverview {
  total: number;
  active: number;
  archived: number;
}

/* ============================ الاختبارات والتقويم (المرحلة الرابعة — G) ============================ */

/** نوع الاختبار. */
export type AcademicExamType =
  | "midterm"
  | "final"
  | "quiz"
  | "practical"
  | "oral"
  | "other";
/** حالة الاختبار (إلغاء/أرشفة بدل الحذف). */
export type AcademicExamStatus = "scheduled" | "cancelled" | "modified" | "archived";

/**
 * نموذج عرض الاختبار (صف `exams` + بيانات الطرح/المقرر).
 * الجمهور الأكاديمي مُستنتَج من الطرح المرتبط (لا أبعاد مكرّرة على الاختبار).
 */
export interface AcademicExam {
  id: string;
  offeringId: string;
  offeringLabel: string;
  universityId: string;
  universityName: string;
  courseId: string;
  courseCode: string;
  courseName: string;
  examType: AcademicExamType;
  title: string | null;
  /** التسمية العربية للنوع — محسوبة على الخادم. */
  typeLabel: string;
  examDate: string;
  startTime: string | null;
  endTime: string | null;
  durationMinutes: number | null;
  location: string | null;
  status: AcademicExamStatus;
  notes: string | null;
  createdByName: string | null;
  createdAt: string;
  updatedAt: string;
}

/** أعداد الاختبارات (لإحصاءات لوحة الإدارة). */
export interface ExamsOverview {
  total: number;
  scheduled: number;
  upcoming: number;
  cancelled: number;
}

/**
 * تعارض محتمل بين اختبارين (تحذير غير حاجز).
 * يُحسب على الخادم من الصفوف المقروءة فقط، ولا يمنع الحفظ.
 */
export interface ExamConflict {
  firstId: string;
  secondId: string;
  /** وصف عربي للسبب (نفس الطرح / نفس المكان داخل الجامعة). */
  reason: string;
}

/** نوع حدث التقويم الأكاديمي. */
export type AcademicCalendarEventType =
  | "semester_start"
  | "semester_end"
  | "holiday"
  | "exam_period"
  | "registration"
  | "event"
  | "other";
/** حالة حدث التقويم. */
export type AcademicCalendarEventStatus = "draft" | "published" | "archived";

/** نموذج عرض حدث التقويم (صف `academic_calendar_events` + أسماء الآباء). */
export interface AcademicCalendarEvent {
  id: string;
  universityId: string;
  universityName: string;
  academicYearId: string | null;
  academicYearLabel: string | null;
  semesterId: string | null;
  semesterLabel: string | null;
  collegeId: string | null;
  collegeName: string | null;
  majorId: string | null;
  majorName: string | null;
  levelId: string | null;
  levelName: string | null;
  cohortId: string | null;
  cohortName: string | null;
  /** وصف عربي مركّب لنطاق الحدث (عموم الجامعة أو فئة محددة). */
  scopeSummary: string;
  title: string;
  description: string | null;
  eventType: AcademicCalendarEventType;
  /** التسمية العربية للنوع — محسوبة على الخادم. */
  typeLabel: string;
  startsAt: string;
  endsAt: string | null;
  allDay: boolean;
  status: AcademicCalendarEventStatus;
  publishedAt: string | null;
  createdByName: string | null;
  createdAt: string;
  updatedAt: string;
}

/** أعداد أحداث التقويم (لإحصاءات لوحة الإدارة). */
export interface CalendarOverview {
  total: number;
  published: number;
  drafts: number;
  upcoming: number;
}

/**
 * مدخل موحّد في التقويم: إمّا حدث تقويم منشور أو اختبار من مصدره الأساسي.
 * الاختبارات **لا تُكرَّر** في جدول التقويم؛ تُدمج هنا عند العرض فقط.
 */
export interface CalendarEntry {
  id: string;
  /** `event` أو `exam` — يحدد المصدر. */
  source: "event" | "exam";
  title: string;
  description: string | null;
  eventType: string;
  typeLabel: string;
  startsAt: string;
  endsAt: string | null;
  allDay: boolean;
  scopeSummary: string;
}
