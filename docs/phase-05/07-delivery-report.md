# المرحلة الخامسة — تقرير التسليم النهائي (الخطوة H)

> **التاريخ:** 2026-11-20 · **الحالة:** الخطوات A–H مُنجَزة؛ هذا التقرير هو تسليم المرحلة الخامسة.
> **المرجع:** مواصفة المرحلة الخامسة §20 (التقرير الإلزامي) و§21 (التعليمات النهائية)،
> ووثائق `docs/phase-05/00`–`06`، و`docs/CHANGELOG.md`.
> **القيد الحاكم:** المرحلة السادسة **لم تُبدأ**، ولا يُادَّعى نجاح أي بند لم يُتحقَّق منه فعلياً.

---

## 1. ملخص التنفيذ

نُفِّذت المرحلة الخامسة كاملةً بخطواتها الثماني، بعد اعتماد المالك لبيان §19 والقرارات د1–د5 ولكل انتقال بين خطوة وأخرى:

| الخطوة | ما نُفِّذ فعلياً | الحالة |
| --- | --- | --- |
| **A — الاستكشاف** | فحص قراءة فقط للمشروع وقاعدة البيانات؛ سُجِّل غياب جداول الإشعارات وRealtime وPUSH ومُشغّل JS، وتعارض «غياب حالة نشر». | مُنجَزة |
| **B — التصميم** | ERD من 8 جداول، دورة حياة الحدث، استراتيجية الاستهداف، idempotency، مصفوفة RLS والدوال المغلقة، وتصميم Realtime الآمن. القرارات د1–د5 اعتمدها المالك بـ«معتمد الكل». | مُنجَزة |
| **C — قاعدة البيانات** | الترحيل `023` طُبِّق على Supabase السحابي (8 جداول، 6 Triggers، دوال مغلقة، 8 سياسات RLS جديدة، نشر Realtime)، مع اختبارَي pgTAP `15`/`16`. | مُنجَزة ومُتحقَّق منها |
| **D — المنطق الخادمي** | وحدات إشعارات خادمية، ربط بأربع مجموعات إجراءات محتوى **بعد نجاح الكتابة فقط**، والترحيل `024` لإصلاح قراءة أحداث المحررين ضمن نطاقهم، مع اختبار `17`. | مُنجَزة ومُتحقَّق منها |
| **E — Push وRealtime** | Service Worker، اشتراك/إلغاء آمن، مُرسِل Outbox خادمي، نقطة داخلية محمية، عميل Realtime كإشارة تغيّر فقط. **الإرسال الفعلي غير مُتحقَّق منه** لغياب المفاتيح. | كود مُنجَز ومُصرَّف |
| **F — الواجهات** | مركز `/notifications` موحّد، جرس حيّ، إعدادات التفضيلات/الأجهزة، وسجل إداري للقراءة فقط، بترقيم خادمي وموقف صادق من Push. اختبار المتصفح **غير مُنفَّذ**. | كود مُنجَز ومُصرَّف |
| **G — الاختبارات والمراجعة** | إعادة تشغيل الفحوصات الأربعة مرتين، وإصلاح 5 عيوب غير معمارية، ومراجعة معمّقة في العزل وRLS والأمان لم تُظهر مخالفة جديدة. | مُنجَزة |
| **H — التسليم** | هذا التقرير وفق §20. **لا تنفيذ للمرحلة السادسة.** | مُنجَزة |

الإشعارات داخل التطبيق تعمل من قاعدة البيانات عبر الدوال المغلقة تحت RLS، **مستقلةً عن Push وRealtime**. لم تُضف حالة `published` جديدة (د1)، ولم يُستخدم `service_role` في المتصفح أو المستودع، ولم تُضف صلاحية تطبيق جديدة، ولم تُحذف ترحيلات أو بيانات سابقة.

---

## 2. الملفات الجديدة

