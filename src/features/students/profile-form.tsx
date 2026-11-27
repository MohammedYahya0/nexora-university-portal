"use client";

import { useState } from "react";
import { AtSign, IdCard, Lock, Save, UserRound } from "lucide-react";
import { Alert } from "@/components/feedback/alert";
import { useToast } from "@/components/feedback/toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { StatusBadge, accountStatusLabel, accountStatusTone } from "@/components/ui/status-badge";
import { useSimulatedSubmit } from "@/features/auth/use-simulated-submit";
import type { Student } from "@/types";

export interface ProfileFormProps {
  student: Student;
  academic: {
    universityName: string;
    collegeName: string;
    majorName: string;
    levelName: string;
    cohortName: string;
    academicYear: string;
  };
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function ProfileForm({ student, academic }: ProfileFormProps) {
  const { toast } = useToast();
  const { loading, run } = useSimulatedSubmit();

  const [fullName, setFullName] = useState(student.fullName);
  const [email, setEmail] = useState(student.email);
  const [errors, setErrors] = useState<{ fullName?: string; email?: string }>({});

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const next: { fullName?: string; email?: string } = {};
    if (!fullName.trim()) next.fullName = "الرجاء إدخال الاسم الكامل.";
    if (!email.trim()) next.email = "الرجاء إدخال البريد الإلكتروني.";
    else if (!EMAIL_PATTERN.test(email.trim()))
      next.email = "صيغة البريد الإلكتروني غير صحيحة. مثال: name@example.edu";

    setErrors(next);
    if (Object.keys(next).length > 0) return;

    run(() => {
      toast({
        title: "الحفظ غير مفعّل",
        description: "لم يتم حفظ أي تغيير لأن الاتصال بقاعدة البيانات غير متاح في هذه المرحلة.",
        tone: "info",
      });
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle level={2}>المعلومات الشخصية</CardTitle>
        </CardHeader>
        <CardContent>
          <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="الاسم الكامل" error={errors.fullName} required>
                <Input
                  name="fullName"
                  autoComplete="name"
                  startIcon={<UserRound />}
                  value={fullName}
                  onChange={(event) => {
                    setFullName(event.target.value);
                    setErrors((current) => ({ ...current, fullName: undefined }));
                  }}
                />
              </FormField>

              <FormField label="البريد الإلكتروني" error={errors.email} required>
                <Input
                  type="email"
                  name="email"
                  autoComplete="email"
                  ltr
                  startIcon={<AtSign />}
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    setErrors((current) => ({ ...current, email: undefined }));
                  }}
                />
              </FormField>

              <FormField label="الرقم الجامعي" hint="لا يمكن تعديل الرقم الجامعي.">
                <Input
                  name="studentNumber"
                  ltr
                  readOnly
                  startIcon={<IdCard />}
                  value={student.studentNumber}
                  className="bg-muted"
                />
              </FormField>

              <FormField label="حالة الحساب">
                <div className="flex h-10 items-center">
                  <StatusBadge tone={accountStatusTone[student.status] ?? "neutral"}>
                    {accountStatusLabel[student.status] ?? "غير معروفة"}
                  </StatusBadge>
                </div>
              </FormField>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit" variant="accent" icon={<Save />} loading={loading}>
                حفظ التغييرات
              </Button>
              <Button href="/forgot-password" variant="outline" icon={<Lock />}>
                استعادة كلمة المرور
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle level={2}>الانتساب الأكاديمي</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-3 sm:grid-cols-2">
            {[
              { label: "الجامعة", value: academic.universityName },
              { label: "الكلية", value: academic.collegeName },
              { label: "التخصص", value: academic.majorName },
              { label: "المستوى", value: academic.levelName },
              { label: "الدفعة", value: academic.cohortName },
              { label: "العام الأكاديمي", value: academic.academicYear, ltr: true },
            ].map((row) => (
              <div
                key={row.label}
                className="flex flex-col gap-0.5 rounded-[var(--radius-control)] bg-muted px-3 py-2.5"
              >
                <dt className="text-xs text-muted-foreground">{row.label}</dt>
                <dd className={row.ltr ? "dir-ltr text-sm font-medium text-foreground" : "text-sm font-medium text-foreground"}>
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>

          <Alert tone="info" title="تعديل الانتساب" className="mt-4">
            تغيير الجامعة أو الكلية أو التخصص يتطلب مراجعة إدارية في النظام الفعلي، ولذلك لا يُتاح
            التعديل المباشر هنا.
          </Alert>
        </CardContent>
      </Card>
    </div>
  );
}
