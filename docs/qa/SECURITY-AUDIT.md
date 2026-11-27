# المرحلة السادسة — الخطوة E: تدقيق الأمان الأساسي

> **التاريخ:** 2026-11-20 · **آخر تحديث:** 2026-11-21 بعد تنفيذ إصلاحات الخطوة H/I.
> **النوع:** مراجعة ساكنة (قراءة فقط) + `npm audit` + فحص دخان محلي محدود (ترويسات و401 فقط).
> **المرجع:** برومبت المرحلة السادسة §8، `QA-PLAN.md` §2.8، `00-BASELINE.md` §4.
> **قاعدة صارمة:** هذه مراجعة **ساكنة في أساسها**. لا تُمنح نتيجة `Pass` لتحقق أمني لم يُختبر كاملاً؛ الفحص الدخاني المحلي (E-33) أثبت الترويسات ورفض 401 فقط، ولم يفحص متصفحاً أو كوكيز أو CORS أو 429. **لم تُطبع أي قيمة سرية**؛ تُذكر أسماء المتغيرات فقط.

---

## 1. المنهج والقيود

- فُحصت الكود المصدري والوثائق والمحاويات دون تنفيذ أي إجراء مؤثر، ودون فتح متصفح أو استدعاء أي نقطة نهاية حية، ودون استخدام أي مفتاح.
- `npm audit --omit=dev --audit-level=moderate` → **found 0 vulnerabilities** (قراءة فقط).
- لا بيئة اختبار منفصلة، لا مفاتيح VAPID/SERVICE_ROLE/OUTBOX_SECRET، لا صلاحية نشر ⇒ SEC-001…SEC-007 تبقى **غير مختبرة كاملة** في `QA-RESULTS.md`.
- في H/I شُغّل خادم إنتاج محلي (`npx next start -p 3100`) لفحص الترويسات ورفض 401، ثم أُوقف. هذا دليل جزئي لا يُرقّي أي حالة إلى `Pass`.

---

## 2. ملاحظات إيجابية مؤكدة ساكنياً

| البند | النتيجة الساكنة | الدليل |
| --- | --- | --- |
| حصر عميل `service_role` (R-11) | مُستورد مرة واحدة في `send.ts` ومُستدعى مرة واحدة داخل `processOutbox`؛ وحدة `server-only`؛ لا إعادة تصدير ولا استيراد من مكوّن عميل أو مسار مستخدم؛ غياب المفتاح يُعيد `null` دون استثناء | `src/lib/supabase/admin.ts:1,17–29`؛ `src/features/notifications/server/send.ts:1,4,109`؛ `src/app/api/internal/notifications/process-outbox/route.ts:3` |
| الأسرار في كود العميل | `VAPID_PRIVATE_KEY` و`VAPID_SUBJECT` في الخادم فقط؛ العميل `"use client"` يقرأ **المفتاح العام فقط**؛ لا `NEXT_PUBLIC_` للمفتاح الخاص ولا تمريره كـprops | `src/features/notifications/server/send.ts:63–65,122`؛ `src/features/notifications/client/push.ts:1,10–11,50,97` |
| قيم حرفية للأسرار | لا قيم حرفية لأي من المتغيرات الحساسة في `src/` أو `docs/` أو `public/`؛ أسماء المتغيرات فقط | `docs/phase-05/04-push-and-realtime.md`؛ `docs/qa/00-BASELINE.md`؛ `public/` يحوي `sw.js` ومجلدات فارغة بـ`.gitkeep` |
| نقطة Outbox (SEC-007) | Bearer يُجزَّأ بـSHA-256 ثم `timingSafeEqual`؛ غياب السر ⇒ `401` قبل قراءة الجسم؛ **تحديد معدل 5/60 ثانية بمفتاح تجزئة الرمز**، و`429` مع `Retry-After` و`no-store`؛ لا صدى للسر ولا تخزين IP؛ حد افتراضي 20 وسقف 100 مع `clamp`؛ الأخطاء تُعمَّم بلا رسالة أصلية | `route.ts:26–89`؛ التفاصيل والتحفّظ في §6 |
| سجل التدقيق (SEC-006) | يُسجَّل اسم الإجراء ونوع/معرّف الكيان والحالات قبل/بعد ومعرّفات النطاق؛ **لا كلمات مرور ولا رموز ولا مفاتيح VAPID ولا نقاط نهاية Push ولا أزواج مفاتيح الاشتراك**؛ المنفَّذ من `auth.uid()` | `src/lib/data/academic.ts:297–336` ونداءات `writeAuditLog` في `src/features/**` |
| إرسال Push | تُسجَّل رموز الأخطاء وملخّصات `push_http_*` فقط، لا مفاتيح الاشتراك ولا عناوين الأجهزة | `src/features/notifications/server/send.ts:19,72–77,137–160,242–244,263,323–329` |
| رسائل المصادقة | مُترجمة عبر قائمة بيضاء عربية؛ لا `.stack` في أي مكان في `src/` | `src/lib/auth/session.ts:30–39,139,168,184,194,204` |
| طبقة التحقق | `src/lib/validation/*` يغطي UUID والنص المحدود والتاريخ والمدى وسلسلة النطاق وقائمة سماح الامتدادات | `src/lib/validation/result.ts:17–56` وملفات `academic/access/people/student/delegate/announcements/courses/exams/calendar/schedules/resources.ts` |
| ترويسات الأمان (R-12) | CSP بلا nonce، HSTS، X-Frame-Options (`DENY`)، X-Content-Type-Options، Referrer-Policy على كل المسارات؛ أصل Supabase مشتق من اسم المتغير العام لا من قيمة مكتوبة يدوياً | `next.config.ts:10–20,37,43–57,96–110`؛ تحقق تشغيل جزئي في §6 |