| المسار | الغرض |
| --- | --- |
| `docs/phase-05/00-discovery.md` | تقرير الاستكشاف والمطابقة (قراءة فقط). |
| `docs/phase-05/01-design.md` | التصميم المعتمد والقرارات د1–د5. |
| `supabase/migrations/023_notifications.sql` | ترحيل إضافي: 8 جداول، قيود وفهارس، 6 Triggers أحداث، دوال مغلقة، RLS، ونشر `notification_recipients` في Realtime. |
| `supabase/migrations/024_notification_events_own_select.sql` | إعادة إنشاء سياسة `notification_events_select` لإضافة فرع مقيد لصاحب الحدث ضمن نطاقه. |
| `supabase/tests/15_notifications_schema_test.sql` | 23 فحصاً للمخطط والقيود ودورة حياة الحدث وidempotency. |
| `supabase/tests/16_notifications_rls_test.sql` | 40 فحصاً لـRLS والدوال ومنع الوصول المباشر. |
| `supabase/tests/17_notification_event_own_select_test.sql` | 15 فحصاً لقراءة صاحب الحدث ضمن نطاقه. |
| `docs/phase-05/02-database.md` | توثيق الخطوة C ونتائجها الفعلية. |
| `src/features/notifications/types.ts` | الأنواع والثوابت المشتركة (أنواع الإشعارات الخمسة، القيم الافتراضية، نتائج العمليات). |
| `src/features/notifications/server/notification-events.ts` | `dispatchNotificationEvents` يستدعي `notification_create_from_event` لكل حدث معلّق بجلسة المستخدم. |
| `src/features/notifications/server/preferences.ts` | قراءة التفضيلات بالقيم الافتراضية دون إنشاء صفوف، وكتابة `upsert` بمعرّف الجلسة. |
| `src/features/notifications/server/subscriptions.ts` | تسجيل/إلغاء اشتراك الجهاز بملء `revoked_at`، عرض بيانات غير حساسة، والتحقق `isPushSubscriptionActive` (أُضيف في G). |
| `docs/phase-05/03-server-logic.md` | توثيق الخطوة D. |
| `public/sw.js` | Service Worker يعرض إشعار `push` ويفتح مساراً داخلياً same-origin عند النقر؛ بلا طلبات HTTP ولا أسرار. |
| `src/features/notifications/client/push.ts` | فحص الدعم، تسجيل SW، إنشاء/إلغاء الاشتراك؛ الإذن يُطلب فقط داخل تفاعل صريح. |
| `src/features/notifications/client/realtime.ts` | قناة واحدة لكل مستخدم على `notification_recipients` كإشارة «إعادة جلب» تحت RLS، مع تنظيف عند Unmount. |
| `src/features/notifications/server/send.ts` | معالجة دفعة Outbox بـ`web-push`، مطالبة مشروطة، محاولات/backoff، إلغاء 404/410 فقط، وتسجيل `push_config_error`. |
| `src/lib/supabase/admin.ts` | عميل Supabase بمفتاح Service Role **خادمي فقط** (`server-only`)، بلا إعادة للمفتاح أو طباعته. |
| `src/app/api/internal/notifications/process-outbox/route.ts` | `POST` داخلية محمية بسر مشترك (مقارنة ثابتة الزمن) وحدّ دفعة 1–100؛ لا يستدعيها العميل. |
| `src/components/service-worker-registrar.tsx` | مُسجِّل غير مرئي لـ`/sw.js` بنطاق جذري، بلا طلب إذن. |
| `docs/phase-05/04-push-and-realtime.md` | توثيق الخطوة E مع تحديثات G. |
| `src/features/notifications/server/notification-queries.ts` | كل قراءات/تعديلات الواجهة عبر الجلسة: العدّ، القوائم، الصفحات، التعليم، والملخص/السجل الإداري. |
| `src/features/notifications/components/notification-center.tsx` | مركز الإشعارات: تعليم مقروء/الكل، تحديث، تحميل المزيد، وإشارة Realtime. |
| `src/features/notifications/components/notification-settings.tsx` | التفضيلات، حالة Push الصادقة، الأجهزة المسجّلة، واشتراك/إلغاء هذا الجهاز فقط. |
| `src/features/notifications/components/admin-notification-log.tsx` | سجل إداري للقراءة فقط بفلاتر وخمسة أرقام من RPC وقائمة ضمن نطاق RLS. |
| `src/features/notifications/components/notification-presentation.tsx` | أيقونات/تسميات الأنواع+dالة `safeActionPath` المشتركة. |
| `src/components/layout/notification-bell.tsx` | جرس حيّ بالعدد وأحدث خمسة إشعارات ولوحة منسدلة وإشارة Realtime. |
| `src/app/notifications/page.tsx` | صفحة المركز الموحّدة (تتطلب جلسة). |
| `src/app/settings/notifications/page.tsx` | صفحة الإعدادات (تتطلب جلسة). |
| `src/app/admin/notifications/page.tsx` | صفحة السجل الإداري (جلسة + `audit.read` أو `system_admin`). |
| `docs/phase-05/05-interfaces.md` | توثيق الخطوة F. |
| `docs/phase-05/06-tests-and-review.md` | نتائج G، العيوب الخمسة المُصلَحة، ومراجعة العزل/RLS/الأمان. |
| `docs/phase-05/07-delivery-report.md` | هذا التقرير (الخطوة H). |

