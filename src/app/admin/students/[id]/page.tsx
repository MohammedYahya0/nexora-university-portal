import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { Alert } from "@/components/feedback/alert";
import { PageHeader } from "@/components/layout/page-header";
import { DataTable, type Column } from "@/components/tables/data-table";
import { DataCard } from "@/components/ui/data-card";
import { StatusBadge, type StatusTone } from "@/components/ui/status-badge";
import { Button } from "@/components/ui/button";
import { StudentEnrollmentPanel } from "@/features/admin/student-enrollment-panel";
import { getViewerContext } from "@/lib/auth";
import { contextHasPermission } from "@/lib/auth/access";
import { loadStudentsSnapshot, mapStudentFormOptions, studentById } from "@/lib/data/students";
import { formatDate } from "@/lib/format";
import type {
  StudentEnrollmentStatus,
  StudentEnrollmentView,
  StudentView,
} from "@/types/students";

// يقرأ هذا المسار الجلسة (عبر طبقة البيانات)، لذا يُعطَّل التحقق من التنقل الفوري.
export const instant = false;

export const metadata: Metadata = {
  title: "تفاصيل الطالب",
  description: "الملف الشخصي للطالب وانتسابه الحالي وسجله الأكاديمي.",
};

const ACCOUNT_LABEL: Record<string, string> = {
  active: "نشط",
  pending: "بانتظار التفعيل",
  suspended: "موقوف",
  disabled: "معطّل",
};
const ACCOUNT_TONE: Record<string, StatusTone> = {
  active: "success",
  pending: "warning",
  suspended: "danger",
  disabled: "neutral",
};

const ENROLLMENT_LABEL: Record<StudentEnrollmentStatus, string> = {
  active: "سارٍ",
  ended: "منتهٍ",
  transferred: "منقول",
  graduated: "متخرج",
  withdrawn: "منسحب",
};
const ENROLLMENT_TONE: Record<StudentEnrollmentStatus, StatusTone> = {
  active: "success",
  ended: "neutral",
  transferred: "info",
  graduated: "accent",
  withdrawn: "danger",
};

function DefinitionRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium text-foreground">{value}</dd>
    </div>
  );
}

function EnrollmentSummary({ enrollment }: { enrollment: StudentEnrollmentView }) {
  return (
    <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <DefinitionRow label="الجامعة" value={enrollment.universityName} />
      <DefinitionRow label="الكلية" value={enrollment.collegeName} />
      <DefinitionRow label="التخصص" value={enrollment.majorName} />
      <DefinitionRow label="المستوى" value={enrollment.levelName} />
      <DefinitionRow label="الدفعة" value={enrollment.cohortName} />
      <DefinitionRow
        label="الشعبة"
        value={
          enrollment.sectionCode ? (
            <span className="dir-ltr">{enrollment.sectionCode}</span>
          ) : (
            "بلا شعبة"
          )
        }
      />
      <DefinitionRow
        label="تاريخ البداية"
        value={<span className="dir-ltr">{formatDate(enrollment.startDate)}</span>}
      />
      <DefinitionRow
        label="تاريخ النهاية"
        value={
          enrollment.endDate ? (
            <span className="dir-ltr">{formatDate(enrollment.endDate)}</span>
          ) : (
            "—"
          )
        }
      />
      <DefinitionRow
        label="الحالة"
        value={
          <StatusBadge tone={ENROLLMENT_TONE[enrollment.status]}>
            {ENROLLMENT_LABEL[enrollment.status]}
          </StatusBadge>
        }
      />
    </dl>
  );
}

const historyColumns: Column<StudentEnrollmentView>[] = [
  {
    key: "major",
    header: "التخصص",
    primary: true,
    cell: (row) => (
      <div className="flex flex-col gap-0.5">
        <span className="text-sm font-medium text-foreground">{row.majorName}</span>
        <span className="text-xs text-muted-foreground">
          {row.collegeName} — {row.universityName}
        </span>
      </div>
    ),
  },
  {
    key: "level",
    header: "المستوى / الدفعة",
    cell: (row) => (
      <span className="text-sm text-foreground">
        {row.levelName} — {row.cohortName}
      </span>
    ),
  },
  {
    key: "period",
    header: "الفترة",
    cell: (row) => (
      <span className="dir-ltr text-xs text-muted-foreground">
        {formatDate(row.startDate)} — {row.endDate ? formatDate(row.endDate) : "الآن"}
      </span>
    ),
    hiddenOnMobile: true,
  },
  {
    key: "status",
    header: "الحالة",
    cell: (row) => (
      <StatusBadge tone={ENROLLMENT_TONE[row.status]}>
        {ENROLLMENT_LABEL[row.status]}
      </StatusBadge>
    ),
  },
  {
    key: "reason",
    header: "السبب",
    cell: (row) => (
      <span className="text-xs text-muted-foreground">{row.reason ?? "—"}</span>
    ),
    hiddenOnMobile: true,
  },
];

