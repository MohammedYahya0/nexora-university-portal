# المرحلة الخامسة — الخطوة B: التصميم التفصيلي لنظام الإشعارات

> **التاريخ:** 2026-11-19 · **الحالة:** تصميم مُعتمد (بيان §19 + القرارات د1–د5
> اعتمدها المالك بـ«معتمد الكل»). **لم يُنفَّذ أي ترحيل أو كود بعد.**
> **المرجع:** `00-discovery.md`، وبرومبت المرحلة الخامسة §§5–15 و§19(B).
> **القيد الحاكم:** إضافات فقط؛ لا حذف ترحيل، لا تغيير مصادقة/أدوار/انتساب،
> لا صلاحيات جديدة للمستخدم، لا مفتاح سري في المتصفح أو المستودع،
> لا استدعاء HTTP من Trigger، ولا بدء للمرحلة السادسة.

---

## 1. القرارات المعتمدة (سجل)

| المعرّف | القرار المعتمد | الأثر |
| --- | --- | --- |
| **د1** | لا تُضاف حالة `published` إلى `exams` / `schedules` / `lectures` / `resources`. «حدث قابل للإشعار» = الإنشاء الناجح، أو الانتقال الجوهري إلى `modified` (جداول/اختبارات) و`active` (موارد). لا إشعار عند الإلغاء أو الأرشفة. | حارس Trigger يقارن حقولاً جوهرية محددة (§5). لا تغيير مخطط سابق. |
| **د2** | تُضاف حزمة `web-push` على الخادم فقط لتوقيع VAPID وإرسال Push من الـ outbox. | Push يبقى **غير مُتحقَّق منه** دون مفاتيح المالك؛ الإشعار الداخلي مستقل عنه. |
| **د3** | لا يُضاف مُشغّل اختبارات JS. الاكتفاء بـ pgTAP + `tsc` + `lint` + `build`. | اختبارات الواجهة/المنطق تُوثَّق كغير مُنفَّذة. |
| **د4** | مسار موحّد `/notifications` + `/notifications/settings` لكل الأدوار؛ `/student/notifications` يُحوِّل إليه. | تخطيطات الطالب/المندوب/الإدارة تشير إلى المسار الموحّد وتمرّر العدّاد الحقيقي. |
| **د5** | سجل إداري للقراءة فقط مشروط بـ`audit.read` أو `system_admin`، عبر دالة تجميعية آمنة. | لا أداة إرسال جماعي يدوي، ولا منح صلاحية جديدة. |

لا قرار معماري آخر يُتخذ دون عرضه على المالك.

---

## 2. المعمارية العامة والتدفق

```text
مصدر الحدث (إعلان/تقويم/جدول/محاضرة/مورد/اختبار)
   │  Trigger AFTER INSERT OR UPDATE (مقيد بحقول جوهرية — د1)
   ▼
notification_events        ← سجل حدث خام، مفتاح idempotency فريد (لا HTTP)
   │  SECURITY DEFINER RPC: process_notification_events(p_limit)
   │  يتحقق من: صلاحية الفاعل + نطاقه + بقاء المصدر مؤهلاً
   ▼
حلّ الجمهور (announcement_targets أو نطاق الطرح) → انتساب نشط فقط
   ▼
تطبيق التفضيلات (لكل نوع) → in_app و push قناتان مستقلتان
   ▼
notifications + notification_targets + notification_recipients  (كلها على conflict do nothing)
   ▼
notification_outbox  ← مهمة Push واحدة لكل مستلم (channel = push)
   │  عامل خادم موثوق (DATABASE_URL) + web-push/VAPID
   ▼
notification_delivery_attempts  ← محاولة لكل إرسال، حالة sent/failed على المهمة
   ▼
Realtime: إشارة «تغيّر» على notification_recipients → إعادة جلب عبر RLS
```

**الفصل الإلزامي:** الحدث ≠ تعريف الإشعار ≠ الجمهور ≠ المستلم ≠ القناة ≠ التفضيل
≠ الطابور ≠ سجل التسليم ≠ القراءة ≠ Realtime. قاعدة البيانات هي مصدر الحقيقة،
وRealtime مجرد إشارة تحديث لا تُقرأ منها البيانات.

