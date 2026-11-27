/**
 * الوسيط (Proxy) — المرحلة الثالثة.
 *
 * في Next.js 16 استُبدل `middleware.ts` بـ`proxy.ts` (تصدير `proxy`). يعمل هذا
 * الملف قبل عرض المسارات لأداء مهمتين:
 *
 * 1. تحديث جلسة Supabase على الكوكيز (ضروري لعمل SSR بشكل صحيح).
 * 2. حماية المسارات: `/admin` و`/delegate` و`/student` و`/notifications`
 *    و`/settings/notifications` تتطلب تسجيل دخول (المرحلة الخامسة — F).
 *
 * ⚠️ قاعدة أمنية: هذا الوسيط يحمي **الصفحات** فقط. استدعاءات Server Functions
 * تُرسَل كطلبات POST إلى مسار الصفحة نفسها، لذلك **يجب** أن يتحقق كل Server
 * Action من التفويض بنفسه ولا يعتمد على هذا الوسيط وحده.
 */

import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

/** المسارات المحمية (تتطلب جلسة). */
const PROTECTED_PREFIXES = [
  "/admin",
  "/delegate",
  "/student",
  "/notifications",
  "/settings/notifications",
] as const;

/** صفحات المصادقة — يُحوَّل عنها المستخدم المسجَّل دخوله. */
const AUTH_PAGES = ["/login", "/register", "/forgot-password"] as const;

function matchesPrefix(pathname: string, prefixes: readonly string[]): boolean {
  return prefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/**
 * عند التحويل يجب نقل كوكيز الجلسة التي حدّثها `getUser()` إلى استجابة التوجيه،
 * وإلا ضاعت تجديدات الرمز أو عمليات المسح وبقيت كوكيز قديمة في المتصفح (حلقات دخول).
 */
function withSessionCookies(target: NextResponse, source: NextResponse): NextResponse {
  for (const cookie of source.cookies.getAll()) {
    target.cookies.set(cookie);
  }
  return target;
}

export async function proxy(request: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabasePublishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  // إن لم تُهيَّأ البيئة، لا نمنع الوصول (الواجهات ستعرض حالة "غير مهيأة").
  if (!supabaseUrl || !supabasePublishableKey) {
    return NextResponse.next({ request });
  }

  const { pathname } = request.nextUrl;
  let response = NextResponse.next({ request });

  const supabase = createServerClient(supabaseUrl, supabasePublishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  // مهم: `getUser()` يتحقق من الرمز مع خادم Supabase ويُحدّث الجلسة عند الحاجة.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (matchesPrefix(pathname, PROTECTED_PREFIXES) && !user) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirectTo", pathname);
    return withSessionCookies(NextResponse.redirect(loginUrl), response);
  }

  if (matchesPrefix(pathname, AUTH_PAGES) && user) {
    return withSessionCookies(NextResponse.redirect(new URL("/", request.url)), response);
  }

  return response;
}

export const config = {
  matcher: [
    "/admin/:path*",
    "/delegate/:path*",
    "/student/:path*",
    "/notifications",
    "/notifications/:path*",
    "/settings/notifications/:path*",
    "/login",
    "/register",
    "/forgot-password",
  ],
};
