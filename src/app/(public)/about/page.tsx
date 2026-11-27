import type { Metadata } from "next";
import {
  ArrowLeft,
  BookOpen,
  CalendarRange,
  GraduationCap,
  Layers,
  Megaphone,
  ShieldCheck,
  Target,
  Users,
} from "lucide-react";
import { Alert } from "@/components/feedback/alert";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { productIdentity } from "@/config/product";

export const metadata: Metadata = {
  title: "عن المنصة",
  description: `تعرّف على ${productIdentity.name}: منصة عربية لتنظيم المعلومات الأكاديمية للطلاب، وأهدافها وأنواع مستخدميها وهويتها الرسمية.`,
};

const goals = [
  {
    icon: <Target aria-hidden="true" />,
    title: "هدف واضح",
    text: "جمع المعلومات الأكاديمية المتفرقة في مكان واحد يسهل الوصول إليه ومتابعته.",
  },
  {
    icon: <Layers aria-hidden="true" />,
    title: "تنظيم هرمي",
    text: "بنية واضحة: جامعة ثم كلية ثم تخصص ثم مستوى ثم دفعة، قابلة للتوسع مستقبلاً.",
  },
  {
    icon: <ShieldCheck aria-hidden="true" />,
    title: "وصول منظّم",
    text: "أدوار متعددة بصلاحيات محددة النطاق، دون منح أي دور إداري افتراضياً.",
  },
  {
    icon: <Users aria-hidden="true" />,
    title: "عربي أولاً",
    text: "واجهة عربية بالكامل باتجاه RTL، مع معالجة دقيقة للنصوص المختلطة والأرقام.",
  },
];

const audience = [
  {
    icon: <GraduationCap aria-hidden="true" />,
    title: "الطالب",
    text: "يتابع جدوله ومقرراته وملفاته وإعلاناته واختباراته وتقويمه الأكاديمي.",
  },
  {
    icon: <Megaphone aria-hidden="true" />,
    title: "المندوب",
    text: "ينشر المحتوى الأكاديمي ضمن نطاق تكليف محدد: تخصص ومستويات معينة فقط.",
  },
  {
    icon: <ShieldCheck aria-hidden="true" />,
    title: "الإدارة",
    text: "تدير الهيكل الأكاديمي والطلاب والمندوبين والأدوار والصلاحيات.",
  },
  {
    icon: <BookOpen aria-hidden="true" />,
    title: "الزائر",
    text: "يتصفح المعلومات العامة والإعلانات قبل إنشاء حساب دون أي التزام.",
  },
];

const features = [
  { label: "الجداول الدراسية اليومية والأسبوعية" },
  { label: "المقررات والساعات المعتمدة وأستاذ كل مقرر" },
  { label: "مكتبة المحاضرات والملازم والتسجيلات والروابط" },
  { label: "الإعلانات بتصنيفات وأولويات واضحة" },
  { label: "جدول الاختبارات النصفية والنهائية والعملية" },
  { label: "التقويم الأكاديمي والمواعيد النهائية" },
  { label: "الإشعارات والتنبيهات داخل المنصة" },
  { label: "لوحات إدارة للهيكل الأكاديمي والأشخاص" },
];

