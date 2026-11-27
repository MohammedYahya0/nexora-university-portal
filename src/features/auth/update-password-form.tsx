"use client";

/**
 * نموذج إعادة تعيين كلمة المرور بعد اتباع رابط الاستعادة.
 *
 * الأمان:
 * - الجلسة تُكتشف في المتصفح من رابط Supabase عبر عميل SSR، ثم يُحوَّل
 *   التحديث إلى Server Action يتحقق من المدخلات ويستخدم عميل الجلسة.
 * - لا تُرسل أي رموز الاستعادة إلى خادم التطبيق صراحةً، ولا تُخزَّن في الحالة.
 */
import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowLeft, KeyRound } from "lucide-react";
import { Alert } from "@/components/feedback/alert";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { PasswordInput } from "@/components/ui/input";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { updatePasswordAction } from "./actions";

type SessionState = "checking" | "ready" | "missing";

export function UpdatePasswordForm() {
  const [pending, startTransition] = useTransition();
  const [sessionState, setSessionState] = useState<SessionState>(
    isSupabaseConfigured() ? "checking" : "missing",
  );
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | undefined>(undefined);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;

    let active = true;
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active && session) setSessionState("ready");
    });

    supabase.auth.getSession()
      .then(({ data: sessionData }) => {
        if (!active) return;
        // رابط غير صالح أو منتهٍ يُحلّ بجلسة فارغة؛ يجب ألا يبقى المستخدم في حالة «جارٍ التحقق».
        setSessionState(sessionData.session ? "ready" : "missing");
      })
      .catch(() => {
        if (active) setSessionState("missing");
      });

    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (password.length < 8) {
      setError("كلمة المرور يجب ألا تقل عن 8 أحرف.");
      return;
    }
    if (confirmPassword !== password) {
      setError("كلمتا المرور غير متطابقتين.");
      return;
    }

    setError(undefined);
    startTransition(async () => {
      const result = await updatePasswordAction({ password, confirmPassword });
      if (result.status === "error") {
        setError(result.fieldErrors?.password ?? result.fieldErrors?.confirmPassword ?? result.message);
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
          <KeyRound className="size-5" />
        </span>
        <h1 className="text-2xl font-bold text-foreground">إعادة تعيين كلمة المرور</h1>
        <p className="text-sm text-muted-foreground">
          اختر كلمة مرور جديدة لا تقل عن 8 أحرف لحسابك.
        </p>
      </header>

      {sessionState === "checking" && (
        <p role="status" className="text-sm text-muted-foreground">
          جارٍ التحقق من رابط الاستعادة...
        </p>
      )}

      {sessionState === "missing" && (
        <div className="flex flex-col gap-4">
          <Alert tone="danger" title="تعذّر إتمام الاستعادة">
            رابط الاستعادة غير صالح أو منتهٍ، أو أن المصادقة غير مهيأة على هذا الخادم.
          </Alert>
          <div className="flex flex-wrap gap-2">
            <Button href="/forgot-password" variant="accent" icon={<ArrowLeft />} iconPosition="end">
              طلب رابط جديد
            </Button>
            <Button href="/login" variant="outline">
              تسجيل الدخول
            </Button>
          </div>
        </div>
      )}

      {sessionState === "ready" && success && (
        <div className="flex flex-col gap-4">
          <Alert tone="success" title="تم تحديث كلمة المرور">
            {success}
          </Alert>
          <Button href="/login" variant="accent" icon={<ArrowLeft />} iconPosition="end">
            العودة لتسجيل الدخول
          </Button>
        </div>
      )}

      {sessionState === "ready" && !success && (
        <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
          <FormField label="كلمة المرور الجديدة" error={error} required>
            <PasswordInput
              name="password"
              autoComplete="new-password"
              placeholder="8 أحرف على الأقل"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                setError(undefined);
              }}
            />
          </FormField>

          <FormField label="تأكيد كلمة المرور" required>
            <PasswordInput
              name="confirmPassword"
              autoComplete="new-password"
              placeholder="أعد إدخال كلمة المرور"
              value={confirmPassword}
              onChange={(event) => {
                setConfirmPassword(event.target.value);
                setError(undefined);
              }}
            />
          </FormField>

          <Button type="submit" variant="accent" size="lg" fullWidth loading={pending}>
            حفظ كلمة المرور الجديدة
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
    </div>
  );
}
