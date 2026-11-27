/**
 * الأنواع المشتركة للمشروع.
 *
 * ملاحظة: هذه الأنواع تصف شكل البيانات في طبقة البيانات المحلية التجريبية.
 * صُممت لتطابق ما ستُعيده واجهات API مستقبلاً، بحيث يمكن استبدال
 * `src/data/mock` بمصدر حقيقي دون إعادة كتابة المكونات.
 */

/* ============================ الهوية والأدوار ============================ */

export type AccountStatus = "active" | "pending" | "suspended";

/* ============================ الهيكل الأكاديمي ============================ */

export interface University {
  id: string;
  name: string;
  shortName: string;
  /** نص مختصر يُستخدم كشعار نصي مؤقت بدل شعار رسومي */
  logoText: string;
  /**
   * اختياري: لا تُعرض في الواجهة إلا عند توفرها من مصدر موثوق.
   * المرجعية الحالية لم تُحدد هذه القيم، فلا تُخترع.
   */
  city?: string;
  establishedYear?: number;
}

export interface College {
  id: string;
  universityId: string;
  name: string;
  shortName: string;
}

/**
 * القسم اختياري في المرجعية. لا تُفترض أسماؤه النهائية.
 * التسميات المستخدمة هنا تجريبية وموسومة بوضوح.
 */
export interface Department {
  id: string;
  collegeId: string;
  name: string;
  isProvisional: true;
}

export interface Major {
  id: string;
  collegeId: string;
  departmentId?: string;
  name: string;
  degree: string;
}

export interface Level {
  id: string;
  name: string;
  order: number;
}

export interface Cohort {
  id: string;
  levelId: string;
  name: string;
  academicYear: string;
}

export interface Section {
  id: string;
  name: string;
  majorId: string;
  levelId: string;
  isProvisional: true;
}

/* ============================ الأشخاص ============================ */

export interface Student {
  id: string;
  fullName: string;
  email: string;
  studentNumber: string;
  universityId: string;
  collegeId: string;
  majorId: string;
  levelId: string;
  cohortId: string;
  sectionId?: string;
  status: AccountStatus;
  enrolledAt: string;
}

export interface DelegateScope {
  universityId: string;
  collegeId: string;
  majorId?: string;
  levelIds: string[];
}

export interface Delegate {
  id: string;
  fullName: string;
  email: string;
  scope: DelegateScope;
  status: AccountStatus;
  assignedAt: string;
  permissions: string[];
}

/* ============================ المحتوى الأكاديمي ============================ */

export type CourseColorKey = "primary" | "accent" | "info" | "warning" | "success";

export interface Course {
  id: string;
  code: string;
  title: string;
  instructor: string;
  credits: number;
  majorId: string;
  levelId: string;
  colorKey: CourseColorKey;
  description: string;
  /** نسبة الإنجاز التجريبية للعرض فقط */
  progress: number;
}

export type SessionType = "lecture" | "section" | "lab";

export interface ScheduleSlot {
  id: string;
  /** 0 = الأحد ... 6 = السبت */
  day: number;
  start: string;
  end: string;
  courseId: string;
  hall: string;
  type: SessionType;
}

export type AnnouncementCategory =
  | "academic"
  | "administrative"
  | "exams"
  | "events"
  | "general";

export type AnnouncementPriority = "normal" | "important" | "urgent";

export interface Announcement {
  id: string;
  title: string;
  body: string;
  category: AnnouncementCategory;
  priority: AnnouncementPriority;
  audience: string;
  author: string;
  publishedAt: string;
  pinned: boolean;
}

export type ExamType = "midterm" | "final" | "quiz" | "practical";
export type ExamStatus = "upcoming" | "today" | "completed";

export interface Exam {
  id: string;
  courseId: string;
  title: string;
  type: ExamType;
  date: string;
  start: string;
  durationMinutes: number;
  hall: string;
  status: ExamStatus;
}

export type ResourceType = "lecture" | "document" | "video" | "link";

export interface ResourceItem {
  id: string;
  title: string;
  description: string;
  type: ResourceType;
  courseId: string;
  sizeLabel: string;
  uploadedAt: string;
  uploadedBy: string;
  downloads: number;
}

export type AcademicEventType =
  | "registration"
  | "holiday"
  | "exam"
  | "lecture"
  | "deadline";

export interface AcademicEvent {
  id: string;
  title: string;
  description: string;
  start: string;
  end?: string;
  type: AcademicEventType;
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  kind: AnnouncementCategory;
}

/* ============================ الإدارة ============================ */

export interface Permission {
  key: string;
  label: string;
  group: string;
}

export interface RoleDefinition {
  id: string;
  name: string;
  description: string;
  scopeLabel: string;
  permissions: string[];
  isSystem: boolean;
}

export interface StatItem {
  id: string;
  label: string;
  value: string;
  hint?: string;
  trend?: { direction: "up" | "down" | "flat"; label: string };
}

/* ============================ مساعدة ============================ */

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}