**لماذا Trigger للحدث فقط؟** يضمن تسجيل أي تغيير مؤهل حتى لو جاء من خارج
الواجهة، لكنه **يُدرج صفاً في `notification_events` فقط**. إنشاء الإشعار والمستلمين
يتم في RPC صريح يُستدعى من إجراء الخادم مباشرة بعد النشر (ومن Route Handler محمي
للتعافي)، في بند معاملة واحد. لا يوجد عامل خلفي معقّد جديد (برومبت §5).

---

## 3. ERD

```mermaid
erDiagram
  profiles ||--o{ notifications : "created_by"
  universities ||--o{ notifications : "scoped to"
  notifications ||--o| notification_events : "originates from"
  notifications ||--o{ notification_targets : "audience snapshot"
  notifications ||--o{ notification_recipients : "delivered to"
  profiles ||--o{ notification_recipients : "user_id"
  profiles ||--o{ notification_preferences : "per type"
  profiles ||--o{ push_subscriptions : "owns devices"
  notification_recipients ||--o{ notification_outbox : "push job"
  notification_outbox ||--o{ notification_delivery_attempts : "attempt log"
  announcements ||--o| notification_events : "source"
  course_offerings ||--o| notification_events : "source"
  academic_calendar_events ||--o| notification_events : "source"
```

> ملاحظة مطابقة (برومبت §6): `user_id` في جداول الإشعارات = `profiles.id`
> (= `auth.users.id` = `students.id` في هذا المشروع — `students.id` مرجع مباشر
> إلى `profiles.id` في الترحيل `003`). لا جدول `users` منفصل، ولا اعتماد على
> `student_number` كمعرّف.

---

## 4. مواصفات الجداول (8 جداول جديدة، كلها `if not exists`)

الأنماط الموروثة: `uuid primary key default gen_random_uuid()`، نصوص حالة بقيد
`check`، `created_at/updated_at timestamptz` مع trigger `set_updated_at()`،
مفاتيح مركّبة تمنع خلط النطاق، وفهارس على أعمدة الاستعلام، و`RLS enabled`
بلا سياسة افتراضية تسمح بالكل.

### 4.1 `notification_events` — سجل الحدث الخام
| العمود | النوع | قيود |
| --- | --- | --- |
| `id` | uuid | PK |
| `idempotency_key` | text | NOT NULL، **UNIQUE**، 1..240 |
| `source_type` | text | NOT NULL ∈ `announcement, calendar_event, exam, schedule, lecture, resource` |
| `source_id` | uuid | NOT NULL |
| `actor_profile_id` | uuid | FK → `profiles(id)` SET NULL (فاعل النشر من `auth.uid()` في Trigger) |
| `event_kind` | text | NOT NULL ∈ `published, created, materially_updated` |
| `source_version` | text | NOT NULL (طابع زمني مشتق من المصدر، لا من وقت المعالجة) |
| `university_id` | uuid | NOT NULL FK → `universities(id)` |
| `metadata` | jsonb | افتراضي `{}` — **بيانات غير حساسة فقط** (بلا أسماء طلاب/درجات/مسارات تخزين) |
| `status` | text | افتراضي `pending` ∈ `pending, processed, skipped` |
| `processed_at` | timestamptz | nullable |
| `created_at` | timestamptz | NOT NULL |

فهارس: `(status, created_at)` و`(source_type, source_id)`.
**مفتاح التكرار:** `source_type || ':' || source_id || ':' || event_kind || ':' || source_version`.
الـ Trigger يستخدم `insert ... on conflict (idempotency_key) do nothing`، فتكراره لا يُنشئ حدثاً ثانياً.

