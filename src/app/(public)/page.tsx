import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  CalendarDays,
  CalendarRange,
  ClipboardList,
  GraduationCap,
  Layers,
  Library,
  Megaphone,
  School,
  Sparkles,
  Users,
} from "lucide-react";
import { Alert } from "@/components/feedback/alert";
import { Button } from "@/components/ui/button";
import { AnnouncementCard } from "@/components/ui/announcement-card";
import { Card, CardContent } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  academicYear,
  colleges,
  latestAnnouncements,
  levels,
  majors,
  universities,
} from "@/data/mock";

export const metadata: Metadata = {
  title: "الرئيسية",
  description:
    "بوابتي الجامعية — منصة عربية تجمع الجداول والمقررات والمحاضرات والإعلانات والاختبارات والتقويم الأكاديمي في مكان واحد.",
};

const services = [
  {
    href: "/student/schedule",
    icon: <CalendarDays aria-hidden="true" />,
    title: "الجداول الدراسية",
    description: "جدولك اليومي والأسبوعي مع القاعات وأوقات المحاضرات والتمارين.",
  },
  {
    href: "/student/courses",
    icon: <BookOpen aria-hidden="true" />,
    title: "المقررات",
    description: "تفاصيل المقررات والساعات المعتمدة وأستاذ كل مقرر.",
  },
  {
    href: "/student/library",
    icon: <Library aria-hidden="true" />,
    title: "مكتبة الملفات",
    description: "المحاضرات والملازم والتسجيلات المرئية والروابط في مكان واحد.",
  },
  {
    href: "/student/announcements",
    icon: <Megaphone aria-hidden="true" />,
    title: "الإعلانات",
    description: "إعلانات الكلية والدفعة مع تصنيف الأولوية والأحداث المهمة.",
  },
  {
    href: "/student/exams",
    icon: <ClipboardList aria-hidden="true" />,
    title: "الاختبارات",
    description: "جدول الاختبارات النصفية والنهائية والعملية ومواعيدها.",
  },
  {
    href: "/student/calendar",
    icon: <CalendarRange aria-hidden="true" />,
    title: "التقويم الأكاديمي",
    description: "مواعيد التسجيل والإجازات والاختبارات والمواعيد النهائية.",
  },
];

const steps = [
  {
    number: "١",
    title: "أنشئ حسابك",
    description: "سجّل حساب طالب وأدخل بياناتك الشخصية في خطوة واحدة واضحة.",
  },
  {
    number: "٢",
    title: "حدّد انتسابك الأكاديمي",
    description: "اختر الجامعة والكلية والتخصص والمستوى والدفعة بشكل متدرّج.",
  },
  {
    number: "٣",
    title: "تابع دراستك",
    description: "اطّلع على الجدول والمقررات والملفات والإعلانات والاختبارات مباشرة.",
  },
];