---

## 3. الملفات المعدَّلة

| المسار | سبب التعديل |
| --- | --- |
| `src/features/announcements/announcement-actions.ts` | استدعاء `dispatchNotificationEvents("announcement", id)` بعد نجاح النشر فقط. |
| `src/features/exams-calendar/exams-calendar-actions.ts` | استدعاء الإشعار بعد نشر حدث التقويم فقط؛ لا ربط بالإلغاء/الأرشفة. |
| `src/features/library/resource-actions.ts` | استدعاء الإشعار بعد إدراج المورد النشط ورفع الملف بنجاح. |
| `src/features/admin/academic-actions.ts` | ربط إنشاء/تعديل `schedule`/`lecture`/`exam`/`announcement`/`calendar_event` عبر `:notificationSourceOf`؛ القرار النهائي للـTrigger. |
| `src/types/database.ts` | توسيع أنواع الجداول الثمانية، وحالات الحدث/المصدر/Outbox، و8 RPCs/Dالة إنشاء الإشعار، وأنواع RPCs المستخدمة في الواجهة. |
| `src/app/layout.tsx` | تركيب `<ServiceWorkerRegistrar />` داخل `<body>` بلا تغيير بصري. |
| `.env.example` | أسماء متغيرات الإشعارات فقط بقيم فارغة وتنبيه «خادمي فقط». |
| `package.json` و`package-lock.json` | إضافة `web-push` و`server-only` (تشغيل) و`@types/web-push` (تطوير). |
| `src/components/layout/dashboard-topbar.tsx` | استبدال رابط الجرس الثابت بالمكوّن الحيّ وتمرير `userId`. |
| `src/components/layout/dashboard-layout.tsx` | تمرير `userId` إلى الشريط العلوي. |
| `src/app/student/layout.tsx`، `src/app/delegate/layout.tsx`، `src/app/admin/layout.tsx` | تمرير `userId`، توجيه الجرس إلى `/notifications`، تحديث التنقل/Nصوص، وإضافة رابط السجل الإداري لمن يملك `audit.read`. |
| `src/app/student/notifications/page.tsx` | تحويل دائم إلى `/notifications` بلا أي بيانات (د4). |
| `src/proxy.ts` | إضافة `/notifications` و`/settings/notifications` إلى المسارات المحمية والمطابقة. |
| `src/features/notifications/types.ts` | تسميات العرض لأنواع الإشعارات وحالات Outbox (أُضيفت في F). |
| `src/features/notifications/server/send.ts` | إصلاحات G: قفل 120 دقيقة، تحقق من `finalize`، استعادة تزيد `attempt_count` وتُنهِي عند الاستنفاد، إلغاء 404/410 فقط. |
| `src/features/notifications/components/notification-settings.tsx` | إصلاح G: شارة الجهاز تتطلب اشتراك المتصفح **و** صفاً نشطاً في DB. |
| `src/app/api/internal/notifications/process-outbox/route.ts` | إصلاح G: غياب السر يُعيد `401` دائماً؛ `503` بعد مصادقة ناجحة فقط. |
| `docs/phase-05/04-push-and-realtime.md` | تحديث ملاحظات E بسلوك إصلاحات G. |
| `docs/CHANGELOG.md` | إدخالات المرحلة الخامسة A–H بالتسلسل. |

> الملف القديم `src/features/notifications/notifications-list.tsx` يعتمد على بيانات تجريبية وبقي أثراً غير مستخدم (legacy)؛ **لم يُستورد في أي مسار محمي**.

---

## 4. قاعدة البيانات

**الترحيلات المُضافة (إضافية فقط، idempotent):**

