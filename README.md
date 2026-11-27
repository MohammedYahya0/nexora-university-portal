# بوابتي الجامعية (University Portal)

منصة جامعية إلكترونية عربية (RTL) قابلة للتوسع، تُبنى على Next.js و Supabase.
الجامعة التجريبية المرجعية: **جامعة إقليم سبأ** — كلية العلوم الإدارية والمالية —
تخصص علوم مالية ومصرفية — أربعة مستويات.

## الهوية الرسمية

| الحقل | القيمة |
| --- | --- |
| Product | بوابتي الجامعية / University Portal |
| Category | University Management & Academic Services Platform |
| Founder & Developer | محمد يحيى حاله / Mohammed Yahya Halah |
| Development Company | NEXORA — Technology & Software Development |
| Official Contact | [+967778039621](tel:+967778039621) |
| Attribution | A NEXORA Product |
| Copyright | © 2026 NEXORA. All Rights Reserved. |
| Version | 0.1.0 — build `local-20261121` (2026-11-21، محلي وغير منشور؛ يُعرّف تحديث الهوية لا أحدث تعديلات الكود) |

> بوابتي الجامعية | A NEXORA Product  
> University Portal · An independent academic platform. · Developed by NEXORA.

المصدر المركزي لهذه البيانات هو `src/config/product.ts`. تُستهلك الثوابت من التخطيط والتذييل وصفحة «عن المنصة» وتسجيل الدخول ولوحة الإدارة؛ لا تُكرَّر يدوياً في الواجهات. بوابتي الجامعية تحتفظ بهويتها الأكاديمية، وNEXORA هي الشركة المطورة وجهة الدعم والحقوق وفق العقود. لا تُستبدل رمزية المنتج بشعار الشركة.

> **حالة المشروع (2026-11-22):** قاعدة البيانات والمصادقة والصلاحيات مُنفَّذة وتعمل فعلياً
> على Supabase، مع 52 مساراً في البناء و494/494 اختبار pgTAP. لا يزال المشروع **محلياً وغير
> منشور**، وقرار الإطلاق «لا GO ولا CONDITIONAL GO». التفاصيل في `docs/qa/QA-RESULTS.md`
> و`docs/CHANGELOG.md`.

## التقنيات

| التقنية | الإصدار | الدور |
| --- | --- | --- |
| Next.js (App Router) | 16.4.6 | إطار التطبيق، التوجيه، العرض من الخادم |
| React | 19.3.0 | طبقة الواجهة |
| TypeScript | 5.9.3 | سلامة الأنواع |
| Tailwind CSS | 4.3.3 | تنسيقات CSS |
| ESLint | 9.39.5 | فحص جودة الكود |
| Supabase JS | 2.119.0 | الاتصال بـ Supabase |
| @supabase/ssr | 0.12.7 | تكامل Supabase مع SSR |
| PostgreSQL (عبر Supabase) | — | قاعدة البيانات (مُنفَّذة ويعمل عليها التطبيق) |

## متطلبات التشغيل

- Node.js — إصدار LTS متوافق (تم الاختبار على `v24.20.0`).
- npm — (تم الاختبار على `11.19.0`).
- Git — لتهيئة المستودع.

## التثبيت

```bash
npm install
```

## التشغيل المحلي

```bash
npm run dev
```

ثم افتح المتصفح على العنوان الذي يعرضه Next.js، وعادة يكون
`http://localhost:3000`.

## أوامر أخرى

```bash
npm run build   # بناء الإنتاج
npm start       # تشغيل بناء الإنتاج
npm run lint    # فحص ESLint
npx tsc --noEmit  # فحص الأنواع
```

> **ملاحظة مهمة:** نوع `LayoutProps` وأمثاله من الأنواع المولَّدة في Next.js 16
> تُنشأ عند أول تشغيل لـ `next dev` أو `next build`. لذلك شغّل `npm run dev`
> أو `npm run build` قبل `npx tsc --noEmit` على نسخة جديدة من المشروع.

## إعداد Supabase

1. أنشئ مشروعاً على [supabase.com](https://supabase.com) باسم `university-portal`.
2. من إعدادات المشروع انسخ **Project URL** و **Publishable Key**.
3. انسخ `.env.example` إلى `.env.local` واملأ القيمتين.
4. أعد تشغيل خادم التطوير.

راجع `docs/SETUP.md` للتفاصيل الكاملة، و`docs/SECURITY.md` لقواعد الأسرار.

## وثائق الهوية والملكية

- [`docs/ownership/PROJECT_OWNERSHIP.md`](docs/ownership/PROJECT_OWNERSHIP.md) — الهوية الرسمية والملكية ونطاق الإثبات.
- [`docs/ownership/DEVELOPER_CREDITS.md`](docs/ownership/DEVELOPER_CREDITS.md) — المؤسس والشركة المطورة ومجالات المساهمة.
- [`docs/ownership/BRAND_GUIDELINES.md`](docs/ownership/BRAND_GUIDELINES.md) — قواعد استخدام الهوية والفصل بين المنتج والشركة.
- [`docs/ownership/RELEASE_HISTORY.md`](docs/ownership/RELEASE_HISTORY.md) — الإصدارات والأرقام والتواريخ والتغييرات.
- [`docs/ownership/THIRD_PARTY_LICENSES.md`](docs/ownership/THIRD_PARTY_LICENSES.md) — مصادر وتراخيص الطرف الثالث.

## وثائق التأسيس

- [`docs/SETUP.md`](docs/SETUP.md) — بيئة التطوير وخطوات التثبيت وحل المشكلات.
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — المعمارية وتنظيم المجلدات.
- [`docs/SECURITY.md`](docs/SECURITY.md) — قواعد الأمان والمفاتيح.
- [`docs/DATABASE.md`](docs/DATABASE.md) — حالة قاعدة البيانات وما هو مؤجل.
- [`docs/CHANGELOG.md`](docs/CHANGELOG.md) — سجل التغييرات.

## وثائق المرحلة الثانية

- [`docs/phase-2/01-requirements-and-decisions.md`](docs/phase-2/01-requirements-and-decisions.md)
- [`docs/phase-2/02-data-dictionary.md`](docs/phase-2/02-data-dictionary.md)
- [`docs/phase-2/03-erd.md`](docs/phase-2/03-erd.md)
- [`docs/phase-2/04-rbac-matrix.md`](docs/phase-2/04-rbac-matrix.md)
- [`docs/phase-2/05-rls-and-storage-security.md`](docs/phase-2/05-rls-and-storage-security.md)
- [`docs/phase-2/06-migrations-guide.md`](docs/phase-2/06-migrations-guide.md)
- [`docs/phase-2/07-test-report.md`](docs/phase-2/07-test-report.md)

> ⚠️ كل مخرجات المرحلة الثانية **مكتوبة ولم تُنفَّذ** (لا بيئة قاعدة بيانات بعد).