---

## 3. الملاحظات والتذاكر المفتوحة

| المعرّف | الملاحظة | الشدة | الدليل | الحالة بعد H/I |
| --- | --- | --- | --- | --- |
| R-12 | كان: `next.config.ts` بلا `headers()` ولا CSP/HSTS. **أُضيفت** الترويسات الخمس؛ nonce مستبعد لأن الوثيقة المحلية تنص على عدم توافق PPR معه بينما `cacheComponents: true` | متوسطة | `next.config.ts:10–20,37,43–57,96–110` | **مُنفَّذ ساكنياً** + تحقق تشغيل للترويسات فقط؛ الكوكيز/CORS لم تُفحص |
| R-14 | كان: رسائل Supabase خام تُعاد إلى الواجهة. **حُجبت**: `console.error` على الخادم، ورسائل عربية ثابتة في الواجهة، بما فيها مستهلك إضافي في `src/app/admin/page.tsx:518–520` | متوسطة/منخفضة | `src/lib/data/audit.ts`، `src/app/admin/audit-logs/page.tsx:40–46`، `src/app/admin/page.tsx`، `src/features/admin/delegate-actions.ts`، `src/features/admin/student-actions.ts` | **مُنفَّذ ساكنياً**؛ grep لـ`message: error.message` و`{result.message}` و`{auditResult.message}` بلا نتائج؛ استفزاز خطأ فعلي لم يُختبر |
| R-15 | كان: بلا تحديد معدل. **أُضيف** 5 طلبات/60 ثانية بمفتاح تجزئة SHA-256 للرمز، و`429 + Retry-After + no-store`؛ لا يُخزَّن الرمز الخام ولا IP | متوسطة | `route.ts:26–89` | **مُنفَّذ جزئياً**: 401 مُتحقَّق منها تشغيلاً؛ 429 محجوبة لغياب السر؛ العدّاد في الذاكرة **غير كافٍ للإنتاج** ويحتاج حدّ مضيف أو جدول عدّاد بترحيل جديد (موافقة منفصلة) |
| R-16 | كان: 25 م.ب للإجراء والوسيط بلا حماية مقابلة. **ضُيّق** إلى 21 م.ب للإجراء و22 م.ب للوسيط، مع هامش multipart يحفظ رفع 20 ميغابايت بالضبط | منخفضة | `next.config.ts:84,86` | **مُنفَّذ ساكنياً**؛ حد 20 ميغابايت بالضبط لم يُختبر عملياً |
| R-17 | متغيرات تشغيلية حساسة إضافية في `.env.local`: `DATABASE_URL` و`SUPABASE_ACCESS_TOKEN` (**قيمة موجودة — لم تُطبع**) و`SUPABASE_PROJECT_REF`. `.gitignore:34–36` يستبعد `.env.*` عدا `.env.example` | متوسطة/معلوماتية | `.env.local` (أسماء فقط)؛ `.gitignore:34–36`؛ `docs/phase-3/01-environment-setup.md:50–51` | محجوب جزئياً — التدوير/الاستخدام الفعلي لا يُتحقق ساكنياً؛ التوكن ما زال سارياً |
| R-18 | كان: `matcher` يُدخل `/settings/notifications` دون `/:path*`. **أُصلح** إلى `/settings/notifications/:path*` | منخفضة | `src/proxy.ts:91` مقابل `src/proxy.ts:21–26` | **مُنفَّذ ساكنياً**؛ `:path*` يطابق الجذر وصفراً أو أكثر من المقاطع وفق `proxy.md:126–134`؛ لا مسار فرعي موجود لاختباره |
| R-04 | تعطيل صامت للحماية: غياب `NEXT_PUBLIC_SUPABASE_URL` أو `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` ⇒ `NextResponse.next()` بلا فحص جلسة. **تخفيف:** التخطيطات تفشل مغلقة عند غياب الجلسة | متوسطة | `src/proxy.ts:38–44,20–26,71–79`؛ `src/app/admin/layout.tsx:52–55`؛ `src/app/delegate/layout.tsx:30–33`؛ `src/app/student/layout.tsx:33–36` | فحص ساكن فقط |
| R-05 | معظم الإجراءات تتحقق من **الصلاحية دون النطاق** (`hasPermission`)؛ `canAccessScope` موجود لكن غير مستدعى في مسارات الكتابة؛ RLS هو الحاجز النهائي | متوسطة | `src/lib/permissions/check.ts:54–62,90–97`؛ `src/features/admin/academic-actions.ts:1313–1319`؛ `src/features/library/resource-actions.ts:104–109` | فحص ساكن فقط |
| R-06 | سياسة Storage تسمح لأي `authenticated` داخل الجامعة بقراءة `academic-files` بينما الفحص الأدق في طبقة الخادم فقط | متوسطة | `supabase/migrations/017_resources_and_storage.sql:208–215` | مفتوح — لم يُصلح |
| R-07 | التحقق يعتمد على `file.name` / `file.type` ويقبل `application/octet-stream` صراحةً؛ لا فحص محتوى فعلي (magic bytes) | متوسطة | `src/lib/validation/resources.ts:36–82,101–171` | فحص ساكن فقط |
| R-08 | `dispatchNotificationEvents` مُصدَّرة `"use server"` بلا `getCurrentUser()` داخلها؛ التخفيف في القاعدة: `auth.uid()` + صلاحية + نطاق | منخفضة/متوسطة | `src/features/notifications/server/notification-events.ts:1,34–41,64–66`؛ `supabase/migrations/023_notifications.sql:504–531,784–790,847` | فحص ساكن فقط |
| R-11 | رغم حصر الاستخدام ساكنياً، **إبطاء `SUPABASE_ACCESS_TOKEN` وتدوير المفاتيح لا يُتحقق منهما ساكنياً**؛ يبقى مطلوباً من المالك | متوسطة | `docs/phase-05/07-delivery-report.md` | محجوب |

