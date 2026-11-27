"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { AtSign, ArrowLeft, Lock } from "lucide-react";
import { Alert } from "@/components/feedback/alert";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input, PasswordInput } from "@/components/ui/input";
import { productIdentity } from "@/config/product";
import { signInAction } from "./actions";

interface LoginValues {
  email: string;
  password: string;
}

type LoginErrors = Partial<Record<"email" | "password", string>>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function LoginForm() {
  const [pending, startTransition] = useTransition();

  const [values, setValues] = useState<LoginValues>({ email: "", password: "" });
  const [errors, setErrors] = useState<LoginErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);

  function update<K extends keyof LoginValues>(key: K, value: LoginValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
    setServerError(null);
  }

  function validate(): boolean {
    const next: LoginErrors = {};

    if (!values.email.trim()) next.email = "الرجاء إدخال البريد الإلكتروني.";
    else if (!EMAIL_PATTERN.test(values.email.trim()))
      next.email = "صيغة البريد الإلكتروني غير صحيحة. مثال: name@example.edu";

    if (!values.password) next.password = "الرجاء إدخال كلمة المرور.";
    else if (values.password.length < 6)
      next.password = "كلمة المرور يجب ألا تقل عن 6 أحرف.";

    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!validate()) return;

    setServerError(null);
    // الوسيط يضيف `redirectTo` عند تحويل الزائر من صفحة محمية إلى الدخول.
    // تُقرأ القيمة لحظة الإرسال من URL الحالي، ويتم التحقق من أمانها في الخادم.
    const requestedRedirect =
      new URLSearchParams(window.location.search).get("redirectTo") ?? undefined;
    startTransition(async () => {
      const result = await signInAction({
        email: values.email,
        password: values.password,
        redirectTo: requestedRedirect,
      });
      if (result.status === "error") {
        setServerError(result.message);
        if (result.fieldErrors) {
          setErrors(result.fieldErrors as LoginErrors);
        }
      }
      // عند النجاح يُعيد الإجراء التوجيه (redirect) ولا يصل التنفيذ إلى هنا.
    });
  }

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-1.5">
        <h1 className="text-2xl font-bold text-foreground">تسجيل الدخول</h1>
        <p className="text-sm text-muted-foreground">
          أدخل بياناتك للوصول إلى مساحتك الأكاديمية.
        </p>
      </header>

      {serverError && (
        <Alert tone="danger" title="تعذّر تسجيل الدخول">
          {serverError}
        </Alert>
      )}

      <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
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
          required
          labelAction={
            <Link
              href="/forgot-password"
              className="rounded text-xs font-medium text-accent transition-colors hover:underline"
            >
              نسيت كلمة المرور؟
            </Link>
          }
        >
          <PasswordInput
            name="password"
            autoComplete="current-password"
            startIcon={<Lock />}
            placeholder="••••••••"
            value={values.password}
            onChange={(event) => update("password", event.target.value)}
          />
        </FormField>

        <p className="text-xs text-muted-foreground">
          تُحفظ الجلسة في كوكيز المتصفح وفق إعدادات الخادم.
        </p>

        <Button type="submit" variant="accent" size="lg" fullWidth loading={pending}>
          تسجيل الدخول
        </Button>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        لا تملك حساباً؟{" "}
        <Link
          href="/register"
          className="rounded font-medium text-accent transition-colors hover:underline"
        >
          إنشاء حساب طالب
        </Link>
      </p>

      <Button href="/" variant="ghost" size="sm" icon={<ArrowLeft />} iconPosition="end">
        العودة إلى الرئيسية
      </Button>

      <p dir="ltr" className="pt-1 text-center text-[11px] text-muted-foreground">
        {productIdentity.developerCredit}
      </p>
    </div>
  );
}