### 4.2 `notifications` — تعريف الإشعار
| العمود | النوع | قيود |
| --- | --- | --- |
| `id` | uuid | PK |
| `event_id` | uuid | NOT NULL **UNIQUE** FK → `notification_events(id)` (إشعار واحد لكل حدث) |
| `university_id` | uuid | NOT NULL FK |
| `notification_type` | text | NOT NULL ∈ `announcement, schedule, lecture_resource, exam, administrative` |
| `event_type` | text | NOT NULL (تسمية الحدث للواجهة، مطابقة لنوع المصدر) |
| `title` | text | NOT NULL، 2..200 |
| `body` | text | NOT NULL، 1..1000 (بلا بيانات شخصية) |
| `action_path` | text | nullable — **مسار داخلي فقط** يبدأ بـ`/`، بلا `//` ولا مخطّط خارجي |
| `source_type` / `source_id` | text / uuid | NOT NULL (نسخة من الحدث للربط) |
| `created_by` | uuid | FK → `profiles(id)` SET NULL |
| `created_at` | timestamptz | NOT NULL |

فهارس: `(university_id, created_at desc)`، `(notification_type, created_at desc)`.

### 4.3 `notification_targets` — لقطة الجمهور
| العمود | النوع | قيود |
| --- | --- | --- |
| `id` | uuid | PK |
| `notification_id` | uuid | NOT NULL FK CASCADE |
| `university_id` | uuid | NOT NULL |
| `college_id` / `department_id` / `major_id` / `level_id` / `cohort_id` / `section_id` | uuid | اختيارية، بنفس سلسلة FK المركّبة المستخدمة في `announcement_targets` |
| `target_user_id` | uuid | اختياري FK → `profiles(id)` — للاستهداف الفردي بصلاحية |

قيود: سلسلة النطاق (`department ⇒ college`، `major ⇒ college`، `level ⇒ major`،
`cohort ⇒ level`، `section ⇒ cohort`) + «بُعد واحد على الأقل أو `target_user_id`».
فهرس فريد على `(notification_id, coalesce(...) لكل بُعد)` — نفس نمط `announcement_targets`.
> **مصدر الاستهداف للإعلانات:** تُنسخ صفوف `announcement_targets` حرفياً إلى هنا
> عند النشر (لقطة زمنية). لا يُخترع مصدر جمهور ثانٍ (برومبت §8.1).

### 4.4 `notification_recipients` — سجل المستلم وحالة القراءة
| العمود | النوع | قيود |
| --- | --- | --- |
| `id` | uuid | PK |
| `notification_id` | uuid | NOT NULL FK CASCADE |
| `user_id` | uuid | NOT NULL FK → `profiles(id)` CASCADE |
| `created_at` | timestamptz | NOT NULL |
| `read_at` | timestamptz | nullable — غير مقروء iff `NULL` |
| `archived_at` | timestamptz | nullable |

**قيد فريد `(notification_id, user_id)`** — يمنع تكرار المستلم للإشعار نفسه.
فهارس: `(user_id, read_at, created_at desc)` للقائمة والعدّاد،
و`(notification_id)` لحساب المستلمين.
**لا سياسة UPDATE مباشرة**؛ القراءة تُسجَّل عبر دوال `SECURITY DEFINER` تتحقق من الملكية
(§8) حتى لا يستطيع مستخدم تعديل `notification_id` أو `user_id` لسجله.

### 4.5 `notification_preferences` — تفضيلات لكل نوع
| العمود | النوع | قيود |
| --- | --- | --- |
| `user_id` | uuid | **PK part 1** FK → `profiles(id)` CASCADE |
| `notification_type` | text | **PK part 2** ∈ الأنواع الخمسة (§4.2) |
| `in_app_enabled` | boolean | افتراضي `true` |
| `push_enabled` | boolean | افتراضي `false` (**محافظ: لا موافقة ضمنية**) |
| `updated_at` | timestamptz | NOT NULL |

**القيم الافتراضية:** عند غياب الصف يُطبَّق `in_app = true` و`push = false`
(عبر `coalesce` في محلّل التفضيلات) — لا تُدرج صفوف تلقائياً للمستخدمين،
فلا تغيّر إعداداتهم بصمت عند تحديث التطبيق (برومبت §6.4).
مفتاحا «تفعيل/تعطيل الكل» في الواجهة يترجمان إلى تحديث ذري لصفوف الأنواع الخمسة؛
لا يوجد صف «رئيسي» منفصل. ويبقى `push_enabled = true` غير كافٍ وحده: يلزم إذن
متصفح صالح واشتراك فعّال (برومبت §6.4).

