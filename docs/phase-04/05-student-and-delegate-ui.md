# المرحلة الرابعة — واجهات الطالب والمندوب والتكامل (H)

> **التاريخ:** 2026-11-19 · **الحالة:** مُنفَّذة وبانتظار اعتماد المالك.
> **الهدف:** استبدال آخر الواجهات التجريبية في مساحتَي الطالب والمندوب بقراءات حقيقية
> مقيّدة بـRLS، وتوحيد حالات التحميل/الفراغ/الخطأ، مع الإبقاء على تنبيه واضح في
> الواجهة العامة والتسجيل وفق قرار المالك (الخيار أ).

---

## 1. النطاق والقيود

- **لا تغيير في قاعدة البيانات ولا في الصلاحيات:** لم يُضف ترحيل، ولم تُعدَّل سياسات
  RLS أو مصفوفة الأدوار. مصدر القرار النهائي للعزل يبقى RLS في PostgreSQL.
- **الواجهة العامة والتسجيل تبقى تجريبية** بقرار صريح من المالك (الخيار أ)، مع تنبيه
  «بيانات تجريبية» في `src/app/(public)/page.tsx` و`src/app/(public)/announcements/page.tsx`
  و`src/features/auth/register-form.tsx`.
- **`/student/notifications` صفحة تنبيه فقط:** لا بيانات وهمية ولا أي عمل من المرحلة
  الخامسة (الإشعارات). تربط إلى الإعلانات بدل قائمة إشعارات متخيّلة.
- **المرحلة الخامسة (I) لم تبدأ** وتتطلب اعتماداً مستقلاً.

---

## 2. مساحة الطالب

### 2.1 طبقة القراءة `src/lib/data/student-portal.ts`

خادم فقط (`server-only` بحكم اعتمادها على كوكيز الجلسة). تقرأ دفعة واحدة عبر
`Promise.all` من:
`loadAcademicSnapshot`، `loadCoursesSnapshot`، `loadSchedulesSnapshot`،
`loadAnnouncementsSnapshot`، `loadResourcesSnapshot`، `loadStudentsSnapshot`،
`loadExamsSnapshot`، إضافة إلى `getCurrentUser`/`getCurrentProfile`.

قواعد البناء:

- يعيد `null` إن تعذّر الاتصال بأي لقطة أو غابت الجلسة؛ تعرض الصفحات حينها تنبيه
  «خدمة البيانات غير مهيأة» بدل بيانات مُختلقة.
- يُبنى الانتساب من `mapStudents(...).find(id === user.id).current`؛ وبدونه لا تظهر
  مقررات أو جداول (الإعلانات العامة المنشورة تبقى ظاهرة).
- تُصفّى الطروح إلى **النشطة** المطابقة للتخصص/المستوى/الدفعة في الانتساب الساري،
  ثم تُشتق منها المقررات والحصص. اسم المحاضر يُقرأ من `instructor_name` على الطرح
  (لا جدول `instructors` — قرار د5).
- الإعلانات: **المنشورة فقط**؛ المكتبة: **النشطة فقط**؛ الاختبارات: `scheduled`
  أو `modified` فقط. أي تصفية إضافية هي لتحسين العرض، وليست بديلاً عن RLS.

نماذج العرض في `src/types/student-portal.ts` (`StudentProfileView`،
`StudentAffiliationView`، `StudentCourseItem`). `creditHours` يُقبل `null` كما هو في
قاعدة البيانات، ويُعرض «—» أو يُجمع بـ`?? 0` بدل افتراض قيمة.

### 2.2 الصفحات والمكوّنات

| الصفحة | المصدر | ملاحظة |
| --- | --- | --- |
| `/student` | `loadStudentPortal` + `upcomingExams` | إحصاءات وملخص جدول اليوم وأحدث الإعلانات والملفات |
| `/student/courses` | `courseItems` | `AcademicCourseView` (مكوّن جديد بالأنواع الحقيقية) |
| `/student/schedule` | `schedules` + `offerings` | `AcademicScheduleView` (تبويبا اليوم/الأسبوع) |
| `/student/announcements` | `announcements` | `AcademicAnnouncementsView` (بحث + أولوية) |
| `/student/library` | `resources` | `AcademicLibraryView` + `ResourceDownloadButton` |
| `/student/profile` | `profile` + `enrollment` + `affiliation` | قراءة فقط؛ التعديل عبر إدارة الكلية |
| `/student/notifications` | — | تنبيه فقط، بلا بيانات |
| `/student/exams`، `/student/calendar` | طبقتا `exams`/`calendar` (G) | لم تُغيّر |

