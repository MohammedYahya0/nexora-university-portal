"use server";

/**
 * إجراءات إدارة الهيكل الأكاديمي (Server Actions) — المرحلة الثالثة.
 *
 * المبدأ الأمني:
 * - لا نعتمد على الوسيط (`proxy`) ولا على إخفاء الأزرار. كل إجراء يتحقق بنفسه
 *   من الجلسة والدور والصلاحية، والتفويض النهائي يبقى لـRLS في قاعدة البيانات.
 * - تُصدَّر **ثلاثة إجراءات فقط** (إنشاء/تعديل/أرشفة) وتُوجَّه إلى الكيان عبر
 *   **قائمة سماح على الخادم** (`ENTITIES`)، فلا يُوثق بمفتاح الكيان القادم من
 *   العميل بحد ذاته.
 * - عند التعديل/الأرشفة يُقرأ السجل الحالي أولاً من القاعدة، وتُؤخذ معرّفات
 *   الآباء (الجامعة/الكلية/التخصص/المستوى/الدفعة/السنة) منه، لا من العميل.
 * - الأرشفة تغيير حالة (`status = 'archived'`) وليست حذفاً؛ لا توجد سياسة
 *   DELETE على أي جدول في هذه المرحلة.
 * - تُسجَّل كل عملية ناجحة في `audit_logs` عبر RPC آمنة، والمنفذ يُؤخذ من
 *   `auth.uid()` داخل القاعدة.
 */

import { revalidatePath } from "next/cache";
import { getCurrentUser, getViewerContext } from "@/lib/auth";
import {
  hasPermission,
  isSystemAdmin,
  type PermissionKey,
} from "@/lib/permissions";
import {
  asJson,
  getAcademicClient,
  writeAuditLog,
  type TypedClient,
} from "@/lib/data/academic";
import type { AcademicActionResult, AcademicEntity } from "@/types/academic";
import {
  validateAcademicYearInput,
  validateCohortInput,
  validateCollegeInput,
  validateDepartmentInput,
  validateLevelInput,
  validateMajorInput,
  validateSectionInput,
  validateSemesterInput,
  validateUniversityInput,
} from "@/lib/validation/academic";
import {
  validateCourseInput,
  validateCourseOfferingInput,
} from "@/lib/validation/courses";
import {
  validateLectureInput,
  validateScheduleInput,
} from "@/lib/validation/schedules";
import { validateAnnouncementInput } from "@/lib/validation/announcements";
import { validateExamInput } from "@/lib/validation/exams";
import { validateCalendarEventInput } from "@/lib/validation/calendar";
import { dispatchNotificationEvents } from "@/features/notifications/server/notification-events";
import type { NotificationSourceType } from "@/types/database";

/* ============================ أنواع داخلية ============================ */

type FieldValues = Record<string, string>;
type Payload = Record<string, unknown>;

interface DbError {
  message: string;
  code?: string;
}

interface DbSingle<T> {
  data: T | null;
  error: DbError | null;
}

/** واجهة بنيوية مبسّطة للوصول إلى الجدول باسم متغيّر بلا `any`. */
interface GenericTable {
  insert(values: Payload): {
    select(columns: string): { single(): Promise<DbSingle<{ id: string }>> };
  };
  update(values: Payload): {
    eq(
      column: string,
      value: string,
    ): { select(columns: string): { single(): Promise<DbSingle<{ id: string }>> } };
  };
  select(columns: string): {
    eq(column: string, value: string): { maybeSingle(): Promise<DbSingle<Payload>> };
  };
}

type BuildResult =
  | { ok: true; payload: Payload; universityId?: string | null }
  | { ok: false; errors: Record<string, string> };

interface EntitySpec {
  /** اسم الجدول في `public` (قيمة ثابتة داخلية، ليست من العميل). */
  table: string;
  /** مسار صفحة الإدارة التي يُعاد التحقق منها بعد النجاح. */
  path: string;
  /** نوع السجل في سجل التدقيق. */
  entityType: string;
  /** الاسم العربي المفرد للرسائل. */
  label: string;
  /** الجامعات فقط تتطلب مدير نظام. */
  systemAdminOnly: boolean;
  /**
   * صلاحية مخصّصة للكيان (إن وُجدت) تُستخدم لكل الإجراءات بدل صلاحيات
   * `academic.*`. مثال: المقررات والطرح تستخدم `courses.manage`.
   */
  permission?: PermissionKey;
  create(client: TypedClient, values: FieldValues): Promise<BuildResult>;
  update(
    client: TypedClient,
    values: FieldValues,
    existing: Payload,
  ): Promise<BuildResult>;
}

/* ============================ أدوات مساعدة ============================ */

const RECORD_STATUSES = ["active", "inactive", "archived"] as const;
const COHORT_STATUSES = ["active", "closed", "archived"] as const;
const PERIOD_STATUSES = ["planned", "open", "closed", "archived"] as const;
const SCHEDULE_STATUSES = ["scheduled", "cancelled", "modified", "archived"] as const;

const ENTITY_KEYS = [
  "university",
  "college",
  "department",
  "major",
  "level",
  "cohort",
  "section",
  "academic_year",
  "semester",
  "course",
  "course_offering",
  "schedule",
  "lecture",
  "announcement",
  "exam",
  "calendar_event",
] as const satisfies readonly AcademicEntity[];

function isAcademicEntity(value: string): value is AcademicEntity {
  return (ENTITY_KEYS as readonly string[]).includes(value);
}

/** يحوّل كائن الأخطاء إلى خريطة نصية نظيفة. */
function fieldErrorsOf(errors: object): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(errors)) {
    if (typeof value === "string" && value.length > 0) out[key] = value;
  }
  return out;
}

/** يُبقي القيم النصية فقط (يحمي من مدخلات غير متوقعة). */
function cleanValues(input: unknown): FieldValues {
  if (!input || typeof input !== "object") return {};
  const out: FieldValues = {};
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (typeof value === "string") out[key] = value;
    else if (typeof value === "number") out[key] = String(value);
  }
  return out;
}

/** حالة مسموحة عند الإنشاء (مع قيمة افتراضية آمنة). */
function createStatus(
  values: FieldValues,
  allowed: readonly string[],
  fallback: string,
): string {
  const raw = (values.status ?? "").trim();
  return allowed.includes(raw) ? raw : fallback;
}