### 4.6 `push_subscriptions` — أجهزة المستخدم
| العمود | النوع | قيود |
| --- | --- | --- |
| `id` | uuid | PK |
| `user_id` | uuid | NOT NULL FK → `profiles(id)` CASCADE |
| `endpoint` | text | NOT NULL، طول محدود (≤ 2048) |
| `p256dh` / `auth` | text | NOT NULL، طول محدود |
| `device_label` / `user_agent` | text | اختياري، مقتطع (≤ 200) |
| `created_at` / `updated_at` / `last_used_at` | timestamptz | NOT NULL / NOT NULL / nullable |
| `revoked_at` | timestamptz | nullable — الإلغاء تاريخي لا حذف |

**قيد فريد `(user_id, endpoint)`** يمنع اشتراكاً مكرراً لنفس الجهاز،
ويمنع تسجيل اشتراك لحساب آخر عبر استخراج `user_id` من الجلسة (لا من العميل).
مفتاحا `{p256dh, auth}` secrets اشتراك: **لا تُعرض في أي واجهة عامة ولا تُسجَّل في Logs**.

### 4.7 `notification_outbox` — مهمة Push
| العمود | النوع | قيود |
| --- | --- | --- |
| `id` | uuid | PK |
| `recipient_id` | uuid | NOT NULL FK → `notification_recipients(id)` CASCADE |
| `channel` | text | NOT NULL، افتراضي `push` ∈ `push` (داخل المنصة لا يحتاج مهمة) |
| `status` | text | افتراضي `pending` ∈ `pending, processing, sent, failed, cancelled` |
| `attempt_count` | integer | افتراضي 0، ≥ 0 |
| `next_attempt_at` / `last_attempt_at` / `sent_at` | timestamptz | nullable |
| `last_error_code` / `last_error_summary` | text | nullable، ملخص آمن بلا أسرار |
| `locked_at` / `locked_by` | timestamptz / text | للـ claim الآمن بين عاملين |
| `created_at` / `updated_at` | timestamptz | NOT NULL |

**قيد فريد `(recipient_id, channel)`** — مهمة واحدة لكل مستلم/قناة؛ إعادة المعالجة
تُحدّث المهمة ولا تُنشئ نسخة. `delivered` **غير مستخدم** إلا مع إثبات تسليم حقيقي
(لا يوجد في Web Push ⇒ لا يُكتب أبداً في هذه المرحلة). لا حذف للمهمة عند فشل Push؛
الإشعار الداخلي يبقى.

### 4.8 `notification_delivery_attempts` — سجل المحاولات
| العمود | النوع | قيود |
| --- | --- | --- |
| `id` | uuid | PK |
| `outbox_id` | uuid | NOT NULL FK CASCADE |
| `attempt_no` | integer | NOT NULL > 0 |
| `outcome` | text | ∈ `sent, failed_transient, failed_permanent, skipped` |
| `provider_status` | integer | nullable (رمز HTTP من مزوّد Push) |
| `error_summary` | text | nullable، آمن |
| `created_at` | timestamptz | NOT NULL |

**فريد `(outbox_id, attempt_no)`** — كل محاولة صف مستقل دون تكرار.

---

## 5. دورة حياة الحدث وربط المحتوى (د1)

### 5.1 حالات الحدث والمهمة
```text
notification_events:   pending ──► processed ──► (skipped إن أُلغي المصدر/انتهت صلاحيته)
notification_outbox:   pending ──► processing ──► sent
                                     └─────────► pending (retry بـ backoff) ──► failed
                                     └─────────► cancelled (اشتراك غير صالح/انسحاب)
notification_recipients.read_at:  NULL ──► timestamptz (خاص بكل مستلم وحده)
```

### 5.2 مصفوفة الأحداث المؤهّلة

