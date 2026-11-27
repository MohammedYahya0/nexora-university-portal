import type { Metadata } from "next";
import { RegisterForm } from "@/features/auth/register-form";

export const metadata: Metadata = {
  title: "إنشاء حساب طالب",
  description: "إنشاء حساب طالب في بوابتي الجامعية عبر خدمة المصادقة الآمنة.",
};

export default function RegisterPage() {
  return <RegisterForm />;
}
