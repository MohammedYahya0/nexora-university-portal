import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { Alert } from "@/components/feedback/alert";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { DataCard } from "@/components/ui/data-card";
import { AcademicStatusBadge } from "@/features/shared/academic-status-badge";
import { CourseLinksPanel } from "@/features/courses/course-links-panel";
import { getViewerContext } from "@/lib/auth";
import { contextHasPermission } from "@/lib/auth/access";
import { loadAcademicSnapshot } from "@/lib/data/academic";
import {
  loadCoursesSnapshot,
  mapCourseLinks,
  mapCourses,
} from "@/lib/data/courses";
import { formatDate } from "@/lib/format";

// يقرأ هذا المسار الجلسة (عبر طبقة البيانات)، لذا يُعطَّل التحقق من التنقل الفوري.
export const instant = false;

export const metadata: Metadata = {
  title: "الربط الأكاديمي للمقرر",
  description: "ربط المقرر بالتخصصات والمستويات.",
};

function DefinitionRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium text-foreground">{value}</dd>
    </div>
  );
}

export default async function AdminCourseDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [academic, courses, context] = await Promise.all([
    loadAcademicSnapshot(),
    loadCoursesSnapshot(),
    getViewerContext(),
  ]);

  if (!academic || !courses) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="الربط الأكاديمي للمقرر" />
        <Alert tone="danger" title="خدمة البيانات غير مهيأة">
          تعذّر الاتصال بقاعدة البيانات. تأكّد من متغيرات البيئة العامة ثم أعد المحاولة.
        </Alert>
      </div>
    );
  }

  const course = mapCourses(courses, academic).find((row) => row.id === id);
  if (!course) notFound();

  const links = mapCourseLinks(courses, academic).filter(
    (link) => link.courseId === course.id,
  );
  const majors = academic.majors.map((row) => ({ id: row.id, name: row.name }));
  const levels = academic.levels.map((row) => ({
    id: row.id,
    name: row.name,
    majorId: row.major_id,
  }));
  const canManage = contextHasPermission(context, "courses.manage");

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={course.nameAr}
        description="ملخص المقرر وربطه بالتخصصات والمستويات."
        breadcrumbs={[
          { label: "لوحة الإدارة", href: "/admin" },
          { label: "المقررات", href: "/admin/courses" },
          { label: course.nameAr },
        ]}
        meta={
          <>
            <AcademicStatusBadge status={course.status} />
            <span className="dir-ltr text-xs text-muted-foreground">{course.code}</span>
          </>
        }
        actions={
          <Button
            variant="outline"
            href="/admin/courses"
            icon={<ArrowRight />}
            iconPosition="start"
          >
            عودة إلى المقررات
          </Button>
        }
      />

      <DataCard title="ملخص المقرر" description="البيانات الأساسية المعرَّفة للمقرر.">
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <DefinitionRow label="الاسم بالعربية" value={course.nameAr} />
          <DefinitionRow
            label="الاسم بالإنجليزية"
            value={course.nameEn ?? "—"}
          />
          <DefinitionRow
            label="الرمز"
            value={<span className="dir-ltr">{course.code}</span>}
          />
          <DefinitionRow label="الجامعة" value={course.universityName} />
          <DefinitionRow
            label="الكلية"
            value={course.collegeName ?? "على مستوى الجامعة"}
          />
          <DefinitionRow
            label="الساعات المعتمدة"
            value={
              course.creditHours === null ? (
                "—"
              ) : (
                <span className="dir-ltr">{course.creditHours}</span>
              )
            }
          />
          <DefinitionRow
            label="أُنشئ في"
            value={<span className="dir-ltr">{formatDate(course.createdAt)}</span>}
          />
          <DefinitionRow
            label="آخر تحديث"
            value={<span className="dir-ltr">{formatDate(course.updatedAt)}</span>}
          />
        </dl>
        {course.description && (
          <p className="mt-4 border-t border-border pt-4 text-sm leading-relaxed text-muted-foreground">
            {course.description}
          </p>
        )}
      </DataCard>

      <CourseLinksPanel
        courseId={course.id}
        links={links}
        majors={majors}
        levels={levels}
        canManage={canManage}
      />
    </div>
  );
}