| `source_type` | `event_kind` | `source_version` | الحقول الجوهرية (تغييرها فقط يُطلق `materially_updated`) | الاستهداف | الصلاحية المطلوبة |
| --- | --- | --- | --- | --- | --- |
| `announcement` | `published` (انتقال أول فقط؛ التعديل الجوهري = إصدار جديد) | `published_at` (+ `updated_at` للتحديث) | `title`, `body`, `priority`, `starts_at`, `ends_at` | صفوف `announcement_targets` حرفياً؛ أو `university_id` إن `audience_scope='university'` | `announcements.publish` |
| `calendar_event` | `published` | `published_at` | `title`, `starts_at`, `ends_at` | `university_id` + أبعاد الحدث الاختيارية | `calendar.publish` |
| `exam` | `created` / `materially_updated` | `updated_at` | `exam_date`, `exam_type`, `title` | نطاق `course_offering` المرتبط | `exams.manage` |
| `schedule` | `created` / `materially_updated` | `updated_at` | `day_of_week`, `start_time`, `end_time`, `room` | نطاق `course_offering` المرتبط | `schedules.manage` |
| `lecture` | `created` / `materially_updated` | `updated_at` | `lecture_date`, `start_time`, `end_time`, `room`, `topic` | نطاق `course_offering` المرتبط | `schedules.manage` |
| `resource` | `created` (حين يصبح `active`) | `updated_at` | `title`, `storage_path` (كوجود فقط — لا يُعرض) | نطاق `resource` المباشر + `offering_id` إن وُجد | `library.manage` |

### 5.3 قواعد الحارس (تُطبَّق في Trigger قبل إدراج الحدث)
1. **الإعلان/Tقويم:** فقط انتقال `old.status <> 'published' → new.status = 'published'`،
   أو (لإعلان منشور) تغيير أحد الحقول الجوهرية. المسودة لا تُطلق شيئاً.
2. **الاختبار/الجدول/المحاضرة:** `TG_OP = 'INSERT'` ⇒ `created`؛
   `UPDATE` مع تغيير حقل جوهري فقط ⇒ `materially_updated`؛
   الانتقال إلى `cancelled`/`archived` ⇒ **لا حدث**.
3. **المورد:** `INSERT` بحالة `active` ⇒ `created`؛ الأرشفة لا تُطلق شيئاً.
4. كل حارس يبني `idempotency_key` من `(source_type, source_id, event_kind, source_version)`
   ويستخدم `insert ... on conflict do nothing`. **لا استدعاء HTTP ولا إرسال Push من Trigger.**

### 5.4 الروابط الداخلية (`action_path`)
يُولَّد من نوع المصدر ومعرّفه فقط ضمن مسارات معروفة (مثل `/student/exams`،
`/student/schedule`، `/student/library`، `/student/announcements`)، ويُرفض أي
مسار يحتوي مخطّطاً أو `//` أو نطاقاً خارجياً. **التحقق النهائي من الصلاحية يتم عند
الفتح** (برومبت §15.16)، لا عند إنشاء الإشعار فقط.

---

## 6. سياسة الاستهداف (برومبت §§6.2، 7)

1. **الأبعاد:** الجامعة → الكلية → القسم (اختياري) → التخصص → المستوى → الدفعة →
   الشعبة، ومستخدم محدد عند الحاجة. كل حقل `NULL` = **لا تقييد** بهذا البعد
   ضمن النطاق الأعلى المحدد (وليس «استبعد الجميع»).
2. **AND لا OR:** تطبيق كل الأبعاد المحددة معاً. لا توسيع للجمهور «احتياطاً».
3. **الانتساب الفعّال فقط:** المستلم يجب أن يكون طالباً نشطاً بسجل
   `student_enrollments.status = 'active'` و`end_date is null`؛ لا سجلات تاريخية
   أو منتهية. الطالب ليس «مستوى واحد للأبد» — يُقرأ السجل الحالي وقت الحدث.
4. **سلامة السلسلة:** لا يُقبل `section` بلا `cohort`، ولا `cohort` بلا `level`،
   ولا `level` بلا `major`، ولا `department/major` بلا `college`، ولا أي بُعد
   لجامعة/كلية أخرى. تُفرض بـFK مركّبة + `check` (كما في `016`)، **وتُعاد التحقق
   في RPC** قبل création المستلمين.
5. **مصدر الجمهور:** الإعلانات من `announcement_targets`؛ بقية المصادر من نطاق
   `course_offering` / `resource` (يُشتق على الخادم من صف المصدر، لا من العميل).