export default function HomePage() {
  const university = universities[0];
  const college = colleges[0];
  const major = majors[0];

  return (
    <div className="flex flex-col">
      {/* ============================ Hero ============================ */}
      <section className="relative overflow-hidden border-b border-border bg-gradient-to-b from-primary-50 to-background dark:from-primary-900 dark:to-background">
        <div className="mx-auto grid w-full max-w-7xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-2 lg:items-center lg:py-20 lg:px-8">
          <div className="flex flex-col items-start gap-5">
            <StatusBadge tone="accent" icon={<Sparkles aria-hidden="true" />}>
              تجربة أولية — بيانات تجريبية
            </StatusBadge>

            <Alert tone="warning" title="تنبيه: بيانات عرض تجريبية">
              الجامعة والكلية والتخصص والإعلانات المعروضة هنا أمثلة للعرض والتصميم فقط، وليست
              بيانات أكاديمية رسمية، ولا تُقرأ من قاعدة البيانات. البيانات الحقيقية تظهر بعد
              تسجيل الدخول داخل مساحة الطالب أو المندوب بحسب الصلاحيات.
            </Alert>

            <h1 className="text-3xl font-bold leading-tight text-foreground sm:text-4xl lg:text-5xl">
              جامعتك، معلوماتك، مستقبلك
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              منصة عربية تجمع الجداول والمقررات والمحاضرات والملفات والإعلانات والاختبارات
              والتقويم الأكاديمي في مكان واحد منظّم وسهل الاستخدام.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <Button href="/register" variant="accent" size="lg" icon={<ArrowLeft />} iconPosition="end">
                ابدأ بإنشاء حساب
              </Button>
              <Button href="#services" variant="outline" size="lg">
                استكشف الخدمات
              </Button>
            </div>

            <ul className="mt-2 flex flex-wrap items-center gap-x-8 gap-y-3">
              <li className="flex items-center gap-2">
                <GraduationCap className="size-5 text-accent" aria-hidden="true" />
                <span className="flex flex-col">
                  <span className="text-xs text-muted-foreground">التخصص التجريبي</span>
                  <span className="text-sm font-semibold text-foreground">{major?.name ?? "—"}</span>
                </span>
              </li>
              <li className="flex items-center gap-2">
                <Layers className="size-5 text-accent" aria-hidden="true" />
                <span className="flex flex-col">
                  <span className="text-xs text-muted-foreground">المستويات</span>
                  <span className="text-sm font-semibold text-foreground">{levels.length} مستويات</span>
                </span>
              </li>
              <li className="flex items-center gap-2">
                <CalendarDays className="size-5 text-accent" aria-hidden="true" />
                <span className="flex flex-col">
                  <span className="text-xs text-muted-foreground">العام الأكاديمي</span>
                  <span className="dir-ltr text-sm font-semibold text-foreground">{academicYear}</span>
                </span>
              </li>
            </ul>
          </div>

          {/* لوحة توضيحية بدل صورة */}
          <div className="relative">
            <Card elevation="raised" className="p-5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="flex size-9 items-center justify-center rounded-[var(--radius-control)] bg-primary text-primary-foreground"
                  >
                    <School className="size-4" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      {university?.name ?? "—"}
                    </p>
                    <p className="text-xs text-muted-foreground">{college?.name ?? "—"}</p>
                  </div>
                </div>
                <StatusBadge tone="success">مفعّل</StatusBadge>
              </div>

              <ul className="mt-5 flex flex-col gap-2.5 text-sm">
                {[
                  { label: "المقررات المسجلة", value: "8 مقررات" },
                  { label: "الساعات المعتمدة", value: "22 ساعة" },
                  { label: "الإعلانات الجديدة", value: "6 إعلانات" },
                  { label: "الاختبارات القادمة", value: "7 اختبارات" },
                ].map((row) => (
                  <li
                    key={row.label}
                    className="flex items-center justify-between gap-4 rounded-[var(--radius-control)] bg-muted px-3 py-2"
                  >
                    <span className="text-muted-foreground">{row.label}</span>
                    <span className="font-semibold text-foreground">{row.value}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </div>
      </section>

      {/* ============================ الخدمات ============================ */}
      <section id="services" className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start gap-2">
          <h2 className="text-2xl font-bold text-foreground sm:text-3xl">الخدمات الأكاديمية</h2>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            كل ما يحتاجه الطالب لمتابعة دراسته، منظم في أقسام واضحة يمكن الوصول إليها بسرعة.
          </p>
        </div>

        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((service) => (
            <li key={service.href}>
              <Link
                href={service.href}
                className="group flex h-full flex-col gap-3 rounded-[var(--radius-card)] border border-border bg-card p-5 shadow-card transition-colors hover:border-accent/40 hover:bg-muted/40"
              >
                <span
                  aria-hidden="true"
                  className="flex size-11 items-center justify-center rounded-[var(--radius-control)] bg-accent-50 text-accent-700 dark:bg-accent-900 dark:text-accent-100 [&>svg]:size-5"
                >
                  {service.icon}
                </span>
                <h3 className="text-base font-semibold text-foreground">{service.title}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {service.description}
                </p>
                <span className="mt-auto inline-flex items-center gap-1.5 text-sm font-medium text-accent">
                  تصفح
                  <ArrowLeft
                    className="size-4 transition-transform group-hover:-translate-x-1"
                    aria-hidden="true"
                  />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* ============================ الإعلانات ============================ */}
      <section className="border-y border-border bg-card">
        <div className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col items-start gap-2">
              <h2 className="text-2xl font-bold text-foreground sm:text-3xl">أحدث الإعلانات</h2>
              <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
                إعلانات عامة متاحة للزائر قبل تسجيل الدخول.
              </p>
            </div>
            <Button href="/announcements" variant="outline" size="sm" icon={<ArrowLeft />} iconPosition="end">
              كل الإعلانات
            </Button>
          </div>

          <ul className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {latestAnnouncements.slice(0, 3).map((announcement) => (
              <li key={announcement.id}>
                <AnnouncementCard announcement={announcement} />
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ============================ طريقة الاستخدام ============================ */}
      <section className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start gap-2">
          <h2 className="text-2xl font-bold text-foreground sm:text-3xl">كيف تستخدم المنصة؟</h2>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            ثلاث خطوات بسيطة تفصلك عن متابعة محتواك الأكاديمي.
          </p>
        </div>

        <ol className="mt-8 grid gap-4 md:grid-cols-3">
          {steps.map((step) => (
            <li key={step.number}>
              <Card className="flex h-full flex-col gap-3 p-5">
                <span
                  aria-hidden="true"
                  className="flex size-11 items-center justify-center rounded-full bg-primary text-lg font-bold text-primary-foreground"
                >
                  {step.number}
                </span>
                <h3 className="text-base font-semibold text-foreground">{step.title}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {step.description}
                </p>
              </Card>
            </li>
          ))}
        </ol>
      </section>

      {/* ============================ الجامعة ============================ */}
      <section className="border-t border-border bg-card">
        <div className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="grid gap-8 lg:grid-cols-2 lg:items-center">
            <div className="flex flex-col items-start gap-3">
              <h2 className="text-2xl font-bold text-foreground sm:text-3xl">
                البيئة الأكاديمية التجريبية
              </h2>
              <p className="max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                تُعرض المنصة حالياً على بيانات تجريبية لجامعة واحدة وكلية واحدة وتخصص واحد،
                والمستويات أربعة، مع دفعة واحدة لكل مستوى في البداية.
              </p>

              <Alert tone="info" title="ملاحظة">
                الأقسام والشعب لم تُحدَّد في المرجعية الرسمية، ولذلك لا تُعرض أسماء افتراضية لها.
              </Alert>
            </div>

            <Card className="p-5">
              <CardContent className="flex flex-col gap-3 p-0">
                <dl className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-[var(--radius-control)] bg-muted px-3 py-2.5">
                    <dt className="text-xs text-muted-foreground">الجامعة</dt>
                    <dd className="mt-0.5 text-sm font-semibold text-foreground">
                      {university?.name ?? "—"}
                    </dd>
                  </div>
                  <div className="rounded-[var(--radius-control)] bg-muted px-3 py-2.5">
                    <dt className="text-xs text-muted-foreground">الكلية</dt>
                    <dd className="mt-0.5 text-sm font-semibold text-foreground">
                      {college?.name ?? "—"}
                    </dd>
                  </div>
                  <div className="rounded-[var(--radius-control)] bg-muted px-3 py-2.5">
                    <dt className="text-xs text-muted-foreground">التخصص</dt>
                    <dd className="mt-0.5 text-sm font-semibold text-foreground">
                      {major?.name ?? "—"}
                    </dd>
                  </div>
                  <div className="rounded-[var(--radius-control)] bg-muted px-3 py-2.5">
                    <dt className="text-xs text-muted-foreground">الدرجة</dt>
                    <dd className="mt-0.5 text-sm font-semibold text-foreground">
                      {major?.degree ?? "—"}
                    </dd>
                  </div>
                </dl>

                <div className="flex flex-wrap items-center gap-2">
                  {levels.map((level) => (
                    <StatusBadge key={level.id} tone="primary" withIcon={false}>
                      {level.name}
                    </StatusBadge>
                  ))}
                </div>

                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Users className="size-4 shrink-0" aria-hidden="true" />
                  دفعة واحدة لكل مستوى في هذه المرحلة التجريبية.
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* ============================ CTA ============================ */}
      <section className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <Card elevation="raised" className="overflow-hidden">
          <div className="flex flex-col items-start gap-4 bg-primary px-6 py-10 text-primary-foreground sm:px-10 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-col gap-2">
              <h2 className="text-xl font-bold sm:text-2xl">جاهز للبدء؟</h2>
              <p className="max-w-xl text-sm leading-relaxed opacity-90">
                أنشئ حسابك التجريبي وحدّد انتسابك الأكاديمي للاطلاع على محتوى مستواك الدراسي.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button href="/register" variant="accent" size="lg">
                إنشاء حساب طالب
              </Button>
              <Button
                href="/login"
                size="lg"
                className="border border-white/30 bg-transparent text-primary-foreground hover:bg-white/10"
              >
                تسجيل الدخول
              </Button>
            </div>
          </div>
        </Card>
      </section>
    </div>
  );
}
