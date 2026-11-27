/**
 * عرض مقررات الطالب من صفوف أكاديمية حقيقية — المرحلة الرابعة (H).
 *
 * لا يعرض نسبة إنجاز أو ألواناً تجريبية؛ كل حقل معروض من قاعدة البيانات،
 * والمحاضر من الطرح المرتبط بمقرره.
 */

import { BookOpen, GraduationCap, UserRound } from "lucide-react";
import { EmptyState } from "@/components/feedback/empty-state";
import type { StudentCourseItem } from "@/types/student-portal";

function CourseItem({ course }: { course: StudentCourseItem }) {
  return (
    <article className="flex h-full flex-col gap-3 rounded-[var(--radius-card)] border border-border bg-card p-5 shadow-card">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h3 className="text-base font-semibold leading-snug text-foreground">{course.title}</h3>
        <span className="dir-ltr shrink-0 rounded-[var(--radius-control)] bg-muted px-2 py-0.5 text-xs font-semibold tabular-nums text-accent">
          {course.code}
        </span>
      </div>

      {course.description && (
        <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">
          {course.description}
        </p>
      )}

      <dl className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-border pt-3 text-xs text-muted-foreground">
        <div className="flex items-center gap-1.5">
          <dt className="sr-only">أستاذ المقرر</dt>
          <UserRound className="size-3.5 shrink-0" aria-hidden="true" />
          <dd>{course.instructorName ?? "لم يحدد المحاضر"}</dd>
        </div>
        <div className="flex items-center gap-1.5">
          <dt className="sr-only">الساعات المعتمدة</dt>
          <GraduationCap className="size-3.5 shrink-0" aria-hidden="true" />
          <dd>{course.creditHours ?? "—"} ساعات معتمدة</dd>
        </div>
      </dl>
    </article>
  );
}

export function AcademicCourseView({ courses }: { courses: StudentCourseItem[] }) {
  if (courses.length === 0) {
    return (
      <EmptyState
        icon={<BookOpen />}
        title="لا مقررات في انتسابك الحالي"
        description="لا توجد مقررات منشورة ضمن انتسابك الأكاديمي الساري حالياً. راجع إدارة الكلية إن كان انتسابك لم يُعتمد بعد."
      />
    );
  }

  return (
    <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {courses.map((course) => (
        <li key={course.id}>
          <CourseItem course={course} />
        </li>
      ))}
    </ul>
  );
}