- `023_notifications.sql` — 8 جداول، قيود وفهارس، 6 Triggers، دوال مغلقة، RLS، ونشر Realtime.
- `024_notification_events_own_select.sql` — فرع قراءة مقيد لصاحب الحدث (`actor_profile_id = auth.uid()` و`scope_intersects` مع جامعة الحدث) داخل السياسة `notification_events_select`؛ الفرعان الأصليان (`system_admin` و`audit.read`) بلا تغيير. بلا `grant`/RPC/عمود/بيانات جديدة.

**الجداول الثمانية:** `notification_events` (سجل خام بمفتاح `idempotency_key` فريد)، `notifications` (تعريف واحد لكل حدث)، `notification_targets` (لقطة الجمهور)، `notification_recipients` (المستلم/`read_at`)، `notification_preferences`، `push_subscriptions`، `notification_outbox`، `notification_delivery_attempts` (سجل محاولات append-only).

**القيود والفهارس الأساسية:** `notification_events_key_unique(idempotency_key)`، فريدية `notifications.event_id`، `notification_recipients_unique(notification_id, user_id)`، `notification_outbox_unique(recipient_id, channel)`، `notification_attempts_unique(outbox_id, attempt_no)`، `notification_targets_unique_dims`، وفحص `notifications_action_path_chk` (مسار داخلي يبدأ بـ`/` بلا `://`). فهارس على `(status, created_at)` و`(user_id, read_at, created_at desc)` و`(status, next_attempt_at)`.

**Triggers:** ستة على `announcements` و`academic_calendar_events` و`exams` و`schedules` و`lectures` و`resources` عبر `notification_source_event_guard()` (SECURITY DEFINER، `search_path = ''`)؛ تُدرج صفحدث خاماً فقط **بلا أي استدعاء HTTP**، وتحترم د1 (لا حدث عند الإلغاء/الأرشفة).

**الدوال المغلقة:** `notification_is_recipient`، `notification_mark_read`، `notification_mark_all_read`، `notification_unread_count`، `notification_create_from_event`، `notification_admin_summary` — كلها `SECURITY DEFINER` مع `search_path = ''` ومعرّف مستخدم من `auth.uid()`. الدالتان `notification_event_targets` و`notification_source_event_guard` داخليتان غير ممنوحتين للعميل.

**RLS:** مُفعّل على الجداول الثمانية (و36/36 جدولاً في `public` بتحقق `verify.mjs`)؛ 8 سياسات جديدة في `023` + فرع مقيد في `024`. الطالب يقرأ مستلميه وإشعاراته فقط؛ الإداري ضمن النطاق؛ `notification_outbox` و`notification_delivery_attempts` ممنوعان تماماً على `authenticated`؛ كتابة المستخدم تتم عبر الدوال المغلقة فقط.

**الحالة بعد التطبيق:** 24 ترحيلاً + seed، 36 جدولاً، 80 سياسة، 28 صلاحية، 5 أدوار، وعدّادات الـseed بلا تغيير (1/1/1/4/4). لا ترحيل سابق ولا بيانات حُذفت.

---

## 5. الواجهات

| الواجهة/المكوّن | الوصف |
| --- | --- |
| `/notifications` | مركز إشعارات موحّد يتطلب جلسة؛ قائمة حقيقية، تعليم واحد/الكل، تحديث، وتحميل المزيد من الخادم عبر `.range()`. |
| `/settings/notifications` | تفضيلات الأنواع الخمسة، حالة Push صادقة، أجهزة مسجّلة ببيانات غير حساسة، واشتراك/إلغاء هذا الجهاز فقط. |
| `/admin/notifications` | سجل للقراءة فقط بشرط `audit.read`/`system_admin`؛ فلاتر التاريخ/النوع/الحالة وخمسة أرقام من `notification_admin_summary`. |
| `/student/notifications` | تحويل دائم إلى `/notifications` (د4). |
| `notification-bell` | جرس حيّ بالعدد وأحدث خمسة إشعارات ولوحة منسدلة تُغلق بالنقر خارجاً أو Escape، بإشارة Realtime. |
| `notification-center` / `admin-notification-log` / `notification-settings` / `notification-presentation` | مكوّنات العميل المرتبطة بالصفحات الثلاث؛ `safeActionPath` يمنع المسارات الخارجية. |

