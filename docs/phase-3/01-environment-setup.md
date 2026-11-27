# المرحلة الثالثة — إعداد بيئة Supabase السحابية

> ## ✅ الحالة: **مُهيَّأة ومُتحقَّق منها**
>
> رُبط المشروع بمشروع Supabase السحابي `heodsehjieqfdvccelxc`، وطُبِّقت ترحيلات
> المرحلة الثانية (001–009) وبيانات التأسيس فعلياً بتاريخ **2026-11-17** عبر
> **Management API**. النتائج: 18 جدولاً، 38 سياسة، RLS على الجميع، **88/88 فحصاً
> ناجحاً**، وتحقّق idempotency بإعادة تشغيل كاملة. التفاصيل في
> `docs/phase-2/07-test-report.md`.

> **الغرض:** ربط المشروع بمشروع Supabase سحابي وتطبيق ترحيلات المرحلة الثانية
> (001–009) وبيانات التأسيس (seed)، تمهيداً لتنفيذ المرحلة الثالثة والتحقق منها.
>
> **قاعدة أمنية:** لا تُرسل أي مفتاح **سري** (Service Role / Secret / كلمة مرور
> القاعدة) في المحادثة، ولا يُرفع `.env.local` إلى Git. القيم المطلوبة هنا **عامة**.

---

## 1. ما تحتاجه من لوحة Supabase

من `Project Settings → API` (أو `Data API`):

| المتغير | النوع | مثال الشكل |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | عام | `https://<ref>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | عام | `sb_publishable_...` |

> ⚠️ **لا** تضع `service_role` ولا `secret key` في `.env.local` إطلاقاً.

املأ `.env.local` في جذر المشروع بهاتين القيمتين.

---

## 2. تطبيق الترحيلات والبيانات

> ⚠️ **ملاحظة شبكة مهمة:** الاتصال **المباشر** بقاعدة Supabase
> (`db.<ref>.supabase.co`) يعمل على **IPv6 فقط**، و**Session Pooler** (IPv4) يتطلب
> اشتراكاً مدفوعاً. لذلك الحل **المجاني** هو **Management API عبر HTTPS**.

### الطريقة (أ) — Management API عبر HTTPS (موصى بها — مجانية، IPv4)

سكربت `supabase/_manual_apply/apply-api.mjs` يطبّق كل الترحيلات + بيانات التأسيس
عبر HTTPS دون الحاجة إلى IPv6 ولا إلى كلمة مرور القاعدة.

1. أنشئ **Personal Access Token** من:
   `https://supabase.com/dashboard/account/tokens` (يبدأ بـ `sbp_`، **سرّي**).
2. أضِف إلى `.env.local` (غير متتبع في Git):

   ```
   SUPABASE_ACCESS_TOKEN=sbp_...
   SUPABASE_PROJECT_REF=<ref>
   ```

3. شغّل من جذر المشروع:

   ```bash
   node supabase/_manual_apply/apply-api.mjs          # تطبيق الكل
   node supabase/_manual_apply/apply-api.mjs --check  # فحص الحالة فقط
   ```

> التوكن سرّي — أبقِه محلياً، ويمكنك **إبطاله** بعد إتمام الترحيلات من نفس الصفحة.

### الطريقة (ب) — اتصال مباشر بقاعدة البيانات (يتطلب IPv6 أو Session Pooler مدفوع)

سكربت `supabase/_manual_apply/apply.mjs` يتصل مباشرةً بقاعدة Postgres.

- أضِف `DATABASE_URL` إلى `.env.local` (رابط Direct أو Session Pooler)، ثم:

  ```bash
  node supabase/_manual_apply/apply.mjs
  ```

- إن احتوت كلمة المرور رموزاً خاصة، أضِف `DATABASE_PASSWORD` بقيمتها الصريحة.

### الطريقة (ج) — محرّر SQL في لوحة Supabase (بلا تثبيت، بلا أسرار)

جهّزنا ملفين مجمّعين للمرجعية فقط:

- `supabase/_manual_apply/01_migrations.sql` — الترحيلات 001–009 مدموجة (مرجع؛ طويل).
- `supabase/_manual_apply/02_seed.sql` — بيانات التأسيس (idempotent).

وللتطبيق الفعلي نستخدم **الأجزاء** في:
`supabase/_manual_apply/parts/` — **23 جزءاً** مرقّمة `step_01` … `step_23`.

