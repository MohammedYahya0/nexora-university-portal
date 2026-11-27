import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * عميل Supabase للخادم (Server Client) — للاستخدام داخل Server Components
 * و Route Handlers و Server Actions.
 *
 * ملاحظات أمنية:
 * - يقرأ فقط متغيرات البيئة العامة (NEXT_PUBLIC_*). لا يُستخدم هنا أي مفتاح
 *   سري في هذه المرحلة.
 * - لا تُطبع أي قيمة من متغيرات البيئة في السجلات.
 *
 * ملاحظة نطاق:
 * - طبقة الكوكيز أدناه هي الحد الأدنى المطلوب ليعمل نمط Supabase SSR
 *   الرسمي. لا يوجد هنا أي منطق مصادقة أو حماية مسارات أو جلسات.
 *
 * @returns عميل Supabase، أو `null` إذا كانت متغيرات البيئة ناقصة.
 */
export async function createClient(): Promise<SupabaseClient | null> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabasePublishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !supabasePublishableKey) {
    if (process.env.NODE_ENV !== "production") {
      console.warn(
        "[supabase] متغيرات البيئة العامة غير مهيأة على الخادم. " +
          "انسخ .env.example إلى .env.local واملأ القيم من لوحة تحكم Supabase.",
      );
    }
    return null;
  }

  const cookieStore = await cookies();

  return createServerClient(supabaseUrl, supabasePublishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch (error) {
          // في Server Components الكوكيز للقراءة فقط، فيُحدَّث الجلسة من الوسيط.
          // لكن في Server Action أو Route Handler يعني الخطأ أن الجلسة لم تُحفظ؛
          // نسجّله حتى لا يمرّ الأمر بصمت.
          console.error("[supabase] failed to set auth cookie", error);
        }
      },
    },
  });
}
