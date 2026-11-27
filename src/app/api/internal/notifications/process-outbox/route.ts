import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { processOutbox } from "@/features/notifications/server/send";

/**
 * نقطة داخلية لمعالجة طابور Push — المرحلة الخامسة (الخطوة E).
 *
 * هذه نقطة HTTP عامة تقنياً، لذا الحماية هنا ذاتية ولا تعتمد على الوسيط
 * (`proxy.ts` يغطي صفحات admin/student/delegate فقط). المصادقة بسر مشترك
 * مُرسَل كـ`Authorization: Bearer <secret>` مع مقارنة ثابتة الزمن.
 *
 * لا يستدعيها أي كود عميل؛ تُنادى من جدولة خارجية يهيّئها مالك المشروع.
 * الاستجابات موحّدة ولا تكشف تفاصيل داخلية أو أسراراً أو عناوين أجهزة.
 *
 * تحديد المعدل (المرحلة السادسة — R-15): خمسة طلبات لكل دقيقة لكل رمز.
 * المفتاح هو تجزئة SHA-256 للرمز فقط — لا الرمز الخام ولا عنوان الجهاز.
 *
 * ⚠️ تحفّظ: العدّاد في الذاكرة لكل نسخة من الخادم ولا يُشارك بين النسخ،
 * ويُصفّر عند إعادة التشغيل. حماية الإنتاج تحتاج حدّاً على مستوى المضيف
 * أو جدول عدّاد في قاعدة البيانات (ترحيل جديد ينتظر موافقة منفصلة).
 *
 * ملاحظة Next.js 16: مع Cache Components لا تُصدَّر `dynamic` ولا `runtime`؛
 * Route Handlers غير مخزّنة افتراضياً.
 */

const HARD_LIMIT = 100;
const RATE_WINDOW_MS = 60_000;
const RATE_MAX = 5;

/** مفاتيحها تجزئة الرمز فقط — أبداً الرمز الخام أو عنوان الجهاز. */
const rateBuckets = new Map<string, { start: number; count: number }>();

function bearerDigest(provided: string): Buffer {
  return createHash("sha256").update(provided).digest();
}

/** يستقبل التجزئة جاهزة حتى لا نُجزّئ الرمز مرتين ولا نُبقيه في متغيّر إضافي. */
function secretMatches(providedDigest: Buffer, expected: string): boolean {
  const expectedDigest = createHash("sha256").update(expected).digest();
  return timingSafeEqual(providedDigest, expectedDigest);
}

function takeRateSlot(key: string, now: number): { allowed: boolean; retryAfter: number } {
  // حماية بسيطة من نمو الخريطة عند تدوير الأسرار؛ العدّاد لا يُسجَّل ولا يُطبع.
  if (rateBuckets.size > 16) rateBuckets.clear();
  const bucket = rateBuckets.get(key);
  if (!bucket || now - bucket.start >= RATE_WINDOW_MS) {
    rateBuckets.set(key, { start: now, count: 1 });
    return { allowed: true, retryAfter: 0 };
  }
  if (bucket.count >= RATE_MAX) {
    return {
      allowed: false,
      retryAfter: Math.max(1, Math.ceil((bucket.start + RATE_WINDOW_MS - now) / 1000)),
    };
  }
  bucket.count += 1;
  return { allowed: true, retryAfter: 0 };
}

function readBearer(request: NextRequest): string | null {
  const header = request.headers.get("authorization");
  if (!header) return null;
  const match = /^Bearer\s+(.+)$/i.exec(header);
  return match?.[1] ?? null;
}

export async function POST(request: NextRequest) {
  const provided = readBearer(request);
  const expected = process.env.NOTIFICATION_OUTBOX_SECRET;
  const providedDigest = provided ? bearerDigest(provided) : null;
  // غياب السر أو عدم تطابقه يُرفض قبل أي فحص معدل، فلا يتسرّب حالة العدّاد لغير المصادَق.
  if (!providedDigest || !expected || !secretMatches(providedDigest, expected)) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  const rate = takeRateSlot(providedDigest.toString("hex"), Date.now());
  if (!rate.allowed) {
    return NextResponse.json(
      { ok: false, error: "rate_limited" },
      {
        status: 429,
        headers: {
          "Retry-After": String(rate.retryAfter),
          "Cache-Control": "no-store",
        },
      },
    );
  }

  let limit = 20;
  try {
    const body = (await request.json()) as { limit?: unknown } | null;
    if (body && typeof body.limit === "number" && Number.isFinite(body.limit)) {
      limit = Math.max(1, Math.min(HARD_LIMIT, Math.trunc(body.limit)));
    }
  } catch {
    // جسم فارغ أو غير JSON: نستخدم الحد الافتراضي بدل رفض الطلب.
  }

  try {
    const result = await processOutbox({ limit });
    if (!result.configured) {
      return NextResponse.json(
        { ok: false, error: "not_configured" },
        { status: 503 },
      );
    }
    return NextResponse.json({ ok: true, ...result });
  } catch {
    // لا تُعاد رسالة الخطأ الأصلية ولا أي تفصيل داخلي.
    console.error("[notifications] فشل غير متوقع أثناء معالجة Outbox.");
    return NextResponse.json({ ok: false, error: "internal_error" }, { status: 500 });
  }
}
