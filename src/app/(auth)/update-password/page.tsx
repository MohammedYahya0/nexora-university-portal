import type { Metadata } from "next";
import { UpdatePasswordForm } from "@/features/auth/update-password-form";

export const metadata: Metadata = {
  title: "إعادة تعيين كلمة المرور",
  description: "إعادة تعيين كلمة المرور بعد اتباع رابط الاستعادة.",
};

export default function UpdatePasswordPage() {
  return <UpdatePasswordForm />;
}
