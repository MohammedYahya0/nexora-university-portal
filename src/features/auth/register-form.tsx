"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  AtSign,
  Check,
  GraduationCap,
  IdCard,
  Lock,
} from "lucide-react";
import { Alert } from "@/components/feedback/alert";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input, PasswordInput } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { StatusBadge } from "@/components/ui/status-badge";
import { cn } from "@/lib/utils";
import { cohorts, colleges, levels, majors, universities } from "@/data/mock";
import { signUpAction } from "./actions";

interface RegisterValues {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
  universityId: string;
  collegeId: string;
  majorId: string;
  levelId: string;
  cohortId: string;
}

type FieldKey = keyof RegisterValues;
type RegisterErrors = Partial<Record<FieldKey, string>>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const STEPS = [
  { id: 1, title: "المعلومات الشخصية" },
  { id: 2, title: "المعلومات الأكاديمية" },
] as const;

const initialValues: RegisterValues = {
  fullName: "",
  email: "",
  password: "",
  confirmPassword: "",
  universityId: "",
  collegeId: "",
  majorId: "",
  levelId: "",
  cohortId: "",
};

export function RegisterForm() {
  const [pending, startTransition] = useTransition();

  const [step, setStep] = useState<1 | 2>(1);
  const [values, setValues] = useState<RegisterValues>(initialValues);
  const [errors, setErrors] = useState<RegisterErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  function update<K extends FieldKey>(key: K, value: RegisterValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
    setServerError(null);
  }

  /** خيارات متدرجة: تُبنى من طبقة البيانات التجريبية فقط */
  const collegeOptions = useMemo(
    () =>
      colleges
        .filter((college) => !values.universityId || college.universityId === values.universityId)
        .map((college) => ({ value: college.id, label: college.name })),
    [values.universityId],
  );

  const majorOptions = useMemo(
    () =>
      majors
        .filter((major) => !values.collegeId || major.collegeId === values.collegeId)
        .map((major) => ({ value: major.id, label: `${major.name} — ${major.degree}` })),
    [values.collegeId],
  );

  const cohortOptions = useMemo(() => {
    if (!values.levelId) return [];
    const levelName = levels.find((level) => level.id === values.levelId)?.name;
    return cohorts
      .filter((cohort) => cohort.levelId === values.levelId)
      .map((cohort) => ({
        value: cohort.id,
        label: levelName ? `${cohort.name} — ${levelName}` : `${cohort.name} (${cohort.academicYear})`,
      }));
  }, [values.levelId]);

  function validateStepOne(): boolean {
    const next: RegisterErrors = {};

    if (!values.fullName.trim()) next.fullName = "الرجاء إدخال الاسم الكامل.";
    else if (values.fullName.trim().split(/\s+/).length < 2)
      next.fullName = "أدخل الاسم الأول واسم العائلة على الأقل.";

    if (!values.email.trim()) next.email = "الرجاء إدخال البريد الإلكتروني.";
    else if (!EMAIL_PATTERN.test(values.email.trim()))
      next.email = "صيغة البريد الإلكتروني غير صحيحة. مثال: name@example.edu";

    if (!values.password) next.password = "الرجاء إدخال كلمة المرور.";
    else if (values.password.length < 8)
      next.password = "كلمة المرور يجب ألا تقل عن 8 أحرف.";

    if (!values.confirmPassword) next.confirmPassword = "الرجاء تأكيد كلمة المرور.";
    else if (values.confirmPassword !== values.password)
      next.confirmPassword = "كلمتا المرور غير متطابقتين.";

    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function validateStepTwo(): boolean {
    const next: RegisterErrors = {};

    if (!values.universityId) next.universityId = "اختر الجامعة.";
    if (!values.collegeId) next.collegeId = "اختر الكلية.";
    if (!values.majorId) next.majorId = "اختر التخصص.";
    if (!values.levelId) next.levelId = "اختر المستوى الدراسي.";
    if (!values.cohortId) next.cohortId = "اختر الدفعة.";

    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function goNext() {
    if (validateStepOne()) {
      setStep(2);
      setErrors({});
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!validateStepTwo()) return;

    setServerError(null);
    startTransition(async () => {
      const result = await signUpAction({ ...values });
      if (result.status === "error") {
        setServerError(result.message);
        if (result.fieldErrors) {
          setErrors(result.fieldErrors as RegisterErrors);
        }
        return;
      }
      setSuccess(result.message);
    });
  }

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-1.5">
        <h1 className="text-2xl font-bold text-foreground">إنشاء حساب طالب</h1>
        <p className="text-sm text-muted-foreground">
          خطوتان فقط لإنشاء حسابك وتحديد انتسابك الأكاديمي.
        </p>
      </header>

      <Alert tone="warning" title="تنبيه: خيارات أكاديمية تجريبية">
        قوائم الجامعة والكلية والتخصص والمستوى والدفعة في هذا النموذج بيانات عرض تجريبية، وليست
        سجلاً أكاديمياً رسمياً. اختيارها لا ينشئ انتساباً فعلياً؛ يُعتمد الانتساب لاحقاً من
        إدارة الكلية قبل ظهور بيانات مساحة الطالب.
      </Alert>

      {/* مؤشر الخطوات */}
      <ol aria-label="خطوات التسجيل" className="flex items-center gap-2">
        {STEPS.map((item, index) => {
          const isActive = step === item.id;
          const isComplete = step > item.id;

          return (
            <li key={item.id} className="flex flex-1 items-center gap-2">
              <span
                aria-current={isActive ? "step" : undefined}
                className={cn(
                  "flex size-8 shrink-0 items-center justify-center rounded-full border text-sm font-semibold tabular-nums",
                  isComplete && "border-accent bg-accent text-accent-foreground",
                  isActive && !isComplete && "border-primary bg-primary text-primary-foreground",
                  !isActive && !isComplete && "border-border bg-card text-muted-foreground",
                )}
              >
                {isComplete ? <Check className="size-4" aria-hidden="true" /> : item.id}
              </span>

              <span
                className={cn(
                  "min-w-0 flex-1 truncate text-xs font-medium sm:text-sm",
                  isActive ? "text-foreground" : "text-muted-foreground",
                )}
              >
                {item.title}
                <span className="sr-only">
                  {isComplete ? " — مكتملة" : isActive ? " — الخطوة الحالية" : " — لم تُكمل بعد"}
                </span>
              </span>

              {index < STEPS.length - 1 && (
                <span aria-hidden="true" className="h-px w-6 shrink-0 bg-border sm:w-10" />
              )}
            </li>
          );
        })}
      </ol>

      {serverError && (
        <Alert tone="danger" title="تعذّر إنشاء الحساب">
          {serverError}
        </Alert>
      )}

      {success ? (
        <div className="flex flex-col gap-4">
          <Alert tone="success" title="تم إنشاء الحساب">
            {success}
          </Alert>

          <Alert tone="info" title="الخطوة التالية">
            انتسابك الأكاديمي المختار يُعتمد من إدارة الكلية قبل ظهور مقرراتك. هذا قرار إداري
            معلّق في هذه المرحلة، ولم يُنشأ انتساب تلقائي.
          </Alert>

          <div className="flex flex-wrap gap-2">
            <Button href="/login" variant="accent" icon={<ArrowLeft />} iconPosition="end">
              الانتقال لتسجيل الدخول
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setValues(initialValues);
                setErrors({});
                setServerError(null);
                setSuccess(null);
                setStep(1);
              }}
            >
              تعبئة النموذج من جديد
            </Button>
          </div>
        </div>
      ) : (
        <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
          {step === 1 ? (
            <>
              <FormField label="الاسم الكامل" error={errors.fullName} required>
                <Input
                  name="fullName"
                  autoComplete="name"
                  startIcon={<IdCard />}
                  placeholder="مثال: ريم عبدالله الشميري"
                  value={values.fullName}
                  onChange={(event) => update("fullName", event.target.value)}
                />
              </FormField>

              <FormField label="البريد الإلكتروني" error={errors.email} required>
                <Input
                  type="email"
                  name="email"
                  autoComplete="email"
                  ltr
                  startIcon={<AtSign />}
                  placeholder="name@example.edu"
                  value={values.email}
                  onChange={(event) => update("email", event.target.value)}
                />
              </FormField>

              <FormField
                label="كلمة المرور"
                error={errors.password}
                hint="8 أحرف على الأقل."
                required
              >
                <PasswordInput
                  name="password"
                  autoComplete="new-password"
                  startIcon={<Lock />}
                  value={values.password}
                  onChange={(event) => update("password", event.target.value)}
                />
              </FormField>

              <FormField label="تأكيد كلمة المرور" error={errors.confirmPassword} required>
                <PasswordInput
                  name="confirmPassword"
                  autoComplete="new-password"
                  startIcon={<Lock />}
                  value={values.confirmPassword}
                  onChange={(event) => update("confirmPassword", event.target.value)}
                />
              </FormField>

              <div className="flex flex-col gap-2 sm:flex-row">
                <Button
                  type="button"
                  variant="accent"
                  onClick={goNext}
                  icon={<ArrowLeft />}
                  iconPosition="end"
                  className="sm:w-auto"
                  fullWidth
                >
                  التالي: المعلومات الأكاديمية
                </Button>
                <Button href="/login" variant="ghost" fullWidth className="sm:w-auto">
                  لدي حساب بالفعل
                </Button>
              </div>
            </>
          ) : (
            <>
              <FormField label="الجامعة" error={errors.universityId} required>
                <Select
                  name="universityId"
                  placeholder="اختر الجامعة"
                  value={values.universityId}
                  options={universities.map((item) => ({ value: item.id, label: item.name }))}
                  onChange={(event) => {
                    update("universityId", event.target.value);
                    update("collegeId", "");
                    update("majorId", "");
                  }}
                />
              </FormField>

              <FormField label="الكلية" error={errors.collegeId} required>
                <Select
                  name="collegeId"
                  placeholder="اختر الكلية"
                  value={values.collegeId}
                  options={collegeOptions}
                  onChange={(event) => {
                    update("collegeId", event.target.value);
                    update("majorId", "");
                  }}
                />
              </FormField>

              <FormField label="التخصص" error={errors.majorId} required>
                <Select
                  name="majorId"
                  placeholder="اختر التخصص"
                  value={values.majorId}
                  options={majorOptions}
                  onChange={(event) => update("majorId", event.target.value)}
                />
              </FormField>

              <FormField label="المستوى الدراسي" error={errors.levelId} required>
                <Select
                  name="levelId"
                  placeholder="اختر المستوى"
                  value={values.levelId}
                  options={levels.map((item) => ({ value: item.id, label: item.name }))}
                  onChange={(event) => {
                    update("levelId", event.target.value);
                    update("cohortId", "");
                  }}
                />
              </FormField>

              <FormField
                label="الدفعة"
                error={errors.cohortId}
                hint="اختر المستوى أولاً، ثم تظهر الدفعة الواحدة المرتبطة به."
                required
              >
                <Select
                  name="cohortId"
                  placeholder="اختر الدفعة"
                  value={values.cohortId}
                  options={cohortOptions}
                  disabled={!values.levelId}
                  onChange={(event) => update("cohortId", event.target.value)}
                />
              </FormField>

              <Alert tone="warning" title="ملاحظة على البيانات">
                الأقسام والشعب لم تُحدَّد في المرجعية الرسمية، ولذلك لا تُطلب في هذا النموذج ولا
                تُخترع أسماؤها.
              </Alert>

              <div className="flex flex-col gap-2 sm:flex-row">
                <Button type="submit" variant="accent" loading={pending} fullWidth className="sm:w-auto">
                  إنشاء الحساب
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setStep(1);
                    setErrors({});
                  }}
                  icon={<ArrowRight />}
                  fullWidth
                  className="sm:w-auto"
                >
                  رجوع
                </Button>
              </div>
            </>
          )}
        </form>
      )}

      <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4 text-xs text-muted-foreground">
        <StatusBadge tone="neutral" withIcon={false}>
          انتساب معلّق
        </StatusBadge>
        <span className="inline-flex items-center gap-1">
          <GraduationCap className="size-3.5" aria-hidden="true" />
          يُعتمد الانتساب الأكاديمي من الإدارة قبل تفعيل مساحة الطالب.
        </span>
      </div>

      <p className="text-center text-sm text-muted-foreground">
        لديك حساب؟{" "}
        <Link
          href="/login"
          className="rounded font-medium text-accent transition-colors hover:underline"
        >
          تسجيل الدخول
        </Link>
      </p>
    </div>
  );
}
