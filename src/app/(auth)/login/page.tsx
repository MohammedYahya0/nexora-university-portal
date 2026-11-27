import type { Metadata } from "next";
import { productIdentity } from "@/config/product";
import { LoginForm } from "@/features/auth/login-form";

export const metadata: Metadata = {
  title: "تسجيل الدخول",
  description: `تسجيل الدخول إلى ${productIdentity.name} — ${productIdentity.attribution}.`,
};

export default function LoginPage() {
  return <LoginForm />;
}
