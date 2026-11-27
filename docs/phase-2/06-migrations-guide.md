# المرحلة الثانية — دليل الترحيلات والإعداد والنسخ الاحتياطي

> **الحالة الراهنة (2026-11-22):** الترحيلات شُغّلت فعلياً على Supabase Cloud
> (24 ترحيلاً، انظر `docs/qa/QA-RESULTS.md`). الخطوات أدناه مكتوبة وفق التوثيق
> الرسمي وتُحفظ كدليل إرشادي. ملاحظة: أُضيف الترحيل `025_fix_admin_unread_archived.sql`
> لإصلاح عدّاد الإشعارات المقروءة، ولم يُطبَّق على قاعدة البيانات بعد (بانتظار موافقة المالك).

---

## 1. المتطلبات

| الأداة | الغرض | الحالة على جهاز التطوير |
| --- | --- | --- |
| Docker Desktop | تشغيل Supabase محلياً | ❌ غير مثبّت |
| Supabase CLI | `supabase start/db push/test` | ❌ غير مثبّت |
| `psql` (اختياري) | تشغيل SQL مباشرة | ❌ غير مثبّت |
| Node.js 24 + npm 11 | المشروع | ✅ مثبّت |

---

## 2. الإعداد المحلي (Local Development)

```bash
# 1) تثبيت Supabase CLI (Windows عبر Scoop أو npm)
npm i -D supabase            # أو: scoop install supabase

# 2) تشغيل البيئة المحلية (يتطلب Docker Desktop يعمل)
supabase start

# 3) تطبيق الترحيلات على قاعدة محلية نظيفة
supabase db reset            # يشغّل migrations + seed.sql

# 4) تشغيل اختبارات pgTAP
supabase test db
```

> **ترتيب الترحيلات مهم:** `001 → 009` ثم `seed.sql`.

---

## 3. ربط المشروع بمشروع Supabase سحابي

```bash
supabase login
supabase link --project-ref <PROJECT_REF>
supabase db push             # يطبّق الترحيلات على المشروع المرتبط
```

بعد الربط، انسخ `.env.example` إلى `.env.local` واملأ:

```
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=...
```

> **أمان:** لا تُضاف مفاتيح سرية (Service Role / Secret) إلى `.env.local` المكشوف
> للعميل، ولا تُرسل في المحادثة، ولا تُرفع إلى Git.

---

## 4. توليد الأنواع (Types)

```bash
supabase gen types typescript --local > src/types/database.ts
# أو للمشروع المرتبط:
supabase gen types typescript --linked > src/types/database.ts
```

> الأنواع الحالية في `src/types/database.ts` مكتوبة يدوياً؛ عند أول تشغيل يُفضّل
> استبدالها بالمخرجات المولّدة ومقارنتها.

---

## 5. نسخ احتياطي واستعادة

```bash
# نسخة احتياطية (بيانات + مخطط)
supabase db dump -f backup.sql

# استعادة
psql "<CONNECTION_STRING>" -f backup.sql
```

- لا تُشغَّل عمليات النسخ/الاستعادة على قاعدة إنتاجية دون إذن صريح.
- لا تُخزَّن نسخ تحتوي بيانات حقيقية داخل المستودع.

---

## 6. التراجع (Rollback)

لا توجد ترحيلات `down` تلقائية. عند الحاجة للتراجع:

1. اكتب ترحيلاً جديداً (forward-only) يعكس التغيير — لا تُعدّل ترحيلاً مُطبّقاً.
2. أو استعد من نسخة احتياطية سابقة على بيئة اختبار أولاً.
3. **لا** تنفّذ `DROP` على جداول تحتوي بيانات تاريخية دون خطة موثّقة.

---

## 7. قواعد صارمة

- **لا تُعدّل ترحيلاً مُطبّقاً**؛ أضف ترحيلاً جديداً.
- **لا حذف نهائي** لسجلات أكاديمية (أرشفة منطقية فقط).
- **لا `service_role`** في كود العميل أو ملفات البيئة العامة.
- كل تغيير على المخطط يُتبَع بتحديث: `docs/phase-2/02-data-dictionary.md`،
  `03-erd.md`، و`src/types/database.ts`.

---

## 8. جدول الترحيلات

| الملف | المحتوى |
| --- | --- |
| `001_extensions_and_helpers.sql` | الامتدادات + `set_updated_at()` |
| `002_academic_structure.sql` | الجامعات ← الشعب + السنوات والفصول |
| `003_auth_profiles.sql` | `profiles`, `students`, `handle_new_user()` |
| `004_roles_and_permissions.sql` | الأدوار والصلاحيات والتكليفات |
| `005_student_enrollments.sql` | الانتساب الأكاديمي التاريخي |
| `006_audit_logs.sql` | سجل التدقيق + `write_audit_log()` |
| `007_security_helpers.sql` | دوال الصلاحيات والنطاق + إجراءات RPC |
| `008_enable_rls_and_policies.sql` | تفعيل RLS + السياسات + حارس الحالة |
| `009_storage_policies.sql` | الحاويات الخاصة + سياسات Storage |
| `../seed.sql` | بيانات التأسيس (أدوار/صلاحيات/جامعة/كلية/تخصص/مستويات/دفعات) |