export default async function AdminStudentDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [snapshot, context] = await Promise.all([
    loadStudentsSnapshot(),
    getViewerContext(),
  ]);

  if (!snapshot) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="تفاصيل الطالب" />
        <Alert tone="danger" title="خدمة البيانات غير مهيأة">
          تعذّر الاتصال بقاعدة البيانات. تأكّد من متغيرات البيئة العامة ثم أعد المحاولة.
        </Alert>
      </div>
    );
  }

  const student: StudentView | null = studentById(snapshot, id);
  if (!student) notFound();

  const options = mapStudentFormOptions(snapshot);
  const canManageEnrollment = contextHasPermission(context, "students.enrollment.manage");

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={student.fullName}
        description="الملف الشخصي للطالب وانتسابه الحالي وسجله الأكاديمي الكامل."
        breadcrumbs={[
          { label: "لوحة الإدارة", href: "/admin" },
          { label: "الطلاب", href: "/admin/students" },
          { label: student.fullName },
        ]}
        meta={
          <>
            <StatusBadge tone={ACCOUNT_TONE[student.status] ?? "neutral"}>
              {ACCOUNT_LABEL[student.status] ?? "غير معروفة"}
            </StatusBadge>
            <span className="dir-ltr text-xs text-muted-foreground">
              {student.studentNumber ?? "بلا رقم جامعي"}
            </span>
          </>
        }
        actions={
          <Button
            variant="outline"
            href="/admin/students"
            icon={<ArrowRight />}
            iconPosition="start"
          >
            عودة إلى الطلاب
          </Button>
        }
      />

      <DataCard title="البيانات الأساسية" description="بيانات الملف الشخصي وسجل الطالب.">
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <DefinitionRow label="الاسم الكامل" value={student.fullName} />
          <DefinitionRow
            label="الرقم الجامعي"
            value={
              student.studentNumber ? (
                <span className="dir-ltr">{student.studentNumber}</span>
              ) : (
                "غير محدّد"
              )
            }
          />
          <DefinitionRow
            label="رقم الهاتف"
            value={student.phone ? <span className="dir-ltr">{student.phone}</span> : "غير محدّد"}
          />
          <DefinitionRow
            label="حالة الحساب"
            value={
              <StatusBadge tone={ACCOUNT_TONE[student.status] ?? "neutral"}>
                {ACCOUNT_LABEL[student.status] ?? "غير معروفة"}
              </StatusBadge>
            }
          />
          <DefinitionRow
            label="أُضيف في"
            value={<span className="dir-ltr">{formatDate(student.createdAt)}</span>}
          />
          <DefinitionRow
            label="آخر تحديث"
            value={<span className="dir-ltr">{formatDate(student.updatedAt)}</span>}
          />
        </dl>
      </DataCard>

      <DataCard
        title="الانتساب الحالي"
        description={
          student.current
            ? "الانتساب الأكاديمي السارٍ للطالب."
            : "لا يوجد انتساب سارٍ لهذا الطالب حالياً."
        }
      >
        {student.current ? (
          <EnrollmentSummary enrollment={student.current} />
        ) : (
          <p className="text-sm text-muted-foreground">
            يمكنك إنشاء انتساب جديد من اللوحة أدناه إن كنت تملك الصلاحية.
          </p>
        )}
      </DataCard>

      <DataCard
        title="إدارة الانتساب"
        description="ترقية/نقل الطالب أو إنهاء انتسابه مع الاحتفاظ بالسجل التاريخي."
      >
        <StudentEnrollmentPanel
          student={student}
          options={options}
          canManageEnrollment={canManageEnrollment}
        />
      </DataCard>

      <DataCard
        title="السجل الأكاديمي"
        description="كل الانتسابات السابقة والحالية، مرتّبة من الأحدث."
        flush
      >
        <DataTable
          caption="السجل الأكاديمي للطالب"
          columns={historyColumns}
          rows={student.history}
          getRowKey={(row) => row.id}
        />
      </DataCard>
    </div>
  );
}