6. **تفويض المنشئ:** RPC يرفض الحدث إن لم يستوفِ `actor_profile_id` شرطي
   `has_permission(الصلاحية المطلوبة)` و`scope_covers(...)` لكل أبعاد الجمهور.
   المندوب لا يستهدف خارج تكليفه؛ مدير الكلية خارج كليته؛ مدير الجامعة خارج جامعته.
7. **لا ثقة بالعميل:** `user_id` وكل معرّفات النطاق تُستخرج من الجلسة/صف المصدر،
   ولا تُقبل من طلب الواجهة تحت أي ظرف.
8. **`target_user_id`** يُسمح به فقط مع صلاحية إدارية وضمن نطاق الفاعل، ويُسجَّل
   في `notification_targets` للمراجعة.

---

## 7. منع التكرار والموثوقية (برومبت §9)

| المستوى | الآلية |
| --- | --- |
| الحدث | `unique (idempotency_key)` + `on conflict do nothing` |
| الإشعار | `event_id unique` ⇒ إشعار واحد لكل حدث |
| المستلم | `unique (notification_id, user_id)` + `on conflict do nothing` |
| مهمة Push | `unique (recipient_id, channel)`؛ إعادة المعالجة لا تُنشئ مهمة ثانية |
| المحاولة | `unique (outbox_id, attempt_no)`؛ كل إرسال صف محاولة جديد للمهمة نفسها |
| التزامن | `select ... for update skip locked` عند claim مهام الـ outbox + `locked_at/locked_by` مع lease تنتهي تلقائياً |
| Retry | backoff تدريجي، سقف محاولات，`failed_transient` يعاود و`failed_permanent` يُلغي المهمة ويُعطّل الاشتراك |
| الفشل | فشل Push **لا يحذف** الإشعار الداخلي ولا يغيّر `read_at` |

> مفتاح التكرار مشتق من معرّفات المصدر وإصداره — **ليس** من العنوان أو النص.

---

## 8. RLS والأمان (برومبت §15)

### 8.1 مصفوفة السياسات (كلها `to authenticated`، بلا `using (true)` على بيانات خاصة)

| الجدول | SELECT | INSERT | UPDATE | DELETE |
| --- | --- | --- | --- | --- |
| `notification_events` | `is_system_admin() or (has_permission('audit.read') and scope_intersects(university_id))` | لا (Trigger/RPC فقط) | لا | لا |
| `notifications` | `is_recipient(auth.uid(), id)` **أو** (صلاحية السجل + `scope_intersects(university_id)`) | لا (RPC فقط) | لا | لا |
| `notification_targets` | صلاحية السجل + `scope_intersects(university_id)` | لا (RPC فقط) | لا | لا |
| `notification_recipients` | `user_id = auth.uid()` فقط | لا (RPC فقط) | لا (دوال القراءة فقط) | لا |
| `notification_preferences` | `user_id = auth.uid()` | `user_id = auth.uid()` | `user_id = auth.uid()` | لا |
| `push_subscriptions` | `user_id = auth.uid()` | `user_id = auth.uid()` + قيم صالحة | `user_id = auth.uid()` (تحديث `revoked_at`/`last_used_at`) | لا (إلغاء عبر `revoked_at`) |
| `notification_outbox` | **لا شيء** لـ`authenticated` | لا | لا | لا |
| `notification_delivery_attempts` | **لا شيء** لـ`authenticated` | لا | لا | لا |

> `is_recipient(profile_id, notification_id)` دالة `SECURITY DEFINER` مغلقة
> (`search_path = ''`، `revoke ... from public, anon, authenticated` ثم منح
> `authenticated` فقط عند الحاجة) تمنع أي مستخدم من رؤية سجل مستلم آخر،
> وتمنع Realtime من كشف إشعار غيره.

### 8.2 الدوال الجديدة (كلها `security definer` + `set search_path = ''` + منح مقيد)
- `notification_is_recipient(p_notification uuid)` — للسياسات وRealtime.
- `notification_mark_read(p_recipient uuid)` / `notification_mark_all_read()` — تتحقق من `user_id = auth.uid()`.
- `notification_unread_count()` — عدد غير المقروءة للمستخدم الحالي فقط.
- `notification_create_from_event(p_event uuid)` — تتحقق من الصلاحية/النطاق،
  تحلّ الجمهور، وتُطبّق التفضيلات، وتُدرج الإشعار/المستلمين/المهام ذرياً مع `on conflict`.
