import type { Metadata } from "next";
import { Alert } from "@/components/feedback/alert";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { loadStudentPortal } from "@/lib/data/student-portal";

// يقرأ هذا المسار الجلسة (عبر طبقة البيانات)، لذا يُعطَّل التحقق من التنقل الفوري.
export const instant = false;

export const metadata: Metadata = {
  title: "الملف الشخصي",
  description: "بيانات الطالب الشخصية وانتسابه الأكاديمي من السجلات الحقيقية.",
};

export default async function StudentProfilePage() {
  const data = await loadStudentPortal();

  if (!data) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="الملف الشخصي" breadcrumbs={[{ label: "مساحة الطالب", href: "/student" }, { label: "الملف الشخصي" }]} />
        <Alert tone="danger" title="خدمة البيانات غير مهيأة">
          تعذّر الاتصال بقاعدة البيانات. تأكّد من متغيرات البيئة العامة ثم أعد المحاولة.
        </Alert>
      </div>
    );
  }

  const { profile, enrollment, affiliation } = data;

  const personalRows = [
    { label: "الاسم الكامل", value: profile.fullName },
    { label: "البريد الإلكتروني", value: profile.email ?? "—", ltr: true },
    { label: "الرقم الجامعي", value: profile.studentNumber ?? "—", ltr: true },
    { label: "رقم الجوال", value: profile.phone ?? "—", ltr: true },
  ];

  const academicRows = [
    { label: "الجامعة", value: affiliation.universityName },
    { label: "الكلية", value: affiliation.collegeName },
    { label: "التخصص", value: affiliation.majorName },
    { label: "المستوى", value: affiliation.levelName },
    { label: "الدفعة", value: affiliation.cohortName },
    { label: "الشعبة", value: enrollment?.sectionCode ?? "—" },
    { label: "العام الأكاديمي", value: affiliation.academicYear },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="الملف الشخصي"
        description="راجع بياناتك الشخصية وانتسابك الأكاديمي كما هما مسجّلان في قاعدة البيانات."
        breadcrumbs={[{ label: "مساحة الطالب", href: "/student" }, { label: "الملف الشخصي" }]}
      />

      <Alert tone="info" title="عرض للقراءة فقط">
        تعديل البيانات الشخصية أو الانتساب الأكاديمي يتم عبر إدارة الكلية، وليس ضمن هذه المرحلة.
        لا تُحفظ أي تعديلات من هذه الصفحة.
      </Alert>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle level={2}>المعلومات الشخصية</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="flex flex-col divide-y divide-border">
              {personalRows.map((row) => (
                <div key={row.label} className="flex items-start justify-between gap-4 py-3 text-sm">
                  <dt className="shrink-0 text-muted-foreground">{row.label}</dt>
                  <dd className={`text-end font-medium text-foreground ${row.ltr ? "dir-ltr" : ""}`}>
                    {row.value}
                  </dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle level={2}>الانتساب الأكاديمي</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <StatusBadge tone={enrollment ? "success" : "warning"}>
              {enrollment ? "انتساب سارٍ" : "لا يوجد انتساب سارٍ"}
            </StatusBadge>
            <dl className="flex flex-col divide-y divide-border">
              {academicRows.map((row) => (
                <div key={row.label} className="flex items-start justify-between gap-4 py-3 text-sm">
                  <dt className="shrink-0 text-muted-foreground">{row.label}</dt>
                  <dd className="text-end font-medium text-foreground">{row.value}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
