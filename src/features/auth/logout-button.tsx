"use client";

import { useTransition } from "react";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { signOutAction } from "./actions";

/**
 * زر تسجيل الخروج — يستدعي Server Action ينهي جلسة Supabase ثم يعيد التوجيه.
 */
export function LogoutButton() {
  const [pending, startTransition] = useTransition();

  return (
    <Button
      variant="outline"
      size="sm"
      fullWidth
      loading={pending}
      icon={<LogOut />}
      onClick={() => startTransition(async () => void (await signOutAction()))}
    >
      تسجيل الخروج
    </Button>
  );
}