أجراس المساحات الثلاث تشير إلى المسار الموحّد، والوسيط يحمي المسارين الجديدين. **الواجهات لم تُختبر في متصفح** (E2E/بصري غير مُنفَّذ بقرار د3)؛ لا بيانات تجريبية في أي مسار محمي، ولا `service_role` أو مفتاح VAPID في أي ملف واجهة.

---

## 6. Push

**ما تم إعداده:** `public/sw.js`، وحدة اشتراك العميل بلا طلب إذن تلقائي، مُرسِل Outbox خادمي بـ`web-push` مع مطالبة مشروطة/backoff/حد 5 محاولات، نقطة داخلية `POST /api/internal/notifications/process-outbox` محمية بسر مشترك، عميل خادمي `service_role` في `src/lib/supabase/admin.ts` فقط، ومُسجِّل SW في التخطيط الجذري. الحمولة `{title, body, path, tag}` فقط؛ `sent` تعني «قُبِل من المزوّد» **وليست** `delivered` أو `read`.

**ما يحتاج مفاتيح أو إعداداً خارجياً (لم يُنفَّذ):** مفاتيح VAPID (`NEXT_PUBLIC_VAPID_PUBLIC_KEY`، `VAPID_PRIVATE_KEY`، `VAPID_SUBJECT`) غير متوفرة؛ `SUPABASE_SERVICE_ROLE_KEY` و`NOTIFICATION_OUTBOX_SECRET` غير مهيَّأة في `.env.local`؛ بعد ملء المفتاح العام يلزم **إعادة بناء** (`NEXT_PUBLIC_` تُضمَّن وقت البناء). جدولة استدعاء النقطة الداخلية من مسؤولية المالك خارجياً (لا مُشغّل JS ولا cron بقرار د3). لذلك تبقى هذه البنود **غير مُتحقَّق منها**: إرسال Push فعلي، استلامه على جهاز، ونقرة إشعار حقيقية. النقطة تُعيد `401` قبل تهيئة السر؛ و`503` فقط بعد مصادقة ناجحة إن غابت مفاتيح VAPID/العميل الخادمي. لا طبقة rate limiting؛ الحماية بالسر المشترك وحدّ الدفعة 1–100.

---

## 7. Realtime

رُبط `notification_recipients` في نشر `supabase_realtime` عبر `023` (فُحص فعلياً: جدول واحد فقط، مع `replica identity full`)؛ عميل `client/realtime.ts` يشترك بقناة واحدة لكل مستخدم، filtering بـ`auth.uid()`، ويستدعي **إعادة جلب فقط** عند التغيّر/الانقطاع مع تنظيف عند Unmount. فلتر العميل للراحة؛ **RLS هو الحد الأمني الحقيقي**، ولا تُقرأ محتويات الإشعارات أو مفاتيح الاشتراك من القناة. الإشعارات الداخلية تعمل دون Realtime. **تمكين خدمة Realtime على المشروع السحابي لم يُتحقَّق منه** (وجود الـPublication لا يثبت تفعيل الخدمة).

---

## 8. الاختبارات

أُجريت الفحوصات المعتمدة فعلياً، وأُعيد تشغيلها بعد إصلاحات G (النتيجة نفسها قبل الإصلاح وبعده):

| الأمر | النتيجة الفعلية |
| --- | --- |
| `npx tsc --noEmit` | نظيف، بلا أخطاء |
| `npm run lint` | نظيف، بلا أخطاء |
| `npm run build` | ناجح — **51 مساراً** |
| `node supabase/_manual_apply/run-tests.mjs` | **494/494 ناجح، 0 فاشل** (17 ملفاً: 416 أساسياً + 63 من C + 15 من D) |
| `node supabase/_manual_apply/apply-api.mjs` | 24 ترحيلاً + seed نجحت، idempotent |
| `node supabase/_manual_apply/verify.mjs` | 36/36 جدولاً عليه RLS، 80 سياسة |
| `npm audit --omit=dev --audit-level=moderate` | 0 ثغرات في تبعيات الإنتاج (نُفِّذ في E) |

لا مُشغّل اختبارات JS في المشروع، ولا اختبارات E2E/بصرية **بقرار د3**؛ لم تُضف ملفات pgTAP في E–G، فبقي العدد 494. لا اختبار يغطّي إرسال Push أو نقرة المتصفح أو تمكين Realtime سحابياً؛ هذه مُصنَّفة «غير مُتحقَّق منها» في §9.

