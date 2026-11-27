/**
 * طبقة قراءة مساحة الطالب — المرحلة الرابعة (المرحلة الفرعية H).
 *
 * ⚠️ للاستخدام على **الخادم فقط**. تعتمد على كوكيز الجلسة وطبقات البيانات
 * المقيدة بـRLS. تُبني كل النماذج هنا من صفوف حقيقية، ولا تُستخدم أي قيمة
 * من `@/data/mock`. RLS في PostgreSQL هو المصدر الموثوق للعزل؛ التصفية
 * الإضافية هنا لتقديم ما يخص انتساب الطالب فقط في العرض.
 */

import { getCurrentProfile, getCurrentUser } from "@/lib/auth";
import { loadAcademicSnapshot, mapAcademicYears } from "@/lib/data/academic";
import { loadAnnouncementsSnapshot, mapAnnouncements } from "@/lib/data/announcements";
import { loadCoursesSnapshot, mapCourseOfferings, mapCourses } from "@/lib/data/courses";
import { loadExamsSnapshot, mapExams } from "@/lib/data/exams";
import { loadResourcesSnapshot, mapResources } from "@/lib/data/resources";
import { loadSchedulesSnapshot, mapSchedules } from "@/lib/data/schedules";
import { loadStudentsSnapshot, mapStudents } from "@/lib/data/students";
import type {
  StudentAffiliationView,
  StudentCourseItem,
  StudentProfileView,
} from "@/types/student-portal";
import type {
  AcademicAnnouncement,
  AcademicCourse,
  AcademicCourseOffering,
  AcademicExam,
  AcademicResource,
  AcademicSchedule,
} from "@/types/academic";
import type { StudentEnrollmentView } from "@/types/students";

/** كل ما تحتاجه صفحات مساحة الطالب، من قراءات RLS فقط. */
export interface StudentPortalData {
  profile: StudentProfileView;
  enrollment: StudentEnrollmentView | null;
  affiliation: StudentAffiliationView;
  academicYearLabel: string;
  courseItems: StudentCourseItem[];
  offerings: AcademicCourseOffering[];
  schedules: AcademicSchedule[];
  announcements: AcademicAnnouncement[];
  resources: AcademicResource[];
  exams: AcademicExam[];
}

/**
 * يقرأ بيانات الطالب الحالي. يعيد `null` إن تعذّر الاتصال بقاعدة البيانات
 * (أي طبقة قراءة تعيد `null`)، أو إن لم تكن هناك جلسة صالحة.
 */
export async function loadStudentPortal(): Promise<StudentPortalData | null> {
  const user = await getCurrentUser();
  if (!user) return null;

  const [profileRow, academic, courses, schedules, announcements, resources, students, exams] =
    await Promise.all([
      getCurrentProfile(),
      loadAcademicSnapshot(),
      loadCoursesSnapshot(),
      loadSchedulesSnapshot(),
      loadAnnouncementsSnapshot(),
      loadResourcesSnapshot(),
      loadStudentsSnapshot(),
      loadExamsSnapshot(),
    ]);

  if (!academic || !courses || !schedules || !announcements || !resources || !students || !exams) {
    return null;
  }

  const student = mapStudents(students).find((row) => row.id === user.id) ?? null;
  const enrollment = student?.current ?? null;

  const years = mapAcademicYears(academic);
  const activeYear =
    years.find((year) => year.status === "open") ??
    years.find((year) => year.status === "planned") ??
    years[0];

  const affiliation: StudentAffiliationView = {
    universityName: enrollment?.universityName ?? "—",
    collegeName: enrollment?.collegeName ?? "—",
    majorName: enrollment?.majorName ?? "—",
    levelName: enrollment?.levelName ?? "—",
    cohortName: enrollment?.cohortName ?? "—",
    academicYear: activeYear?.label ?? "—",
  };

  const profile: StudentProfileView = {
    id: user.id,
    fullName: profileRow?.full_name ?? user.email ?? "طالب",
    email: user.email ?? null,
    studentNumber: student?.studentNumber ?? null,
    phone: profileRow?.phone ?? null,
    status: profileRow?.status ?? "active",
  };

  const allOfferings = mapCourseOfferings(courses, academic);
  const allCourses = mapCourses(courses, academic);

  // الطرح المطابق لانتساب الطالب السارٍ. إن لم يوجد انتساب فلا تُعرض مقررات.
  // الشرط يطابق سياسة RLS في الترحيل 014: الدفعة/الشعبة تُقارَن فقط إن كانت
  // محدّدة على الطرح (قيمة null تعني «عام» ويُعرض لكل الطلاب). التحقق السابق
  // كان يفحص cohort_id من جهة الانتساب ويهمل section_id تماماً، فيُخفي طروحاً
  // عامة يسمح بها RLS ويخلط بين الطروح الخاصة بكل شعبة.
  const relevantOfferings = enrollment
    ? allOfferings.filter(
        (offering) =>
          offering.status === "active" &&
          (!enrollment.majorId || offering.majorId === enrollment.majorId) &&
          (!enrollment.levelId || offering.levelId === enrollment.levelId) &&
          (!offering.cohortId || offering.cohortId === enrollment.cohortId) &&
          (!offering.sectionId || offering.sectionId === enrollment.sectionId),
      )
    : [];

  const offeringIds = new Set(relevantOfferings.map((offering) => offering.id));
  const courseIds = new Set(relevantOfferings.map((offering) => offering.courseId));
  const instructorByCourse = new Map<string, string | null>();
  for (const offering of relevantOfferings) {
    if (!instructorByCourse.has(offering.courseId)) {
      instructorByCourse.set(offering.courseId, offering.instructorName);
    }
  }

  const courseItems: StudentCourseItem[] = allCourses
    .filter((course: AcademicCourse) => courseIds.has(course.id) && course.status === "active")
    .map((course) => ({
      id: course.id,
      code: course.code,
      title: course.nameAr,
      description: course.description,
      creditHours: course.creditHours,
      instructorName: instructorByCourse.get(course.id) ?? null,
      majorName:
        relevantOfferings.find((offering) => offering.courseId === course.id)?.majorName ?? "—",
      levelName:
        relevantOfferings.find((offering) => offering.courseId === course.id)?.levelName ?? null,
    }));

  const scheduleRows = mapSchedules(schedules, allOfferings);
  const scheduleItems = scheduleRows.filter(
    (row) => offeringIds.has(row.offeringId) && row.status === "scheduled",
  );

  const announcementRows = mapAnnouncements(announcements, academic).filter(
    (row) => row.status === "published",
  );

  const resourceRows = mapResources(resources, academic, allCourses, allOfferings).filter(
    (row) => row.status === "active",
  );

  const examRows = mapExams(exams, allOfferings).filter(
    (row) => row.status === "scheduled" || row.status === "modified",
  );

  return {
    profile,
    enrollment,
    affiliation,
    academicYearLabel: activeYear?.label ?? "—",
    courseItems,
    offerings: relevantOfferings,
    schedules: scheduleItems,
    announcements: announcementRows,
    resources: resourceRows,
    exams: examRows,
  };
}