1. افتح `SQL Editor` في مشروع Supabase.
2. طبّق الأجزاء **بالترتيب** `step_01` ← `step_23`، كل جزء في استعلام جديد (New query):
   انسخ كامل محتوى الجزء → الصق → `Run` → انتظر النجاح → التالي.
3. الأجزاء `step_22` و`step_23` هي **بيانات التأسيس**؛ تُطبَّق بعد نجاح الأجزاء 1–21.

> القائمة المرتّبة الكاملة وشرح الخطوات في: `supabase/_manual_apply/parts/README.md`.
> تم التحقق آلياً أن إعادة تجميع الأجزاء تُنتج نفس ملفات الترحيل الأصلية حرفياً،
> وأن كل الأجزاء idempotent (آمنة لإعادة التشغيل).

---

## 3. التحقق من التطبيق (بعد التنفيذ)

للتحقق التفصيلي (قراءة فقط) بلا كتابة استعلامات يدوية:

```bash
node supabase/_manual_apply/verify.mjs   # بنية + سياسات + دوال + حاويات + بيانات
node supabase/_manual_apply/apply-api.mjs --check   # ملخص سريع للعدّادات
```

أو يدوياً في محرّر SQL:

```sql
-- يجب أن يعيد 18
select count(*) from information_schema.tables
where table_schema = 'public' and table_type = 'BASE TABLE';

-- يجب أن يعيد: جامعة إقليم سبأ + كلية + تخصص + 4 مستويات + 4 دفعات + 5 أدوار + 14 صلاحية
select 'universities' t, count(*) n from public.universities
union all select 'colleges', count(*) from public.colleges
union all select 'majors', count(*) from public.majors
union all select 'levels', count(*) from public.levels
union all select 'cohorts', count(*) from public.cohorts
union all select 'roles', count(*) from public.roles
union all select 'permissions', count(*) from public.permissions;
```

**النتيجة الفعلية (2026-11-17):** 18 جدولاً، 38 سياسة، RLS مُفعَّل على الجميع،
والعدّادات: `universities=1, colleges=1, majors=1, levels=4, cohorts=4, roles=5,
permissions=14`، وبقية الجداول فارغة كما هو متوقع.

---

## 4. اختبارات pgTAP على البيئة السحابية

ملفات `supabase/tests/01`–`05` مصمّمة أصلاً لـ`supabase test db` (محلي + Docker).
على بيئة سحابية دون Docker نشغّلها عبر Management API:

```bash
node supabase/_manual_apply/run-tests.mjs        # كل الاختبارات
node supabase/_manual_apply/run-tests.mjs 01     # اختبار واحد بالبادئة
```

> **آلية العمل:** واجهة Management API تُعيد نتيجة آخر استعلام فقط، لذلك يحوّل
> `run-tests.mjs` كل `select <assertion>()` إلى
> `insert into _tap(line) select <assertion>()` في جدول مؤقت، ثم يُعيده في النهاية.
> كل ملف اختبار يبدأ بـ `begin` وينتهي بـ `rollback` فلا يترك أثراً في القاعدة.

**النتيجة الفعلية (2026-11-17):** **88/88 ناجح، 0 فاشل**
(01=40، 02=7، 03=10، 04=21، 05=10). التفاصيل في `docs/phase-2/07-test-report.md`.

---

## 5. ما تم فعله بعد جاهزية البيئة

1. ✅ تحقّقنا من الاتصال عبر `apply-api.mjs --check`.
2. ✅ طبّقنا الترحيلات 001–009 + بيانات التأسيس، وأصلحنا ما ظهر من مسائل.
3. ✅ شغّلنا الاختبارات (88/88) وحدّثنا `docs/phase-2/07-test-report.md`.
4. ⏭️ الخطوة التالية: مهام المرحلة الثالثة (B→G) مربوطة ببيانات حقيقية.

---

## الحالة الحالية

- ✅ **مُنجَز:** الترحيلات والبيانات مطبّقة على المشروع السحابي `heodsehjieqfdvccelxc`،
  والاختبارات 88/88 ناجحة، وRLS مُفعَّل على 18 جدولاً، وتحقّق idempotency.
- 🔐 **أمني:** `SUPABASE_ACCESS_TOKEN` سرّي ومحلي في `.env.local` (غير متتبع).
  يُستحسن **إبطاله** بعد اكتمال أعمال المرحلة الثالثة.
- ⏭️ **التالي:** تنفيذ مهام المرحلة الثالثة (B→G) على بيانات حقيقية.