### تصنيف Server Actions (فحص ساكن فقط)

- **يتحقق صراحةً (جلسة + صلاحية قبل الكتابة):** `authorize()` في `academic-actions.ts:1280–1323` ويستدعيه 1372/1423/1489؛ `student-actions.ts:88–113` → 118/168/215/278؛ `delegate-actions.ts:74–99` → 104/163/224؛ `announcement-actions.ts:68–90` → 106/180/274؛ `course-actions.ts:63–85` → 88/163؛ `resource-actions.ts:89–111` → 193/318/378؛ `exams-calendar-actions.ts:57–79` → 91/156.
- **يعتمد على الجلسة/RLS فقط:** `subscriptions.ts:61–64,94–97`، `preferences.ts:74–77`، `notification-queries.ts:253–256,268–271,287–288,327`، و`notification-events.ts:34–41` (R-08).
- **بلا تحقق ظاهر:** `auth/actions.ts:35,66,130,173` — عمليات مصادقة عامة بطبيعتها (أُضيف `updatePasswordAction` في H/I).

---

## 4. حالة حالات §8 في `QA-PLAN.md`

| المعرّف | الحالة العملية | ما أفادت به المراجعة |
| --- | --- | --- |
| SEC-001 | **Not Tested** | تحقق المدخلات موجود ساكنياً؛ الحقن/IDOR لم يُختبرا |
| SEC-002 | **Not Tested** | آلية CSRF لم تُختبر عملياً |
| SEC-003 | **Not Tested** | لا أسرار في الكود/الوثائق ساكنياً؛ فحص الحزمة/البناء أُكد بـ`npm audit` فقط |
| SEC-004 | **Not Tested** | **دليل جزئي (E-33):** الترويسات الخمس ظهرت على `/login`؛ الكوكيز وCORS وHTTPS الفعلي لم تُفحص |
| SEC-005 | **Pass (2026-11-20)** | `npm audit --omit=dev --audit-level=moderate` = 0 ثغرات؛ تُسجَّل كـPass لهذا الإجراء فقط |
| SEC-006 | **Not Tested** | محتوى السجل سليم ساكنياً؛ R-14 عولج ساكنياً لكن استفزاز الخطأ لم يُختبر |
| SEC-007 | **Not Tested** | **دليل جزئي (E-33):** طلب بلا Bearer رُفض بـ401؛ الدفعة و429 وسلوك السر الصالح لم تُختبر |

---

## 5. الخلاصة والقرار

