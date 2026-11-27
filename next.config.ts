import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

/**
 * نقرأ اسم المتغير العام فقط؛ لا نكتب نطاق Supabase يدوياً ولا نطبع أي قيمة.
 * إن غاب المتغير أو كان غير صالح لا نضيف مصدراً خارجياً، لأن التطبيق يعطّل
 * ميزات Supabase في المتصفح عند غيابه أصلاً.
 */
function supabaseHttpOrigins(): string[] {
  const value = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!value) return [];
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return [];
    return [url.origin];
  } catch {
    return [];
  }
}

const supabaseOrigins = supabaseHttpOrigins();
const supabaseConnectSources = [
  ...supabaseOrigins,
  ...supabaseOrigins.map((origin) =>
    origin.replace(/^https:/, "wss:").replace(/^http:/, "ws:"),
  ),
];

/**
 * CSP بدون nonce عن قصد: الوثيقة المحلية تنص على أن nonce يتطلب عرضاً
 * ديناميكياً لكل الصفحات وأن Partial Prerendering غير متوافق معه، بينما
 * `cacheComponents: true` مفعّل في هذا المشروع.
 * `'unsafe-inline'` مطلوب لسكربت الثيم في `layout.tsx` ولأنماط التقدم،
 * و`'unsafe-eval'` مسموح في التطوير فقط (كما في مثال الوثيقة المحلية).
 *
 * لا نضيف `upgrade-insecure-requests` عن قصد: كل الموارد same-origin أصلاً،
 * والتوجيه يرفع طلبات الصفحة (بما إرسال نموذج الدخول) إلى HTTPS حتى عندما تُخدَّم
 * الصفحة نفسها على `http` — فيفشل تسجيل الدخول على عناوين الشبكة المحلية HTTP
 * بخطأ ERR_SSL_PROTOCOL_ERROR بينما يعمل على localhost فقط. الحماية في الإنتاج
 * تظل عبر HSTS أدناه عندما تُقدَّم الصفحة فعلاً عبر HTTPS.
 */
const cspHeader = `
  default-src 'self';
  script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""};
  style-src 'self' 'unsafe-inline';
  img-src 'self' blob: data: ${supabaseOrigins.join(" ")};
  font-src 'self';
  connect-src 'self' ${supabaseConnectSources.join(" ")};
  object-src 'none';
  base-uri 'self';
  form-action 'self';
  frame-ancestors 'none';
  worker-src 'self';
`
  .replace(/\s{2,}/g, " ")
  .trim();

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // يُعطَّل التحميل المسبق الجزئي (Partial Prefetching) عمداً:
  // - هذا التطبيق لا يستهدف التنقّل الفوري: كل تخطيطات المساحات وصفحات الإدارة
  //   التي تقرأ الجلسة تُصرِّح `export const instant = false`.
  // - تفعيله (`true`) يرفع وضع القراءة المتزامنة (SyncIO) إلى `AllowedInDynamic`،
  //   فيُقاطَع أي استدعاء متزامن للوقت (`new Date()` / `Date.now()`) في مرحلة
  //   `ShellRuntime` ويُبلَّغ عنه، ما يقطع إشارة العرض ويُفشل استعلامات Supabase
  //   في وضع التطوير (ضجيج لا نهاية له في السجلات). القيمة `false` تُعيد الوضع إلى
  //   `AllowedInRuntimeOrDynamic` حيث تكون قراءات الوقت مسموحة في مرحلة الطلب.
  // - انظر `docs/phase-3/07-admin-ui.md` §7 (البند 5).
  // ملاحظة: ستُدمج الميزة إلزامياً في إصدار رئيسي قادم، وعندها يُعاد تقييم الأمر.
  partialPrefetching: false,
  // رفع ملفات المكتبة الإلكترونية (المرحلة الرابعة — المرحلة الفرعية F) يمرّ عبر
  // Server Action على شكل `multipart/form-data`. الحد الافتراضي لجسم إجراء الخادم
  // 1 م.ب فقط، فيُرفع إلى ٢١ م.ب: سقف التطبيق ٢٠ ميغابايت بالضبط مقبول،
  // ويبقى هامش ١ م.ب لترويسات multipart وحقول النموذج (الوثيقة المحلية تنص
  // على هامش ١٠–٢٠ ك.ب؛ ضبط القيمة على ٢٠ م.ب قد يكسر رفع ملف بهذا الحجم بالضبط).
  // كذلك يمرّ الطلب عبر الوسيط (`src/proxy.ts`) الذي يطابق `/admin/:path*`، وحد
  // تخزين جسمه الافتراضي ١٠ م.ب — أي أن رفعاً أكبر يُقتطع بصمت قبل وصوله إلى
  // الإجراء. لذلك يُرفع `proxyClientMaxBodySize` إلى ٢٢ م.ب (أعلى من حد الإجراء)
  // حتى تُرفض الزيادة في الطبقة الصحيحة ولا يُقتطع جسم قانوني صامتاً.
  experimental: {
    serverActions: {
      bodySizeLimit: "21mb",
    },
    proxyClientMaxBodySize: "22mb",
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: cspHeader },
          // دون includeSubDomains/preload لتفادي حظر نطاقات فرعية HTTPS غير مؤكدة.
          { key: "Strict-Transport-Security", value: "max-age=63072000" },
          // يطابق frame-ancestors 'none' في CSP، فلا يسمح بالتضمين حتى في المتصفحات القديمة.
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;
