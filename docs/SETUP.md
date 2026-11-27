# دليل الإعداد — بوابتي الجامعية

يوثق هذا الملف بيئة التطوير الفعلية وخطوات التثبيت والتشغيل كما تم التحقق منها
فعلياً أثناء تنفيذ المرحلة صفر. أضيفت لاحقاً طبقات المصادقة وقاعدة البيانات؛
الحالة الراهنة موثّقة في `docs/qa/QA-RESULTS.md` و`docs/CHANGELOG.md`.

## 1. بيئة الاختبار

| العنصر | القيمة الفعلية |
| --- | --- |
| نظام التشغيل | Windows (Microsoft Windows NT 10.0.26300.0) — x64 |
| Node.js | `v24.20.0` |
| npm | `11.19.0` |
| Git | `2.56.0.4` (MinGit محمول — راجع القسم 6) |

## 2. الإصدارات الفعلية المثبتة

مستخرجة من `package.json` و `node_modules` و `package-lock.json`:

### التبعيات (dependencies)

| الحزمة | الإصدار في package.json | الإصدار المثبت |
| --- | --- | --- |
| `next` | `16.4.6` | 16.4.6 |
| `react` | `19.3.0` | 19.3.0 |
| `react-dom` | `19.3.0` | 19.3.0 |
| `@supabase/supabase-js` | `^2.119.0` | 2.119.0 |
| `@supabase/ssr` | `^0.12.7` | 0.12.7 |

### تبعيات التطوير (devDependencies)

| الحزمة | الإصدار في package.json | الإصدار المثبت |
| --- | --- | --- |
| `typescript` | `^5` | 5.9.3 |
| `tailwindcss` | `4.3.3` | 4.3.3 |
| `@tailwindcss/turbopack` | `4.3.3` | 4.3.3 |
| `eslint` | `^9` | 9.39.5 |
| `eslint-config-next` | `16.4.6` | 16.4.6 |
| `@types/node` | `^20` | 20.19.43 |
| `@types/react` | `^19` | مثبت عبر `^19` |
| `@types/react-dom` | `^19` | مثبت عبر `^19` |

> تم تثبيت Tailwind CSS 4 بالطريقة الرسمية لإصدار Tailwind 4: عبر
> `@import "tailwindcss";` في `src/app/globals.css` ومعالج Turbopack
> `@tailwindcss/turbopack` في `next.config.ts`. لا يوجد ملف
> `tailwind.config.js` لأن Tailwind 4 لا يحتاجه افتراضياً.

## 3. خطوات التثبيت

```bash
# 1) استنساخ/فتح المشروع ثم:
npm install
```

إن فشل `npm install` بسبب مساحة القرص، راجع القسم 7 (المشكلات الشائعة).

## 4. أوامر التشغيل

```bash
npm run dev        # خادم التطوير على http://localhost:3000
npm run build      # بناء الإنتاج
npm start          # تشغيل بناء الإنتاج
npm run lint       # فحص ESLint
npx tsc --noEmit   # فحص TypeScript
```

### ترتيب مهم

شغّل `npm run dev` أو `npm run build` **قبل** `npx tsc --noEmit`. السبب أن
`next-env.d.ts` يشير إلى `.next/types/routes.d.ts` وهو ملف مولَّد، ويُستخدم من
أنواع Next.js 16 مثل `LayoutProps`. بدون توليده سيفشل فحص الأنواع.

## 5. إعداد Supabase

هذه المرحلة تهيئ **الاتصال فقط**. لا جداول، ولا مصادقة، ولا سياسات RLS.

### الخطوات

1. سجّل الدخول أو أنشئ حساباً على [supabase.com](https://supabase.com).
2. أنشئ مشروعاً جديداً باسم `university-portal`.
3. اختر منطقة الاستضافة (Region) الأنسب لك من حيث القرب وتكلفة/zمن الاستجابة
   والامتثال. لا يوجد اختيار مفروض من المشروع.
4. انتظر انتهاء تهيئة المشروع.
5. من `Project Settings` انسخ:
   - **Project URL**
   - **Publishable Key** (يبدأ عادة بـ `sb_publishable_`)
6. في المشروع المحلي:

   ```bash
   cp .env.example .env.local
   ```

   ثم املأ القيمتين داخل `.env.local`.

7. أعد تشغيل `npm run dev`.

### أسماء متغيرات البيئة

| المتغير | النوع | الوصف |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | عام | رابط مشروع Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | عام | المفتاح العام القابل للنشر |

> لا تُدرج أي قيم سرية في هذا الملف. القيم الفعلية تعيش في `.env.local` فقط.

### أين يُقرأ الإعداد في الكود

- `src/lib/supabase/client.ts` — عميل المتصفح.
- `src/lib/supabase/server.ts` — عميل الخادم.

كلا الملفين يعيدان `null` مع تحذير في وحدة التحكم إذا غابت الإعدادات، بدل أن
ينهار التطبيق.

## 6. Git

تم تثبيت Git عبر MinGit المحمول (لا يحتاج صلاحيات مدير) في:

```text
D:\Tools\MinGit
```

لإضافته إلى جلسة الطرفية الحالية:

```powershell
$env:Path = "D:\Tools\MinGit\cmd;$env:Path"
git --version
```

لإضافته بشكل دائم للمستخدم:

```powershell
[Environment]::SetEnvironmentVariable(
  "Path",
  "D:\Tools\MinGit\cmd;" + [Environment]::GetEnvironmentVariable("Path", "User"),
  "User"
)
```

بديل مفضَّل على المدى الطويل: تثبيت Git الرسمي لـ Windows من
<https://git-scm.com/download/win> (يتطلب صلاحيات مدير).

## 7. حل المشكلات الشائعة

### `npm install` يفشل بخطأ `ENOSPC` / `no space left on device`

**السبب:** القرص الذي يقع عليه مخزن npm المؤقت (`npm cache`) أو `TEMP` ممتلئ.

**الحل:** انقل مخزن npm إلى قرص به مساحة:

```powershell
npm config set cache "D:\npm-cache"
$env:TEMP = "D:\npm-tmp"
$env:TMP  = "D:\npm-tmp"
```

ثم أعد `npm install`.

### `tsc --noEmit` يفشل بخطأ `Cannot find name 'LayoutProps'`

**السبب:** لم تُولَّد أنواع Next.js بعد.

**الحل:** شغّل `npm run dev` أو `npm run build` أولاً.

### `create-next-app` يرفض اسم المجلد

**السبب:** اسم مجلد المشروع يحتوي أحرفاً غير لاتينية (مثل `التطبيق`)، واسم
حزمة npm يجب أن يكون بصيغة URL-friendly.

**الحل:** أنشئ المشروع في مجلد باسم لاتيني مؤقت (`university-portal`) ثم انقل
المحتوى إلى المجلد المطلوب، أو عدّل حقل `name` في `package.json`.

### الصفحة تظهر `502 Bad Gateway` في المتصفح مباشرة بعد `npm run dev`

**السبب:** طلب الصفحة وصل قبل أن يكمل خادم التطوير أول تجميع.

**الحل:** أعد تحميل الصفحة بعد ظهور سطر `Ready` في الطرفية.

### تحذير `eslint@9.39.5 is no longer supported`

تحذير إلغاء (deprecation) من npm فقط، ولا يمنع البناء أو الفحص. يُعالج عند
ترقية ESLint في مرحلة لاحقة.