- `notification_admin_summary(p_from, p_to, p_type, p_status)` — أرقام تجميعية آمنة
  للسجل الإداري (عدد الإشعارات، المستلمين، غير المقروءة، نجاح/فشل Push) **بلا
  محتوى وبلا مفاتيح اشتراك**، وتتحقق من `audit.read`/`system_admin` + النطاق.
- `notification_subscribe`/`notification_unsubscribe` تُنفَّذ كإجراءات خادم
  (Server Actions) تستخرج `user_id` من الجلسة — لا تُعرض `p256dh`/`auth` في الواجهة.

### 8.3 الأسرار
- `NEXT_PUBLIC_VAPID_PUBLIC_KEY` عام فقط (يُضاف الاسم بلا قيمة إلى `.env.example`).
- `VAPID_PRIVATE_KEY` و`VAPID_SUBJECT` خادمان فقط، لا يظهران في `src` ولا `.env.example`
  كقيم، ولا في السجلات أو المحادثة.
- لا `service_role` في المتصفح أو المستودع. معالج الـ outbox يعمل على الخادم عبر
  `DATABASE_URL` ( يجب التحقق في الخطوة C أنه دور موثوق يتجاوز RLS عن قصد،
  وأن الاتصال غير معروض للعميل ).
- فحص تسريب الأسرار في `src` و`.env.example` ومخرجات البناء جزء من الخطوة G.

---

## 9. Realtime (برومبت §12)

1. إضافة `public.notification_recipients` إلى publication `supabase_realtime`
   مع `replica identity full` (لازم لرؤية قيم `read_at` القديمة/الجديدة).
2. القناة خاصة بالجلسة: `notification:user:<profile_id>`، مع فلتر
   `user_id=eq.<profile_id>`. **أسماء القنوات ليست حدّاً أمنياً**؛ RLS هو الحاسم،
   ويُختبر أن subscriber لا يرى صف مستخدم آخر.
3. البث **إشارة تغيّر فقط** (إدراج مستلم أو تغيير `read_at`)، ثم إعادة جلب
   القائمة والعدّاد من الخادم عبر RLS. لا يُبَثّ محتوى الإشعار ولا مفاتيح الاشتراك.
4. منع الاشتراك المكرر عند إعادة Render، وتنظيفه عند Unmount/تغيير المستخدم،
   وإعادة الجلب عند انقطاع الاتصال. Realtime ليس مصدر البيانات.

---

## 10. ما يُتحقَّق منه في الخطوة C قبل الاعتماد عليه

| البند | الحالة الآن | الإجراء |
| --- | --- | --- |
| طبيعة دور `DATABASE_URL` وهل يتجاوز RLS | غير مُتحقَّق | فحص قراءة فقط قبل كتابة معالج الـ outbox |
| تفعيل Realtime على المشروع السحابي | غير مُتحقَّق (`config.toml` محلي) | فحص عبر Management API؛ إن تعذّر يُوسَم «غير مُتحقَّق منه» |
| مفاتيح VAPID | غير متوفرة | تُطلب أسماؤها فقط من المالك؛ Push يبقى غير مُختبَر |
| مُشغّل JS للاختبارات | غائب بقرار د3 | pgTAP + `tsc`/`lint`/`build` فقط |
| بيانات تجريبية في مسارات محمية | ممنوعة | استبعاد `src/data/mock/notifications.ts` من المسارات الجديدة |

---

## 11. الخلاصة

التصميم أعلاه يغطي المخرجات 1–14 من برومبت §3 دون تجاوز المرحلة الخامسة،
وبدون أي تغيير على الجداول أو الأدوار أو الانتساب القائم. **كل ما سبق تصميم فقط**؛
لا يوجد ترحيل أو كود أو صلاحية جديدة بعد.
الموافقة على هذا المستند تسمح ببدء الخطوة C (الترحيل الإضافي + pgTAP + تحقق قراءة فقط).