export default function AboutPage() {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <PageHeader
        title="عن المنصة"
        description="بوابتي الجامعية منصة إلكترونية عربية لتنظيم ونشر المعلومات الأكاديمية للطلاب."
        breadcrumbs={[{ label: "الرئيسية", href: "/" }, { label: "عن المنصة" }]}
      />

      <div className="mt-6 flex flex-col gap-8">
        <Alert tone="info" title="حالة المرحلة">
          المصادقة وإحصاءات الهيكل الأكاديمي متصلة بقاعدة بيانات حقيقية. بعض واجهات العرض
          والتفاعل ما زالت تجريبية وتعرض بيانات توضيحية، ويُوضَّح ذلك داخل كل صفحة على حدة.
        </Alert>

        {/* الهوية والملكية */}
        <section aria-labelledby="identity-heading" className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle level={3}>هوية المنتج</CardTitle>
              <CardDescription>
                البيانات الرسمية الموحّدة لهذه المنصة، والمصدر المركزي لها{" "}
                <span dir="ltr" className="text-xs">
                  src/config/product.ts
                </span>
                .
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <p dir="ltr" className="text-sm font-medium text-accent">
                {productIdentity.tagline}
              </p>
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <div className="flex flex-col gap-1">
                  <dt className="text-xs text-muted-foreground">اسم المنتج</dt>
                  <dd className="font-medium text-foreground">{productIdentity.name}</dd>
                </div>
                <div className="flex flex-col gap-1">
                  <dt className="text-xs text-muted-foreground">الاسم بالإنجليزية</dt>
                  <dd dir="ltr" className="font-medium text-foreground">
                    {productIdentity.englishName}
                  </dd>
                </div>
                <div className="flex flex-col gap-1 sm:col-span-2">
                  <dt className="text-xs text-muted-foreground">تصنيف المنتج</dt>
                  <dd dir="ltr" className="font-medium text-foreground">
                    {productIdentity.category}
                  </dd>
                </div>
                <div className="flex flex-col gap-1">
                  <dt className="text-xs text-muted-foreground">الإصدار</dt>
                  <dd dir="ltr" className="font-medium text-foreground">
                    {productIdentity.version}
                  </dd>
                </div>
                <div className="flex flex-col gap-1">
                  <dt className="text-xs text-muted-foreground">تاريخ البناء</dt>
                  <dd dir="ltr" className="font-medium text-foreground">
                    {productIdentity.buildDate}
                  </dd>
                </div>
                <div className="flex flex-col gap-1 sm:col-span-2">
                  <dt className="text-xs text-muted-foreground">الإسناد الرسمي</dt>
                  <dd dir="ltr" className="font-medium text-foreground">
                    {productIdentity.attribution}
                  </dd>
                </div>
              </dl>
              <p dir="ltr" className="text-xs text-muted-foreground">
                {productIdentity.copyright}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle level={3}>المؤسس والشركة المطورة</CardTitle>
              <CardDescription>
                فصل واضح بين هوية المنتج الأكاديمية وهوية الشركة المطورة.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4 text-sm leading-relaxed text-muted-foreground">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1">
                  <span className="text-xs text-muted-foreground">المؤسس والمطور</span>
                  <span className="font-medium text-foreground">{productIdentity.founder.name}</span>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-xs text-muted-foreground">الشركة المطورة</span>
                  <span dir="ltr" className="font-medium text-foreground">
                    {productIdentity.company.name}
                  </span>
                </div>
              </div>
              <p>{productIdentity.company.role}</p>
              <p dir="ltr" className="text-xs text-foreground">
                {productIdentity.developerCredit} · {productIdentity.tagline} ·{" "}
                <span className="inline-block">Founded by {productIdentity.founder.latinName}.</span>
              </p>
              <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
                <span className="text-xs text-muted-foreground">التواصل الرسمي:</span>
                <a
                  href={productIdentity.contact.phoneHref}
                  dir="ltr"
                  className="rounded text-sm font-medium text-accent transition-colors hover:underline"
                >
                  {productIdentity.contact.phone}
                </a>
              </div>
            </CardContent>
          </Card>
        </section>

        {/* الأهداف */}
        <section aria-labelledby="goals-heading" className="flex flex-col gap-4">
          <h2 id="goals-heading" className="text-xl font-bold text-foreground sm:text-2xl">
            مبادئ المنصة
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {goals.map((goal) => (
              <li key={goal.title}>
                <Card className="flex h-full flex-col gap-3 p-5">
                  <span
                    aria-hidden="true"
                    className="flex size-11 items-center justify-center rounded-[var(--radius-control)] bg-primary-50 text-primary-700 dark:bg-primary-900 dark:text-primary-100 [&>svg]:size-5"
                  >
                    {goal.icon}
                  </span>
                  <h3 className="text-base font-semibold text-foreground">{goal.title}</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">{goal.text}</p>
                </Card>
              </li>
            ))}
          </ul>
        </section>

        {/* المستخدمون */}
        <section aria-labelledby="audience-heading" className="flex flex-col gap-4">
          <h2 id="audience-heading" className="text-xl font-bold text-foreground sm:text-2xl">
            لمن هذه المنصة؟
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {audience.map((item) => (
              <li key={item.title}>
                <Card className="flex h-full flex-col gap-3 p-5">
                  <span
                    aria-hidden="true"
                    className="flex size-11 items-center justify-center rounded-[var(--radius-control)] bg-accent-50 text-accent-700 dark:bg-accent-900 dark:text-accent-100 [&>svg]:size-5"
                  >
                    {item.icon}
                  </span>
                  <h3 className="text-base font-semibold text-foreground">{item.title}</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">{item.text}</p>
                </Card>
              </li>
            ))}
          </ul>
        </section>

        {/* الميزات + الحدود */}
        <section className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle level={2}>ماذا تقدّم المنصة؟</CardTitle>
              <CardDescription>وظائف أساسية موجهة للطالب ولمتابعة الدراسة.</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="grid gap-2.5 sm:grid-cols-2">
                {features.map((feature) => (
                  <li key={feature.label} className="flex items-start gap-2 text-sm text-foreground">
                    <span
                      aria-hidden="true"
                      className="mt-1.5 size-1.5 shrink-0 rounded-full bg-accent"
                    />
                    {feature.label}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle level={2}>النطاق الحالي والقيود</CardTitle>
              <CardDescription>ما هو مفعّل فعلياً، وما زال قيد التطوير.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <ul className="flex flex-col gap-2.5 text-sm text-muted-foreground">
                <li className="flex items-center gap-2">
                  <StatusBadge tone="success" withIcon={false}>
                    مفعّل
                  </StatusBadge>
                  المصادقة والهيكل الأكاديمي متصلان بقاعدة بيانات Supabase، وتُفرَض السياسات على مستوى الصفوف (RLS).
                </li>
                <li className="flex items-center gap-2">
                  <StatusBadge tone="success" withIcon={false}>
                    مفعّل
                  </StatusBadge>
                  رفع ملفات المكتبة ونظام الإشعارات وسجل العمليات تعمل عبر الخادم وقاعدة البيانات.
                </li>
                <li className="flex items-center gap-2">
                  <StatusBadge tone="neutral" withIcon={false}>
                    مؤجَّل
                  </StatusBadge>
                  البحث العام في شريط لوحات التحكم: الواجهة جاهزة شكلياً وغير موصولة بالبيانات.
                </li>
                <li className="flex items-center gap-2">
                  <StatusBadge tone="neutral" withIcon={false}>
                    مؤجَّل
                  </StatusBadge>
                  تعديل مصفوفة الأدوار وإسنادات الأدوار الإدارية من الواجهة، بقرار من المالك.
                </li>
                <li className="flex items-center gap-2">
                  <StatusBadge tone="neutral" withIcon={false}>
                    مؤجَّل
                  </StatusBadge>
                  النشر الخارجي والتثبيت كتطبيق (PWA)؛ المشروع حالياً محلي وليس تطبيقاً قابلاً للتثبيت.
                </li>
              </ul>

              <Alert tone="info" title="تنبيه">
                بعض واجهات العرض ما زالت تعتمد بيانات توضيحية، ويُوضَّح ذلك داخل كل صفحة على حدة.
                الصلاحيات المعروضة للقراءة فقط، والقرار النهائي في سياسات RLS بقاعدة البيانات.
              </Alert>
            </CardContent>
          </Card>
        </section>

        {/* التقويم + CTA */}
        <Card elevation="raised">
          <div className="flex flex-col items-start gap-4 px-6 py-8 sm:px-10 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-col gap-2">
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-accent">
                <CalendarRange className="size-4" aria-hidden="true" />
                العام الأكاديمي التجريبي 2026/2027
              </span>
              <h2 className="text-xl font-bold text-foreground sm:text-2xl">
                ابدأ بتصفح المحتوى الأكاديمي
              </h2>
              <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">
                يمكنك الاطلاع على الإعلانات العامة مباشرة، أو إنشاء حساب تجريبي للوصول إلى
                مساحة الطالب.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button href="/announcements" variant="accent" icon={<ArrowLeft />} iconPosition="end">
                الإعلانات العامة
              </Button>
              <Button href="/login" variant="outline">
                تسجيل الدخول
              </Button>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
