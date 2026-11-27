# اختبارات المشروع

هذا المجلد للاختبارات على مستوى التطبيق (TypeScript). أما اختبارات قاعدة البيانات
(العلاقات، القيود، RLS، Storage) فمكتوبة بـ **pgTAP** في `supabase/tests/`.

## الطبقات

| الطبقة | الموقع | الأداة | الحالة |
| --- | --- | --- | --- |
| قاعدة البيانات (RLS/قيود/عزل) | `supabase/tests/*.sql` | pgTAP | ✅ **494/494** على Supabase Cloud (انظر `docs/qa/QA-RESULTS.md`) |
| الوحدة (دوال نقية) | `tests/unit/` | (لم تُثبَّت أداة بعد) | ⏳ مؤجل |
| التكامل (واجهات + DB) | `tests/integration/` | (لم تُثبَّت أداة بعد) | ⏳ مؤجل |

## تشغيل اختبارات قاعدة البيانات

```bash
supabase start      # يتطلب Docker Desktop
supabase db reset   # migrations 001–009 + seed.sql
supabase test db    # يشغّل supabase/tests/*.sql
```

> ✅ شُغّلت الاختبارات فعلياً على Supabase Cloud: 88/88 في المرحلة الثانية، ثم 494/494
> في جولة QA اللاحقة. انظر `docs/phase-2/07-test-report.md` و`docs/qa/QA-RESULTS.md`.

## اختبارات الوحدة المقترحة (مؤجلة)

الدوال النقية القابلة للاختبار دون قاعدة بيانات:

- `src/lib/permissions/check.ts` — `coversScope`, `hasPermission`, `isSystemAdmin`.
- `src/lib/validation/*` — تحقق المدخلات.
- `src/lib/format.ts` — تنسيق التواريخ/الوقت النسبي.

تتطلب تثبيت أداة اختبار (مثل `vitest`) وهي غير مثبّتة حالياً.