- **لا ثغرة أمنية عملية مُثبتة** في هذه المراجعة، ولا تسريب أسرار أو قيمة سرية مُطبوعة.
- **نُفّذت إصلاحات H/I الخمسة** (R-12/R-14/R-15/R-16/R-18) وأضيفت صفحة استعادة كلمة المرور (R-01)؛ لكنها **لا تُترجم إلى Pass** لحالات §8: ست من سبع لا تزال غير مختبرة كاملة (SEC-005 وحدها Pass).
- **تحفّظات مانعة:** تحديد المعدل في الذاكرة لا يكفي للإنتاج (يحتاج موافقة منفصلة على حدّ مضيف أو ترحيل جدول عدّاد)؛ 429 لم تُختبر لغياب السر؛ CSP بلا nonce لعدم توافق PPR؛ رفع 20 ميغابايت بالضبط لم يُختبر؛ `SUPABASE_ACCESS_TOKEN` ما زال سارياً.
- **القرار:** **لا GO ولا CONDITIONAL GO.** لا نشر ولا تغيير إعدادات إنتاج ولا ترحيل ضمن هذا التقرير؛ بوابة الأمان لم تُجتز.

---

## 6. تفاصيل تنفيذ H/I وأدلته (2026-11-21)

| الإصلاح | ما نُفّذ | الدليل | ما لم يُختبر |
| --- | --- | --- | --- |
| R-01 | مسار `src/app/(auth)/update-password/page.tsx` + نموذج يكتشف جلسة الاستعادة في المتصفح + `updatePasswordAction` (`actions.ts:173`) يحدّث كلمة المرور ثم يُنهي الجلسة | `npm run build` = 52 مساراً؛ `GET /update-password` = 200 | طلب استعادة فعلي، بريد، وصول الرابط، تغيير كلمة مرور حساب اصطناعي |
| R-12 | `headers()` في `next.config.ts:96–110`: CSP (`default-src 'self'`، `script-src 'self' 'unsafe-inline'`، `connect-src` يشمل أصل Supabase http/wss المشتق من المتغير العام، `frame-ancestors 'none'`) + HSTS `max-age=63072000` + `X-Frame-Options: DENY` (يطابق `frame-ancestors 'none'`) + `nosniff` + `Referrer-Policy: strict-origin-when-cross-origin` | E-33: الترويسات الخمس ظهرت في استجابة `GET /login` = 200 | nonce (مستبعد لعدم توافق PPR)، Cookies، CORS، سلوك المتصفح الفعلي مع CSP |
| R-14 | الرسائل الخام انتقلت إلى `console.error` فقط؛ الواجهة تستلم نصوصاً عربية ثابتة في `audit.ts` وصفحتي `/admin` و`/admin/audit-logs` و إجراءات المندوبين والطلاب | grep لـ`message: error.message` و`{result.message}` و`{auditResult.message}` ⇒ لا نتائج | استفزاز خطأ Supabase فعلي والتحقق من شاشة `toast` |
| R-15 | `route.ts:26–89`: نافذة ثابتة 60 ثانية و5 طلبات لكل رمز، مفتاحه `sha256(bearer)` سداسي عشري، خريطة بسقف 16 مفتاحاً، `429` مع `Retry-After` و`Cache-Control: no-store`، والمصادقة تسبق العدّاد | E-33: طلب بلا Bearer ⇒ 401 | 429 (السر غائب)، سلوك المجدول الشرعي، multi-instance/serverless |
| R-16 | `next.config.ts:84,86`: `bodySizeLimit: "21mb"` و`proxyClientMaxBodySize: "22mb"`؛ سقف التطبيق 20 ميغابايت وسقف الحاوية 50 ميغابايت لم يُمسّا | فحص ساكن + بناء ناجح | رفع ملف 20 ميغابايت بالضبط ورفض ما جاوزه فعلياً |
| R-18 | `src/proxy.ts:91` ⇒ `"/settings/notifications/:path*"` | الوثيقة المحلية `proxy.md:126–134`؛ بناء ناجح | مسار فرعي فعلي (لا يوجد حالياً) |

> **تنبيه R-15 الإنتاجي:** وثيقة Next.js المحلية `backend-for-frontend.md:866,975–979` تقول إن العدّاد في الذاكرة لكل نسخة ويُصفّر عند إعادة التشغيل، وأن المعالجات قد تُنشر كـlambda. لذلك 5/دقيقة ليست حداً عالمياً. البديل المتين: حدّ على مستوى المضيف/الوكيل العكسي (لا ترحيل)، أو جدول عدّاد في قاعدة البيانات (**ترحيل جديد يحتاج موافقة منفصلة ولم يُنفَّذ**). لا تُستخدم جداول `audit_logs` أو `notification_delivery_attempts` لهذا الغرض لأنها غير ذرية ودلالتها خاطئة.