التنزيل في المكتبة يمرّ عبر `createResourceDownloadUrlAction({ id })`؛ لا يُمرَّر
`storage_path` إلى العميل، والرابط الموقّع ينتهي خلال 60 ثانية.

### 2.3 التخطيط وحالات النظام

`src/app/student/layout.tsx` يبني العنوان الفرعي من تكليف الطالب الساري وأسماء
المستوى/التخصص في الهيكل الأكاديمي (بدل `studentAcademicProfile` التجريبي).
أُضيفت `loading.tsx` و`error.tsx` و`not-found.tsx` — بلا بيانات وهمية، وبلا تفاصيل
داخلية في رسالة الخطأ.

---

## 3. مساحة المندوب

### 3.1 تسمية النطاق `src/lib/delegate-scope.ts`

دالة نقية `delegateScopeInfo(context, academic)` تجمع كل تكليفات المندوب **السارية**
من `context.delegateAssignments` وتُحلّل معرّفاتها إلى أسماء من لقطات الهيكل
(`mapUniversities`، `mapColleges`، `mapMajors`، `mapLevels`، `mapCohorts`،
`mapSections`). الناتج: تسمية مختصرة للقائمة، ووصف تفصيلي للوحة والتذييل، وقوائم
أسماء المستويات والدفعات. إن لم يوجد تكليف سارٍ تُعرض رسالة توضيحية بدل نطاق مُختلق.

### 3.2 الصفحات

| الصفحة | المدير المتصل بالخادم | الصلاحية المطلوبة للعرض/الإخفاء |
| --- | --- | --- |
| `/delegate/schedules` | `SchedulesManager` | `schedules.manage` |
| `/delegate/announcements` | `AnnouncementsManager` | `announcements.manage` + `announcements.publish` |
| `/delegate/resources` | `ResourcesManager` | `library.manage` + `library.read` |
| `/delegate/exams` | `ExamsManager` | `exams.manage` |

كل صفحة تقرأ نفس لقطات RLS التي تقرأها صفحة الإدارة المناظرة، ثم تمرّر الصفوف
والخيارات إلى المدير مع رايات من `contextHasPermission(context, ...)`. الإخفاء
تجربة استخدام فقط؛ RLS يمنع أي كتابة خارج النطاق. في الإعلانات يصبح الافتراضي
`targeted` حين لا يغطّي المستخدم الجامعة كاملةً (كما في إدارة الإعلانات).

لوحة `/delegate` تعرض العدّادات من الصفوف الحقيقية وسجل «آخر التحديثات» مرتباً
بـ`updatedAt` من المصادر الأربعة نفسها — لا سجل نشاط تجريبي.

أُضيفت `loading.tsx` و`error.tsx` و`not-found.tsx` للمساحة.

---

## 4. القرارات المتخذة داخل H

1. `StudentPortalData.profile` غير قابل للـ`null` لأن المحمّل ينشئه دائماً من الجلسة.
2. `StudentCourseItem.creditHours` يعكس قابلية العمود للـ`null` في قاعدة البيانات؛
   لا تُفترض قيمة.
3. إعادة استخدام المديرين المتصلين بالخادم في مساحة المندوب بدلاً من مديري
   `CrudManager` التجريبيين — لا مدير جديد ولا ازدواج منطق.
4. إزالة استيراد `@/data/mock` من مكوّنين قديمين غير مستخدمين في `features/students`
   (`library-browser`، `schedule-view`) عبر استبدال التسميات بدوال `status-labels`.
5. `/student/notifications` لا ينفّذ أي إشعار؛ تنبيه صريح بأن النظام من المرحلة الخامسة.

---

## 5. التحقق

التفاصيل والنتائج الكاملة في `06-test-plan-and-results.md` §15:

- `npx tsc --noEmit` ✅ · `npm run lint` ✅ · `npm run build` ✅ (47 مساراً).
- `node supabase/_manual_apply/run-tests.mjs` ✅ **416/416** (بلا اختبار جديد لأنه لا DDL).
- فحص ساكن: **لا استيراد `@/data/mock`** في `src/app/student` أو `src/app/delegate`.

**غير مُنفَّذ / غير مُتحقَّق منه:** اختبار E2E عبر المتصفح، التحقق البصري من RTL
والتجاوب، رفع/تنزيل ملف فعلي بحساب حقيقي، وأي اختبار وحدة JS (لا مُشغّل في المشروع).