/** حالة اختيارية عند التعديل: تُغفَل إن لم تكن صالحة حتى لا تُعاد للافتراضي. */
function optionalStatus(
  values: FieldValues,
  allowed: readonly string[],
): string | undefined {
  const raw = (values.status ?? "").trim();
  return allowed.includes(raw) ? raw : undefined;
}

function withStatus(payload: Payload, status: string | undefined): Payload {
  if (status) payload.status = status;
  return payload;
}

/** عميل جدول باسم متغيّر (بلا `any`). */
function tableOf(client: TypedClient, name: string): GenericTable {
  const generic = client as unknown as { from(relation: string): unknown };
  return generic.from(name) as GenericTable;
}

/** يتحقق أن القسم يتبع الكلية نفسها (اتساق الهيكل). */
async function departmentCollegeError(
  client: TypedClient,
  collegeId: string,
  departmentId: string,
): Promise<string | null> {
  const { data, error } = await client
    .from("departments")
    .select("college_id")
    .eq("id", departmentId)
    .maybeSingle();
  if (error) return "تعذّر التحقق من القسم المحدد.";
  if (!data) return "القسم المحدد غير موجود أو خارج نطاقك.";
  if (data.college_id !== collegeId) return "القسم المختار لا يتبع الكلية نفسها.";
  return null;
}

/** يتحقق أن الكلية تتبع الجامعة نفسها (اتساق نطاق المقرر). */
async function collegeUniversityError(
  client: TypedClient,
  universityId: string,
  collegeId: string,
): Promise<string | null> {
  const { data, error } = await client
    .from("colleges")
    .select("university_id")
    .eq("id", collegeId)
    .maybeSingle();
  if (error) return "تعذّر التحقق من الكلية المحددة.";
  if (!data) return "الكلية المحددة غير موجودة أو خارج نطاقك.";
  if (data.university_id !== universityId) return "الكلية المختارة لا تتبع الجامعة نفسها.";
  return null;
}

/**
 * يبني حمولة الطرح مع اشتقاق الجامعة من المقرر والكلية من التخصص (لا تُقبل من
 * العميل)، والتحقق من اتساق السلسلة الأكاديمية قبل الإرسال. القاعدة تفرض الاتساق
 * أيضاً بمفاتيح مركّبة؛ هذا التحقق لرسائل أوضح ولتقليل أخطاء FK الغامضة.
 */
