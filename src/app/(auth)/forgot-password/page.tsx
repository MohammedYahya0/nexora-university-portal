import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/features/auth/forgot-password-form";

export const metadata: Metadata = {
  title: "استعادة كلمة المرور",
  description: "استعادة كلمة مرور حساب الطالب في بوابتي الجامعية.",
};

export default function ForgotPasswordPage() {
  return <ForgotPasswordForm />;
}
