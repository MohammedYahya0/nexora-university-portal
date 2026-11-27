"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { AtSign, ArrowLeft, Mail } from "lucide-react";
import { Alert } from "@/components/feedback/alert";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { forgotPasswordAction } from "./actions";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function ForgotPasswordForm() {
  const [pending, startTransition] = useTransition();

  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | undefined>(undefined);
  const [success, setSuccess] = useState<string | null>(null);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmed = email.trim();
    if (!trimmed) {
      setError("الرجاء إدخال البريد الإلكتروني.");
      return;
    }
    if (!EMAIL_PATTERN.test(trimmed)) {
      setError("صيغة البريد الإلكتروني غير صحيحة. مثال: name@example.edu");
      return;
    }

    setError(undefined);
    setSuccess(null);
    startTransition(async () => {
      const result = await forgotPasswordAction({ email: trimmed });
      if (result.status === "error") {
        setError(result.fieldErrors?.email ?? result.message);
        return;
      }
      setSuccess(result.message);
    });
  }

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-1.5">
        <span
          aria-hidden="true"
          className="flex size-11 items-center justify-center rounded-[var(--radius-control)] bg-primary-50 text-primary-700 dark:bg-primary-900 dark:text-primary-100"
        >
          <Mail className="size-5" />
        </span>
        <h1 className="text-2xl font-bold text-foreground">استعادة كلمة المرور</h1>
        <p className="text-sm text-muted-foreground">
          أدخل بريدك الإلكتروني وسنرسل لك رابط إعادة التعيين.
        </p>
      </header>

      {success ? (
        <div className="flex flex-col gap-4">
          <Alert tone="success" title="تم إرسال الطلب">
            {success}
          </Alert>

          <div className="flex flex-wrap gap-2">
            <Button href="/login" variant="accent" icon={<ArrowLeft />} iconPosition="end">
              العودة لتسجيل الدخول
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setEmail("");
                setSuccess(null);
              }}
            >
              استخدام بريد آخر
            </Button>
          </div>
        </div>
      ) : (
        <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
          <FormField label="البريد الإلكتروني" error={error} required>
            <Input
              type="email"
              name="email"
              autoComplete="email"
              ltr
              startIcon={<AtSign />}
              placeholder="name@example.edu"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                setError(undefined);
              }}
            />
          </FormField>

          <Button type="submit" variant="accent" size="lg" fullWidth loading={pending}>
            إرسال رابط الاستعادة
          </Button>
        </form>
      )}

      <p className="text-center text-sm text-muted-foreground">
        تذكرت كلمة المرور؟{" "}
        <Link
          href="/login"
          className="rounded font-medium text-accent transition-colors hover:underline"
        >
          تسجيل الدخول
        </Link>
      </p>

      <p className="text-center text-sm text-muted-foreground">
        لا تملك حساباً؟{" "}
        <Link
          href="/register"
          className="rounded font-medium text-accent transition-colors hover:underline"
        >
          إنشاء حساب طالب
        </Link>
      </p>
    </div>
  );
}