async function buildOfferingPayload(
  client: TypedClient,
  values: FieldValues,
  courseIdOverride?: string,
): Promise<BuildResult> {
  const result = validateCourseOfferingInput({
    courseId: courseIdOverride ?? values.courseId ?? "",
    majorId: values.majorId ?? "",
    levelId: values.levelId ?? "",
    cohortId: values.cohortId ?? null,
    sectionId: values.sectionId ?? null,
    academicYearId: values.academicYearId ?? "",
    semesterId: values.semesterId ?? "",
    instructorName: values.instructorName ?? null,
  });
  if (!result.ok) return { ok: false, errors: fieldErrorsOf(result.errors) };
  const v = result.value;

  const [course, major, level, year, semester] = await Promise.all([
    client.from("courses").select("university_id").eq("id", v.courseId).maybeSingle(),
    client.from("majors").select("college_id").eq("id", v.majorId).maybeSingle(),
    client.from("levels").select("major_id").eq("id", v.levelId).maybeSingle(),
    client.from("academic_years").select("university_id").eq("id", v.academicYearId).maybeSingle(),
    client.from("semesters").select("academic_year_id").eq("id", v.semesterId).maybeSingle(),
  ]);

  if (course.error) return { ok: false, errors: { courseId: "تعذّر التحقق من المقرر." } };
  if (!course.data) return { ok: false, errors: { courseId: "المقرر غير موجود أو خارج نطاقك." } };
  if (major.error) return { ok: false, errors: { majorId: "تعذّر التحقق من التخصص." } };
  if (!major.data) return { ok: false, errors: { majorId: "التخصص غير موجود أو خارج نطاقك." } };
  if (!level.data || level.data.major_id !== v.majorId) {
    return { ok: false, errors: { levelId: "المستوى المختار لا يتبع التخصص." } };
  }
  if (!year.data || year.data.university_id !== course.data.university_id) {
    return { ok: false, errors: { academicYearId: "السنة الأكاديمية لا تتبع جامعة المقرر." } };
  }
  if (!semester.data || semester.data.academic_year_id !== v.academicYearId) {
    return { ok: false, errors: { semesterId: "الفصل الدراسي لا يتبع السنة المختارة." } };
  }

  const collegeId = major.data.college_id;
  const [college, cohort, section] = await Promise.all([
    client.from("colleges").select("university_id").eq("id", collegeId).maybeSingle(),
    v.cohortId
      ? client.from("cohorts").select("level_id").eq("id", v.cohortId).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    v.sectionId
      ? client.from("sections").select("cohort_id").eq("id", v.sectionId).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  if (!college.data || college.data.university_id !== course.data.university_id) {
    return { ok: false, errors: { majorId: "التخصص المختار لا يتبع جامعة المقرر." } };
  }
  if (v.cohortId && (!cohort.data || cohort.data.level_id !== v.levelId)) {
    return { ok: false, errors: { cohortId: "الدفعة المختارة لا تتبع المستوى." } };
  }
  if (v.sectionId) {
    if (!v.cohortId) {
      return { ok: false, errors: { sectionId: "اختر الدفعة قبل الشعبة." } };
    }
    if (!section.data || section.data.cohort_id !== v.cohortId) {
      return { ok: false, errors: { sectionId: "الشعبة المختارة لا تتبع الدفعة." } };
    }
  }

  return {
    ok: true,
    payload: {
      course_id: v.courseId,
      university_id: course.data.university_id,
      college_id: collegeId,
      major_id: v.majorId,
      level_id: v.levelId,
      cohort_id: v.cohortId,
      section_id: v.sectionId,
      academic_year_id: v.academicYearId,
      semester_id: v.semesterId,
      instructor_name: v.instructorName,
    },
  };
}

/** يعيد معرّف جامعة الطرح (لسجل التدقيق) أو `null` إن لم يُقرأ. */
async function offeringUniversityId(
  client: TypedClient,
  offeringId: string,
): Promise<string | null> {
  const { data } = await client
    .from("course_offerings")
    .select("university_id")
    .eq("id", offeringId)
    .maybeSingle();
  return data?.university_id ?? null;
}

/** يتحقق أن الحصة المختارة تتبع الطرح نفسه (اتساق المحاضرة). */
async function lectureScheduleError(
  client: TypedClient,
  offeringId: string,
  scheduleId: string,
): Promise<string | null> {
  const { data, error } = await client
    .from("schedules")
    .select("offering_id")
    .eq("id", scheduleId)
    .maybeSingle();
  if (error) return "تعذّر التحقق من الحصة المحددة.";
  if (!data) return "الحصة المحددة غير موجودة أو خارج نطاقك.";
  if (data.offering_id !== offeringId) return "الحصة المختارة لا تتبع الطرح نفسه.";
  return null;
}

/** ترجمة أخطاء PostgreSQL الشائعة إلى رسائل عربية واضحة. */
function dbError(error: DbError): AcademicActionResult {
  switch (error.code) {
    case "23505":
      return { status: "error", message: "يوجد سجل مطابق بنفس القيم الفريدة (تكرار)." };
    case "23503":
      return {
        status: "error",
        message: "مرجع غير صالح: تأكّد من وجود العنصر الأب وضمن نطاقك.",
      };
    case "23514":
      return { status: "error", message: "قيمة غير مسموح بها وفق قيود قاعدة البيانات." };
    case "23P01":
      return { status: "error", message: "تداخل في النطاق الزمني مع سجل آخر." };
    case "42501":
      return { status: "error", message: "غير مصرّح بتنفيذ هذه العملية على هذا السجل." };
    default:
      return { status: "error", message: "تعذّر حفظ التغييرات. حاول مرة أخرى." };
  }
}

/* ============================ كتالوج الكيانات ============================ */

const ENTITIES: Record<AcademicEntity, EntitySpec> = {
  university: {
    table: "universities",
    path: "/admin/universities",
    entityType: "university",
    label: "جامعة",
    systemAdminOnly: true,
    async create(_client, values) {
      const result = validateUniversityInput({
        name: values.name ?? "",
        code: values.code ?? "",
      });
      if (!result.ok) return { ok: false, errors: fieldErrorsOf(result.errors) };
      return {
        ok: true,
        payload: {
          name: result.value.name,
          code: result.value.code,
          status: createStatus(values, RECORD_STATUSES, "active"),
        },
      };
    },
    async update(_client, values) {
      const result = validateUniversityInput({
        name: values.name ?? "",
        code: values.code ?? "",
      });
      if (!result.ok) return { ok: false, errors: fieldErrorsOf(result.errors) };
      return {
        ok: true,
        payload: withStatus(
          { name: result.value.name, code: result.value.code },
          optionalStatus(values, RECORD_STATUSES),
        ),
      };
    },
  },

  college: {
    table: "colleges",
    path: "/admin/colleges",
    entityType: "college",
    label: "كلية",
    systemAdminOnly: false,
    async create(_client, values) {
      const result = validateCollegeInput({
        universityId: values.universityId ?? "",
        name: values.name ?? "",
        code: values.code ?? "",
      });
      if (!result.ok) return { ok: false, errors: fieldErrorsOf(result.errors) };
      return {
        ok: true,
        payload: {
          university_id: result.value.universityId,
          name: result.value.name,
          code: result.value.code,
          status: createStatus(values, RECORD_STATUSES, "active"),
        },
      };
    },
    async update(_client, values, existing) {
      const result = validateCollegeInput({
        universityId: String(existing.university_id ?? ""),
        name: values.name ?? "",
        code: values.code ?? "",
      });
      if (!result.ok) return { ok: false, errors: fieldErrorsOf(result.errors) };
      return {
        ok: true,
        payload: withStatus(
          { name: result.value.name, code: result.value.code },
          optionalStatus(values, RECORD_STATUSES),
        ),
      };
    },
  },

  department: {
    table: "departments",
    path: "/admin/departments",
    entityType: "department",
    label: "قسم",
    systemAdminOnly: false,
    async create(_client, values) {
      const result = validateDepartmentInput({
        collegeId: values.collegeId ?? "",
        name: values.name ?? "",
        code: values.code ?? "",
      });
      if (!result.ok) return { ok: false, errors: fieldErrorsOf(result.errors) };
      return {
        ok: true,
        payload: {
          college_id: result.value.collegeId,
          name: result.value.name,
          code: result.value.code,
          status: createStatus(values, RECORD_STATUSES, "active"),
        },
      };
    },
    async update(_client, values, existing) {
      const result = validateDepartmentInput({
        collegeId: String(existing.college_id ?? ""),
        name: values.name ?? "",
        code: values.code ?? "",
      });
      if (!result.ok) return { ok: false, errors: fieldErrorsOf(result.errors) };
      return {
        ok: true,
        payload: withStatus(
          { name: result.value.name, code: result.value.code },
          optionalStatus(values, RECORD_STATUSES),
        ),
      };
    },
  },

  major: {
    table: "majors",
    path: "/admin/majors",
    entityType: "major",
    label: "تخصص",
    systemAdminOnly: false,
    async create(client, values) {
      const result = validateMajorInput({
        collegeId: values.collegeId ?? "",
        departmentId: values.departmentId ?? null,
        name: values.name ?? "",
        code: values.code ?? "",
      });
      if (!result.ok) return { ok: false, errors: fieldErrorsOf(result.errors) };
      if (result.value.departmentId) {
        const message = await departmentCollegeError(
          client,
          result.value.collegeId,
          result.value.departmentId,
        );
        if (message) return { ok: false, errors: { departmentId: message } };
      }
      return {
        ok: true,
        payload: {
          college_id: result.value.collegeId,
          department_id: result.value.departmentId,
          name: result.value.name,
          code: result.value.code,
          status: createStatus(values, RECORD_STATUSES, "active"),
        },
      };
    },
    async update(client, values, existing) {
      const collegeId = String(existing.college_id ?? "");
      const result = validateMajorInput({
        collegeId,
        departmentId: values.departmentId ?? null,
        name: values.name ?? "",
        code: values.code ?? "",
      });
      if (!result.ok) return { ok: false, errors: fieldErrorsOf(result.errors) };
      if (result.value.departmentId) {
        const message = await departmentCollegeError(
          client,
          collegeId,
          result.value.departmentId,
        );
        if (message) return { ok: false, errors: { departmentId: message } };
      }
      return {
        ok: true,
        payload: withStatus(
          {
            department_id: result.value.departmentId,
            name: result.value.name,
            code: result.value.code,
          },
          optionalStatus(values, RECORD_STATUSES),
        ),
      };
    },
  },

  level: {
    table: "levels",
    path: "/admin/levels",
    entityType: "level",
    label: "مستوى",
    systemAdminOnly: false,
    async create(_client, values) {
      const result = validateLevelInput({
        majorId: values.majorId ?? "",
        ordinal: Number(values.ordinal ?? ""),
        name: values.name ?? "",
      });
      if (!result.ok) return { ok: false, errors: fieldErrorsOf(result.errors) };
      return {
        ok: true,
        payload: {
          major_id: result.value.majorId,
          ordinal: result.value.ordinal,
          name: result.value.name,
          status: createStatus(values, RECORD_STATUSES, "active"),
        },
      };
    },
    async update(_client, values, existing) {
      const result = validateLevelInput({
        majorId: String(existing.major_id ?? ""),
        ordinal: Number(values.ordinal ?? ""),
        name: values.name ?? "",
      });
      if (!result.ok) return { ok: false, errors: fieldErrorsOf(result.errors) };
      return {
        ok: true,
        payload: withStatus(
          { ordinal: result.value.ordinal, name: result.value.name },
          optionalStatus(values, RECORD_STATUSES),
        ),
      };
    },
  },

  cohort: {
    table: "cohorts",
    path: "/admin/cohorts",
    entityType: "cohort",
    label: "دفعة",
    systemAdminOnly: false,
    async create(_client, values) {
      const result = validateCohortInput({
        levelId: values.levelId ?? "",
        name: values.name ?? "",
      });
      if (!result.ok) return { ok: false, errors: fieldErrorsOf(result.errors) };
      return {
        ok: true,
        payload: {
          level_id: result.value.levelId,
          name: result.value.name,
          status: createStatus(values, COHORT_STATUSES, "active"),
        },
      };
    },
    async update(_client, values, existing) {
      const result = validateCohortInput({
        levelId: String(existing.level_id ?? ""),
        name: values.name ?? "",
      });
      if (!result.ok) return { ok: false, errors: fieldErrorsOf(result.errors) };
      return {
        ok: true,
        payload: withStatus(
          { name: result.value.name },
          optionalStatus(values, COHORT_STATUSES),
        ),
      };
    },
  },

  section: {
    table: "sections",
    path: "/admin/sections",
    entityType: "section",
    label: "شعبة",
    systemAdminOnly: false,
    async create(_client, values) {
      const result = validateSectionInput({
        cohortId: values.cohortId ?? "",
        code: values.code ?? "",
      });
      if (!result.ok) return { ok: false, errors: fieldErrorsOf(result.errors) };
      return {
        ok: true,
        payload: {
          cohort_id: result.value.cohortId,
          code: result.value.code,
          status: createStatus(values, RECORD_STATUSES, "active"),
        },
      };
    },
    async update(_client, values, existing) {
      const result = validateSectionInput({
        cohortId: String(existing.cohort_id ?? ""),
        code: values.code ?? "",
      });
      if (!result.ok) return { ok: false, errors: fieldErrorsOf(result.errors) };
      return {
        ok: true,
        payload: withStatus(
          { code: result.value.code },
          optionalStatus(values, RECORD_STATUSES),
        ),
      };
    },
  },

  academic_year: {
    table: "academic_years",
    path: "/admin/academic-years",
    entityType: "academic_year",
    label: "سنة أكاديمية",
    systemAdminOnly: false,
    async create(_client, values) {
      const result = validateAcademicYearInput({
        universityId: values.universityId ?? "",
        label: values.label ?? "",
        startDate: values.startDate ?? "",
        endDate: values.endDate ?? "",
      });
      if (!result.ok) return { ok: false, errors: fieldErrorsOf(result.errors) };
      return {
        ok: true,
        payload: {
          university_id: result.value.universityId,
          label: result.value.label,
          start_date: result.value.startDate,
          end_date: result.value.endDate,
          status: createStatus(values, PERIOD_STATUSES, "planned"),
        },
      };
    },
    async update(_client, values, existing) {
      const result = validateAcademicYearInput({
        universityId: String(existing.university_id ?? ""),
        label: values.label ?? "",
        startDate: values.startDate ?? "",
        endDate: values.endDate ?? "",
      });
      if (!result.ok) return { ok: false, errors: fieldErrorsOf(result.errors) };
      return {
        ok: true,
        payload: withStatus(
          {
            label: result.value.label,
            start_date: result.value.startDate,
            end_date: result.value.endDate,
          },
          optionalStatus(values, PERIOD_STATUSES),
        ),
      };
    },
  },

  semester: {
    table: "semesters",
    path: "/admin/semesters",
    entityType: "semester",
    label: "فصل دراسي",
    systemAdminOnly: false,
    async create(_client, values) {
      const result = validateSemesterInput({
        academicYearId: values.academicYearId ?? "",
        label: values.label ?? "",
        startDate: values.startDate ?? "",
        endDate: values.endDate ?? "",
      });
      if (!result.ok) return { ok: false, errors: fieldErrorsOf(result.errors) };
      return {
        ok: true,
        payload: {
          academic_year_id: result.value.academicYearId,
          label: result.value.label,
          start_date: result.value.startDate,
          end_date: result.value.endDate,
          status: createStatus(values, PERIOD_STATUSES, "planned"),
        },
      };
    },
    async update(_client, values, existing) {
      const result = validateSemesterInput({
        academicYearId: String(existing.academic_year_id ?? ""),
        label: values.label ?? "",
        startDate: values.startDate ?? "",
        endDate: values.endDate ?? "",
      });
      if (!result.ok) return { ok: false, errors: fieldErrorsOf(result.errors) };
      return {
        ok: true,
        payload: withStatus(
          {
            label: result.value.label,
            start_date: result.value.startDate,
            end_date: result.value.endDate,
          },
          optionalStatus(values, PERIOD_STATUSES),
        ),
      };
    },
  },

  course: {
    table: "courses",
    path: "/admin/courses",
    entityType: "course",
    label: "مقرر",
    systemAdminOnly: false,
    permission: "courses.manage",
    async create(client, values) {
      const result = validateCourseInput({
        universityId: values.universityId ?? "",
        collegeId: values.collegeId ?? null,
        code: values.code ?? "",
        nameAr: values.nameAr ?? "",
        nameEn: values.nameEn ?? null,
        description: values.description ?? null,
        creditHours: values.creditHours ?? null,
      });
      if (!result.ok) return { ok: false, errors: fieldErrorsOf(result.errors) };
      if (result.value.collegeId) {
        const message = await collegeUniversityError(
          client,
          result.value.universityId,
          result.value.collegeId,
        );
        if (message) return { ok: false, errors: { collegeId: message } };
      }
      return {
        ok: true,
        payload: {
          university_id: result.value.universityId,
          college_id: result.value.collegeId,
          code: result.value.code,
          name_ar: result.value.nameAr,
          name_en: result.value.nameEn,
          description: result.value.description,
          credit_hours: result.value.creditHours,
          status: createStatus(values, RECORD_STATUSES, "active"),
        },
      };
    },
    async update(client, values, existing) {
      const universityId = String(existing.university_id ?? "");
      const result = validateCourseInput({
        universityId,
        collegeId: values.collegeId ?? null,
        code: values.code ?? "",
        nameAr: values.nameAr ?? "",
        nameEn: values.nameEn ?? null,
        description: values.description ?? null,
        creditHours: values.creditHours ?? null,
      });
      if (!result.ok) return { ok: false, errors: fieldErrorsOf(result.errors) };
      if (result.value.collegeId) {
        const message = await collegeUniversityError(
          client,
          universityId,
          result.value.collegeId,
        );
        if (message) return { ok: false, errors: { collegeId: message } };
      }
      return {
        ok: true,
        payload: withStatus(
          {
            college_id: result.value.collegeId,
            code: result.value.code,
            name_ar: result.value.nameAr,
            name_en: result.value.nameEn,
            description: result.value.description,
            credit_hours: result.value.creditHours,
          },
          optionalStatus(values, RECORD_STATUSES),
        ),
      };
    },
  },

  course_offering: {
    table: "course_offerings",
    path: "/admin/course-offerings",
    entityType: "course_offering",
    label: "طرح",
    systemAdminOnly: false,
    permission: "courses.manage",
    async create(client, values) {
      const built = await buildOfferingPayload(client, values);
      if (!built.ok) return built;
      return {
        ok: true,
        payload: {
          ...built.payload,
          status: createStatus(values, RECORD_STATUSES, "active"),
        },
      };
    },
    async update(client, values, existing) {
      const courseId = String(existing.course_id ?? "");
      if (!courseId) {
        return { ok: false, errors: { courseId: "تعذّر تحديد المقرر." } };
      }
      const built = await buildOfferingPayload(client, values, courseId);
      if (!built.ok) return built;
      return {
        ok: true,
        payload: withStatus(built.payload, optionalStatus(values, RECORD_STATUSES)),
      };
    },
  },

  schedule: {
    table: "schedules",
    path: "/admin/schedules",
    entityType: "schedule",
    label: "حصة",
    systemAdminOnly: false,
    permission: "schedules.manage",
    async create(client, values) {
      const result = validateScheduleInput({
        offeringId: values.offeringId ?? "",
        dayOfWeek: values.dayOfWeek ?? "",
        startTime: values.startTime ?? "",
        endTime: values.endTime ?? "",
        room: values.room ?? null,
        sessionType: values.sessionType ?? null,
      });
      if (!result.ok) return { ok: false, errors: fieldErrorsOf(result.errors) };
      const universityId = await offeringUniversityId(client, result.value.offeringId);
      if (!universityId) {
        return { ok: false, errors: { offeringId: "الطرح غير موجود أو خارج نطاقك." } };
      }
      return {
        ok: true,
        universityId,
        payload: {
          offering_id: result.value.offeringId,
          day_of_week: result.value.dayOfWeek,
          start_time: result.value.startTime,
          end_time: result.value.endTime,
          room: result.value.room,
          session_type: result.value.sessionType,
          status: createStatus(values, SCHEDULE_STATUSES, "scheduled"),
        },
      };
    },
    async update(client, values, existing) {
      // الطرح ثابت عند التعديل (لا يُنقل بين الطروحات).
      const offeringId = String(existing.offering_id ?? "");
      if (!offeringId) return { ok: false, errors: { offeringId: "تعذّر تحديد الطرح." } };
      const result = validateScheduleInput({
        offeringId,
        dayOfWeek: values.dayOfWeek ?? "",
        startTime: values.startTime ?? "",
        endTime: values.endTime ?? "",
        room: values.room ?? null,
        sessionType: values.sessionType ?? null,
      });
      if (!result.ok) return { ok: false, errors: fieldErrorsOf(result.errors) };
      const universityId = await offeringUniversityId(client, offeringId);
      return {
        ok: true,
        universityId,
        payload: withStatus(
          {
            day_of_week: result.value.dayOfWeek,
            start_time: result.value.startTime,
            end_time: result.value.endTime,
            room: result.value.room,
            session_type: result.value.sessionType,
          },
          optionalStatus(values, SCHEDULE_STATUSES),
        ),
      };
    },
  },

  lecture: {
    table: "lectures",
    path: "/admin/lectures",
    entityType: "lecture",
    label: "محاضرة",
    systemAdminOnly: false,
    permission: "schedules.manage",
    async create(client, values) {
      const result = validateLectureInput({
        offeringId: values.offeringId ?? "",
        scheduleId: values.scheduleId ?? null,
        lectureDate: values.lectureDate ?? "",
        startTime: values.startTime ?? null,
        endTime: values.endTime ?? null,
        room: values.room ?? null,
        topic: values.topic ?? null,
        notes: values.notes ?? null,
      });
      if (!result.ok) return { ok: false, errors: fieldErrorsOf(result.errors) };
      const v = result.value;
      const universityId = await offeringUniversityId(client, v.offeringId);
      if (!universityId) {
        return { ok: false, errors: { offeringId: "الطرح غير موجود أو خارج نطاقك." } };
      }
      if (v.scheduleId) {
        const message = await lectureScheduleError(client, v.offeringId, v.scheduleId);
        if (message) return { ok: false, errors: { scheduleId: message } };
      }
      return {
        ok: true,
        universityId,
        payload: {
          offering_id: v.offeringId,
          schedule_id: v.scheduleId,
          lecture_date: v.lectureDate,
          start_time: v.startTime,
          end_time: v.endTime,
          room: v.room,
          topic: v.topic,
          status: createStatus(values, SCHEDULE_STATUSES, "scheduled"),
          notes: v.notes,
        },
      };
    },
    async update(client, values, existing) {
      // الطرح ثابت عند التعديل (لا تُنقل المحاضرة بين الطروحات).
      const offeringId = String(existing.offering_id ?? "");
      if (!offeringId) return { ok: false, errors: { offeringId: "تعذّر تحديد الطرح." } };
      const result = validateLectureInput({
        offeringId,
        scheduleId: values.scheduleId ?? null,
        lectureDate: values.lectureDate ?? "",
        startTime: values.startTime ?? null,
        endTime: values.endTime ?? null,
        room: values.room ?? null,
        topic: values.topic ?? null,
        notes: values.notes ?? null,
      });
      if (!result.ok) return { ok: false, errors: fieldErrorsOf(result.errors) };
      const v = result.value;
      if (v.scheduleId) {
        const message = await lectureScheduleError(client, offeringId, v.scheduleId);
        if (message) return { ok: false, errors: { scheduleId: message } };
      }
      const universityId = await offeringUniversityId(client, offeringId);
      return {
        ok: true,
        universityId,
        payload: withStatus(
          {
            schedule_id: v.scheduleId,
            lecture_date: v.lectureDate,
            start_time: v.startTime,
            end_time: v.endTime,
            room: v.room,
            topic: v.topic,
            notes: v.notes,
          },
          optionalStatus(values, SCHEDULE_STATUSES),
        ),
      };
    },
  },

  announcement: {
    table: "announcements",
    path: "/admin/announcements",
    entityType: "announcement",
    label: "إعلان",
    systemAdminOnly: false,
    permission: "announcements.manage",
    async create(_client, values) {
      const result = validateAnnouncementInput({
        universityId: values.universityId ?? "",
        title: values.title ?? "",
        body: values.body ?? "",
        priority: values.priority ?? null,
        audienceScope: values.audienceScope ?? null,
        startsAt: values.startsAt ?? null,
        endsAt: values.endsAt ?? null,
      });
      if (!result.ok) return { ok: false, errors: fieldErrorsOf(result.errors) };

      // المنشئ يُؤخذ من الجلسة (لا من العميل). ضروري كي يرى المنشئ مسودّته
      // الموجّهة قبل إضافة أي جمهور: سياسة `announcement_manageable` تسمح
      // للمنشئ بإدارة سجله حتى لو لم يكن نطاقه يغطي الجامعة.
      const user = await getCurrentUser();

      return {
        ok: true,
        payload: {
          university_id: result.value.universityId,
          title: result.value.title,
          body: result.value.body,
          priority: result.value.priority,
          audience_scope: result.value.audienceScope,
          starts_at: result.value.startsAt,
          ends_at: result.value.endsAt,
          // يُنشأ دائماً كمسودة؛ النشر إجراء صريح بصلاحية announcements.publish.
          status: "draft",
          created_by: user?.id ?? null,
        },
      };
    },
    async update(_client, values, existing) {
      const result = validateAnnouncementInput({
        universityId: String(existing.university_id ?? ""),
        title: values.title ?? "",
        body: values.body ?? "",
        priority: values.priority ?? null,
        audienceScope: values.audienceScope ?? null,
        startsAt: values.startsAt ?? null,
        endsAt: values.endsAt ?? null,
      });
      if (!result.ok) return { ok: false, errors: fieldErrorsOf(result.errors) };
      // الجامعة ثابتة عند التعديل، والحالة لا تُعدَّل من النموذج (النشر/الأرشفة
      // إجراءان صريحان منفصلان).
      return {
        ok: true,
        payload: {
          title: result.value.title,
          body: result.value.body,
          priority: result.value.priority,
          audience_scope: result.value.audienceScope,
          starts_at: result.value.startsAt,
          ends_at: result.value.endsAt,
        },
      };
    },
  },

  exam: {
    table: "exams",
    path: "/admin/exams",
    entityType: "exam",
    label: "اختبار",
    systemAdminOnly: false,
    permission: "exams.manage",
    async create(client, values) {
      const result = validateExamInput({
        offeringId: values.offeringId ?? "",
        examType: values.examType ?? null,
        title: values.title ?? null,
        examDate: values.examDate ?? "",
        startTime: values.startTime ?? null,
        endTime: values.endTime ?? null,
        durationMinutes: values.durationMinutes ?? null,
        location: values.location ?? null,
        status: values.status ?? null,
        notes: values.notes ?? null,
      });
      if (!result.ok) return { ok: false, errors: fieldErrorsOf(result.errors) };

      // الجامعة (لسجل التدقيق) والجمهور الأكاديمي يُشتقّان من الطرح، لا من العميل.
      const universityId = await offeringUniversityId(client, result.value.offeringId);
      if (!universityId) {
        return { ok: false, errors: { offeringId: "الطرح غير موجود أو خارج نطاقك." } };
      }
      const user = await getCurrentUser();

      return {
        ok: true,
        universityId,
        payload: {
          offering_id: result.value.offeringId,
          exam_type: result.value.examType,
          title: result.value.title,
          exam_date: result.value.examDate,
          start_time: result.value.startTime,
          end_time: result.value.endTime,
          duration_minutes: result.value.durationMinutes,
          location: result.value.location,
          // يُنشأ مجدولاً؛ الإلغاء إجراء صريح منفصل بصلاحية exams.manage.
          status: "scheduled",
          notes: result.value.notes,
          created_by: user?.id ?? null,
        },
      };
    },
    async update(client, values, existing) {
      // الطرح ثابت عند التعديل (لا يُنقل الاختبار بين الطروحات).
      const offeringId = String(existing.offering_id ?? "");
      if (!offeringId) return { ok: false, errors: { offeringId: "تعذّر تحديد الطرح." } };
      const result = validateExamInput({
        offeringId,
        examType: values.examType ?? null,
        title: values.title ?? null,
        examDate: values.examDate ?? "",
        startTime: values.startTime ?? null,
        endTime: values.endTime ?? null,
        durationMinutes: values.durationMinutes ?? null,
        location: values.location ?? null,
        status: values.status ?? null,
        notes: values.notes ?? null,
      });
      if (!result.ok) return { ok: false, errors: fieldErrorsOf(result.errors) };
      const universityId = await offeringUniversityId(client, offeringId);

      return {
        ok: true,
        universityId,
        payload: {
          exam_type: result.value.examType,
          title: result.value.title,
          exam_date: result.value.examDate,
          start_time: result.value.startTime,
          end_time: result.value.endTime,
          duration_minutes: result.value.durationMinutes,
          location: result.value.location,
          notes: result.value.notes,
          // الحالة لا تُعدَّل من النموذج (الإلغاء/الأرشفة إجراءات صريحة).
        },
      };
    },
  },

  calendar_event: {
    table: "academic_calendar_events",
    path: "/admin/calendar",
    entityType: "calendar_event",
    label: "حدث تقويم",
    systemAdminOnly: false,
    permission: "calendar.manage",
    async create(_client, values) {
      const result = validateCalendarEventInput({
        universityId: values.universityId ?? "",
        academicYearId: values.academicYearId ?? null,
        semesterId: values.semesterId ?? null,
        collegeId: values.collegeId ?? null,
        majorId: values.majorId ?? null,
        levelId: values.levelId ?? null,
        cohortId: values.cohortId ?? null,
        title: values.title ?? "",
        description: values.description ?? null,
        eventType: values.eventType ?? null,
        startsAt: values.startsAt ?? "",
        endsAt: values.endsAt ?? null,
        allDay: values.allDay ?? null,
        status: values.status ?? null,
      });
      if (!result.ok) return { ok: false, errors: fieldErrorsOf(result.errors) };
      const user = await getCurrentUser();

      return {
        ok: true,
        universityId: result.value.universityId,
        payload: {
          university_id: result.value.universityId,
          academic_year_id: result.value.academicYearId,
          semester_id: result.value.semesterId,
          college_id: result.value.collegeId,
          major_id: result.value.majorId,
          level_id: result.value.levelId,
          cohort_id: result.value.cohortId,
          title: result.value.title,
          description: result.value.description,
          event_type: result.value.eventType,
          starts_at: result.value.startsAt,
          ends_at: result.value.endsAt,
          all_day: result.value.allDay,
          // يُنشأ كمسودة؛ النشر إجراء صريح بصلاحية calendar.publish.
          status: "draft",
          created_by: user?.id ?? null,
        },
      };
    },
    async update(_client, values, existing) {
      const result = validateCalendarEventInput({
        // الجامعة ثابتة عند التعديل → تُقرأ من السجل الحالي لا من العميل.
        universityId: String(existing.university_id ?? ""),
        academicYearId: values.academicYearId ?? null,
        semesterId: values.semesterId ?? null,
        collegeId: values.collegeId ?? null,
        majorId: values.majorId ?? null,
        levelId: values.levelId ?? null,
        cohortId: values.cohortId ?? null,
        title: values.title ?? "",
        description: values.description ?? null,
        eventType: values.eventType ?? null,
        startsAt: values.startsAt ?? "",
        endsAt: values.endsAt ?? null,
        allDay: values.allDay ?? null,
        status: values.status ?? null,
      });
      if (!result.ok) return { ok: false, errors: fieldErrorsOf(result.errors) };

      return {
        ok: true,
        payload: {
          academic_year_id: result.value.academicYearId,
          semester_id: result.value.semesterId,
          college_id: result.value.collegeId,
          major_id: result.value.majorId,
          level_id: result.value.levelId,
          cohort_id: result.value.cohortId,
          title: result.value.title,
          description: result.value.description,
          event_type: result.value.eventType,
          starts_at: result.value.startsAt,
          ends_at: result.value.endsAt,
          all_day: result.value.allDay,
          // الجامعة ثابتة، والحالة تُدار بنشر/أرشفة صريحين.
        },
      };
    },
  },
};

/* ============================ التفويض ============================ */

type ActionKind = "create" | "update" | "archive";

const PERMISSION_BY_ACTION: Record<ActionKind, PermissionKey> = {
  create: "academic.create",
  update: "academic.update",
  archive: "academic.archive",
};

type AuthorizeResult =
  | { ok: true; client: TypedClient; spec: EntitySpec }
  | { ok: false; result: AcademicActionResult };

async function authorize(
  entity: string,
  action: ActionKind,
): Promise<AuthorizeResult> {
  if (!isAcademicEntity(entity)) {
    return { ok: false, result: { status: "error", message: "كيان غير معروف." } };
  }
  const spec = ENTITIES[entity];

  const client = await getAcademicClient();
  if (!client) {
    return {
      ok: false,
      result: { status: "error", message: "خدمة البيانات غير مهيأة على هذا الخادم." },
    };
  }

  const context = await getViewerContext();
  if (!context) {
    return {
      ok: false,
      result: { status: "error", message: "الجلسة غير صالحة. سجّل الدخول من جديد." },
    };
  }

  if (spec.systemAdminOnly) {
    if (!isSystemAdmin(context)) {
      return {
        ok: false,
        result: { status: "error", message: "هذه العملية مقصورة على مدير النظام." },
      };
    }
  } else {
    const required = spec.permission ?? PERMISSION_BY_ACTION[action];
    if (!hasPermission(context, required)) {
      return {
        ok: false,
        result: { status: "error", message: "لا تملك الصلاحية اللازمة لهذه العملية." },
      };
    }
  }

  return { ok: true, client, spec };
}

/** معرّف الجامعة لسجل التدقيق (يُترك null عندما لا يُعرف مباشرة). */
function auditUniversityId(
  entity: AcademicEntity,
  entityId: string,
  payload: Payload,
  existing: Payload | null,
): string | null {
  const fromExisting = existing?.university_id;
  if (typeof fromExisting === "string") return fromExisting;
  if (entity === "university") return entityId;
  const fromPayload = payload.university_id;
  return typeof fromPayload === "string" ? fromPayload : null;
}

/** يتحقق من صيغة المعرّف. */
function invalidId(): AcademicActionResult {
  return { status: "error", message: "معرّف السجل غير صالح." };
}

const UUID_PATTERN =
  /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

/** الكيانات التي تُطلق Triggers أحداث الإشعار في ترحيل 023. */
function notificationSourceOf(entity: string): NotificationSourceType | null {
  switch (entity) {
    case "schedule":
      return "schedule";
    case "lecture":
      return "lecture";
    case "exam":
      return "exam";
    case "announcement":
      return "announcement";
    case "calendar_event":
      return "calendar_event";
    default:
      return null;
  }
}

/* ============================ الإجراءات المصدَّرة ============================ */

/** إنشاء سجل في الهيكل الأكاديمي. */
export async function createAcademicRecordAction(input: {
  entity: string;
  values?: Record<string, string>;
}): Promise<AcademicActionResult> {
  const auth = await authorize(input.entity, "create");
  if (!auth.ok) return auth.result;

  const { client, spec } = auth;
  const values = cleanValues(input.values);
  const built = await spec.create(client, values);
  if (!built.ok) {
    return {
      status: "error",
      message: "تحقّق من الحقول المطلوبة.",
      fieldErrors: built.errors,
    };
  }

  const { data, error } = await tableOf(client, spec.table)
    .insert(built.payload)
    .select("id")
    .single();

  if (error || !data) {
    return error ? dbError(error) : { status: "error", message: "تعذّر إنشاء السجل." };
  }

  await writeAuditLog(client, {
    action: "create",
    entityType: spec.entityType,
    entityId: data.id,
    newValues: asJson(built.payload),
    universityId:
      built.universityId ??
      auditUniversityId(input.entity as AcademicEntity, data.id, built.payload, null),
  });

  // المسودة/المؤرشف لا يُطلقان حدثاً؛ قاعدة البيانات هي من يقرر ذلك.
  const notificationSource = notificationSourceOf(input.entity);
  if (notificationSource) {
    await dispatchNotificationEvents(notificationSource, data.id);
  }

  revalidatePath(spec.path);
  revalidatePath("/admin");

  return { status: "success", message: `تمت إضافة ${spec.label} بنجاح.` };
}

/** تعديل سجل في الهيكل الأكاديمي. */
export async function updateAcademicRecordAction(input: {
  entity: string;
  id: string;
  values?: Record<string, string>;
}): Promise<AcademicActionResult> {
  const auth = await authorize(input.entity, "update");
  if (!auth.ok) return auth.result;

  const id = typeof input.id === "string" ? input.id.trim() : "";
  if (!UUID_PATTERN.test(id)) return invalidId();

  const { client, spec } = auth;

  // نقرأ السجل الحالي أولاً: يُستخدم لبناء الحقول الأب (لا تُقبل من العميل)
  // ولسجل التدقيق. RLS يحكم إمكانية قراءته.
  const current = await tableOf(client, spec.table)
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (current.error) return dbError(current.error);
  if (!current.data) {
    return { status: "error", message: "السجل غير موجود أو خارج نطاق صلاحيتك." };
  }

  const values = cleanValues(input.values);
  const built = await spec.update(client, values, current.data);
  if (!built.ok) {
    return {
      status: "error",
      message: "تحقّق من الحقول المطلوبة.",
      fieldErrors: built.errors,
    };
  }

  const { data, error } = await tableOf(client, spec.table)
    .update(built.payload)
    .eq("id", id)
    .select("id")
    .single();

  if (error || !data) {
    return error ? dbError(error) : { status: "error", message: "تعذّر تحديث السجل." };
  }

  await writeAuditLog(client, {
    action: "update",
    entityType: spec.entityType,
    entityId: id,
    oldValues: asJson(current.data),
    newValues: asJson(built.payload),
    universityId:
      built.universityId ??
      auditUniversityId(input.entity as AcademicEntity, id, built.payload, current.data),
  });

  const notificationSource = notificationSourceOf(input.entity);
  if (notificationSource) {
    await dispatchNotificationEvents(notificationSource, id);
  }

  revalidatePath(spec.path);
  revalidatePath("/admin");

  return { status: "success", message: `تم تحديث ${spec.label} بنجاح.` };
}

/** أرشفة سجل (تغيير الحالة إلى `archived`) بدل الحذف النهائي. */
export async function archiveAcademicRecordAction(input: {
  entity: string;
  id: string;
}): Promise<AcademicActionResult> {
  const auth = await authorize(input.entity, "archive");
  if (!auth.ok) return auth.result;

  const id = typeof input.id === "string" ? input.id.trim() : "";
  if (!UUID_PATTERN.test(id)) return invalidId();

  const { client, spec } = auth;

  const current = await tableOf(client, spec.table)
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (current.error) return dbError(current.error);
  if (!current.data) {
    return { status: "error", message: "السجل غير موجود أو خارج نطاق صلاحيتك." };
  }
  if (current.data.status === "archived") {
    return { status: "error", message: `${spec.label} مؤرشف بالفعل.` };
  }

  const payload: Payload = { status: "archived" };
  const { data, error } = await tableOf(client, spec.table)
    .update(payload)
    .eq("id", id)
    .select("id")
    .single();

  if (error || !data) {
    return error ? dbError(error) : { status: "error", message: "تعذّرت الأرشفة." };
  }

  await writeAuditLog(client, {
    action: "archive",
    entityType: spec.entityType,
    entityId: id,
    oldValues: asJson({ status: current.data.status }),
    newValues: asJson(payload),
    universityId: auditUniversityId(
      input.entity as AcademicEntity,
      id,
      payload,
      current.data,
    ),
  });

  revalidatePath(spec.path);
  revalidatePath("/admin");

  return { status: "success", message: `تمت أرشفة ${spec.label} بنجاح.` };
}