---

## 9. المشكلات المتبقية

| # | المشكلة | الخطورة | الحل المقترح |
| --- | --- | --- | --- |
| 1 | مفاتيح VAPID والسر غير مهيَّأة؛ إرسال Push واستلامه غير مُتحقَّقين. | متوسط (وظيفي، لا أمني) | يهيّئ المالك الأسماء بقيم حقيقية في `.env.local`، ثم إعادة بناء واختبار جهاز فعلي. لا تُشارك الأسرار في المحادثة. |
| 2 | تفعيل Realtime على المشروع السحابي غير مُتحقَّق منه. | متوسط | فحص تمكين الخدمة من لوحة Supabase؛ الكود والـPublication جاهزان. |
| 3 | جدولة معالجة Outbox غير مُنفَّذة. | متوسط | جدولة خارجية لنقطة `POST /api/internal/notifications/process-outbox` مع تمرير السر من بيئة الخادم. |
| 4 | لا rate limiting على النقطة الداخلية. | متوسط | إضافة طبقة مناسبة (بوابة/عكسية) أمام النقطة؛ الحالي سر مشترك + حد دفعة. |
| 5 | اختبارات الواجهة/E2E/بصرية غير مُنفَّذة (د3). | متوسط | تأمين بيئة متصفح واتفاق جديد على مُشغّل اختبارات إن رُغب، خارج نطاق المرحلة الخامسة. |
| 6 | `DATABASE_URL` موجود لكن قيمته غير قابلة للتحليل كـURL. | منخفضة (غير مستخدم) | تهيئة القيمة من المالك إن لزم مستقبلاً؛ لم تُطبع ولم تُخمَّن، ولا حاجة لها في نهج Service Role. |
| 7 | ملخص السجل الإداري يفترض «آخر 30 يوماً» عند غياب فلتر التاريخ، بينما القائمة بلا حد زمني. | منخفضة (ملاحظة غير أمنية) | **أُبقيت موثّقة فقط** بقرار المالك؛ توحيد النافذة الزمنية يحتاج قراراً منفصلاً. |
| 8 | لا فلتر جامعة مستقل ولا فلتر حالة على قائمة السجل؛ إلغاء أجهزة أخرى غير مُنفَّذ؛ `unsubscribeAllNotificationChanges` غير مستدعٍ عند الخروج. | منخفضة | النطاق عبر RLS؛ البقية تحتاج RPC/ترحيل أو تغيير تدفق تسجيل الخروج خارج نطاق المرحلة الخامسة. |
| 9 | المجلد ليس مستودع Git؛ كل العمل (Phase 0–5) غير مُودَع. | منخفضة (إدارية) | تهيئة مستودع وإنشاء commit بعد موافقة المالك. |
| 10 | `SUPABASE_ACCESS_TOKEN` ما زال صالحاً. | منخفضة (إدارية) | إبطاؤه من المالك بعد انتهاء أعمال قاعدة البيانات. |

لم يُعثر في مراجعة G (بما فيها التعميق في العزل وRLS والأمان) على تسريب أسرار، أو تجاوز RLS، أو تسريب إشعارات بين الطلاب/الجامعات، أو بيانات وهمية في مسار محمي. العيوب الخمسة غير المعمارية المكتشفة أُصلحت وأُعيدت الفحوصات بعدها (تفاصيلها في `06-tests-and-review.md` §3).

---

## 10. الإعدادات المطلوبة من مالك المشروع

**أسماء المتغيرات فقط — لا تُطلب قيم أو أسرار في المحادثة:**

| المتغير | النوع | ملاحظة |
| --- | --- | --- |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | عام (متصفح) | يُضمَّن وقت البناء؛ يلزم إعادة `build` بعد ملئه. |
| `VAPID_PRIVATE_KEY` | سري — خادمي فقط | يُقرأ في `server/send.ts`. |
| `VAPID_SUBJECT` | سري — خادمي فقط | يُقرأ في `server/send.ts`. |
| `SUPABASE_SERVICE_ROLE_KEY` | سري — خادمي فقط | يُقرأ في `src/lib/supabase/admin.ts` فقط؛ يتجاوز RLS عن قصد لقراءة Outbox. |
| `NOTIFICATION_OUTBOX_SECRET` | سري — خادمي فقط | لمصادقة `POST /api/internal/notifications/process-outbox`. |

كما يُطلب: تمكين Realtime على المشروع السحابي، وجدولة استدعاء نقطة Outbox خارجياً، وإبطاء `SUPABASE_ACCESS_TOKEN` بعد أعمال DB. لا تُوضع قيم فعلية في `.env.example` أو المستودع أو المحادثة.

---

## 11. القرارات التي تحتاج موافقة المستخدم

**لا توجد قرارات معلّقة لاستكمال المرحلة الخامسة** — جميع القرارات المطلوبة (بيان §19، د1–د5، نطاق G، سياسة إصلاح عيوب G، وترك ملاحظة الـ30 يوماً موثّقة) اعتمدها المالك، وآخرها الانتقال إلى الخطوة H.

قرارات اختيارية **خارج نطاق المرحلة الخامسة** إن رُغب لاحقاً: إضافة rate limiting، توحيد النافذة الزمنية للملخص الإداري، إضافة RPC لفلتر الجامعة/الحالة، استدعاء إلغاء اشتراك Realtime عند الخروج، إدخال مُشغّل اختبارات JS/E2E، وتهيئة مستودع Git. لا شيء من ذلك نُفِّذ أو بدأ.

---

## 12. تقرير جاهزية المرحلة الخامسة

**مكتملة** من ناحية التنفيذ والتسليم: الخطوات A–H نُفِّذت واعتمدت، والفحوصات الأربعة المتاحة نجحت (494/494، 51 مساراً، `tsc`/`lint` نظيفان)، وُثِّقت كل الخطوات في `docs/phase-05/` و`docs/CHANGELOG.md`، ولا توجد عيوب أمنية متبقية.

**تحفظات موثّقة لا تُعدّ توقفاً للمرحلة:** إرسال Push ونقرة المتصفح وتمكين Realtime سحابياً وجدولة Outbox **غير مُتحقَّق منها** لغياب مفاتيح/بيئة خارجية؛ اختبارات E2E/بصرية غير مُنفَّذة بقرار د3؛ Git غير مهيّأ. هذه بنود مُسلَّمة للمالك في §9–§10، ولا يجوز اعتبار Push فعّالاً أو الإشعار «مُسلَّم/مقروء» دون تحقق فعلي. **المرحلة السادسة لم تُبدأ.**

---

## 13. تقرير تسليم للمرحلة السادسة (معلومات موجزة — دون تنفيذ)

- **الحالة المُسلَّمة:** قاعدة بيانات على 24 ترحيلاً + seed، 36 جدولاً، 80 سياسة RLS، 28 صلاحية، 5 أدوار؛ بنية إشعارات كاملة (8 جداول، دوال مغلقة، Triggers محلية بلا HTTP)؛ منطق خادمي وواجهات مرتبطة بـRLS؛ نقطة Outbox محمية؛ 494 اختبار pgTAP ناجح.
- **جاهز للبناء عليه:** طبقتا Push/Realtime مكتوبة ومُصرَّفة؛ تفعيلها يتطلب مفاتيح المالك وجدولة خارجية وتحققاً سحابياً (§6–§7 و§10). لا تُفترض حالة `sent` كتسليم.
- **قيود يجب احترامها:** لا صلاحيات جديدة للمستخدم، لا `service_role`/VAPID في العميل أو المستودع، لا حذف ترحيلات/بيانات، لا بيانات تجريبية في مسارات محمية، لا Realtime كبديل للحفظ في PostgreSQL، لا بريد/SMS/دردشة، لا مُشغّل JS دون قرار جديد (د3)، ولا بدء أي شيء قبل اعتماد مالك للمرحلة السادسة.
- **ملاحظات تشغيلية:** `.env.example` يحمل أسماء المتغيرات فقط؛ `DATABASE_URL` غير قابل للتحليل؛ المجلد ليس مستودع Git؛ `SUPABASE_ACCESS_TOKEN` يحتاج إبطاءً بعد أعمال DB.
- **المرجع للاستئناف:** هذا التقرير + `docs/phase-05/00`–`06` + `docs/CHANGELOG.md`. **لم تُنفَّذ أي مهمة من المرحلة السادسة.**
