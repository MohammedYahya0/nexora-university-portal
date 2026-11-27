# تراخيص الطرف الثالث — بوابتي الجامعية

هذا المستند يسجّل مصادر وتراخيص المكوّنات المستخدمة في المشروع. هذه المكوّنات مملوكة لأصحابها، ولا تُنسَب ملكيتها إلى بوابتي الجامعية أو NEXORA. كتابة إسناد أو حقوق نشر في المشروع لا تغيّر تراخيص الطرف الثالث.

## 1. التبعيات المباشرة

الإصدارات أدناه مقروءة من ملفات `package.json` المثبّتة داخل `node_modules`، والقيود المُعلَنة في `package.json` و`package-lock.json`. النص الكامل لكل ترخيص موجود في مجلد الحزمة تحت `node_modules/<package>/` إن وُجد.

| الحزمة | الإصدار المثبّت | الترخيص | المصدر |
| --- | --- | --- | --- |
| next | 16.4.6 | MIT | https://nextjs.org |
| react | 19.3.0 | MIT | https://react.dev/ |
| react-dom | 19.3.0 | MIT | https://react.dev/ |
| @supabase/ssr | 0.12.7 | MIT | https://github.com/supabase/ssr |
| @supabase/supabase-js | 2.119.0 | MIT | https://github.com/supabase/supabase-js |
| lucide-react | 1.73.0 | ISC | https://lucide.dev |
| server-only | 0.0.1 | MIT | https://reactjs.org/ |
| web-push | 4.0.0 | MPL-2.0 | https://github.com/web-push-libs/web-push |
| @tailwindcss/turbopack | 4.3.3 | MIT | https://tailwindcss.com |
| tailwindcss | 4.3.3 | MIT | https://tailwindcss.com |
| typescript | 5.9.3 | Apache-2.0 | https://www.typescriptlang.org/ |
| eslint | 9.39.5 | MIT | https://eslint.org |
| eslint-config-next | 16.4.6 | MIT | https://nextjs.org |
| pg | 8.23.1 | MIT | https://github.com/brianc/node-postgres |
| @types/node | 20.19.43 | MIT | https://github.com/DefinitelyTyped/DefinitelyTyped |
| @types/react | 19.3.0 | MIT | https://github.com/DefinitelyTyped/DefinitelyTyped |
| @types/react-dom | 19.3.0 | MIT | https://github.com/DefinitelyTyped/DefinitelyTyped |
| @types/web-push | 3.6.4 | MIT | https://github.com/DefinitelyTyped/DefinitelyTyped |

## 2. الخطوط

| الأصل | طريقة الاستخدام | الترخيص | المصدر |
| --- | --- | --- | --- |
| IBM Plex Sans Arabic | تُحمّل عبر `next/font/google` في `src/app/layout.tsx` | SIL Open Font License 1.1 | https://fonts.google.com/specimen/IBM+Plex+Sans+Arabic |

الخط يُحمّل من مصدره العام عبر Next.js، ولا يُوزَّع كملف مملوك داخل المشروع. راجع شروط الترخيص في مصدر الخط قبل أي توزيع مستقل.

## 3. الأصول والخدمات

- لا توجد صور أو شعارات مملوكة داخل `public/`؛ المحتوى هو `sw.js` (كود تابع للتطبيق) ومجلدات فارغة بـ`.gitkeep`.
- الأيقونات المستخدمة في الواجهة تأتي من `lucide-react` وفق ترخيص ISC.
- قاعدة البيانات مستضافة عبر Supabase وفق شروط الخدمة الخاصة بها؛ المشروع لا يدّعي ملكية الخدمة أو تراخيصها.
- PostgreSQL وبيئة التشغيل من مصادرهما الرسمية، ولا يُعدّان أصلاً مملوكاً للمنتج.

## 4. التبعيات غير المباشرة

توجد حزم إضافية مثبّتة كتبعيات للتبعيات المباشرة، وأسماؤها وإصداراتها وتجزئاتها موثّقة في `package-lock.json`. لا تُدرج في هذا الجدول تفصيلياً، لكنها تخضع لتراخيص أصحابها كما تظهر في بيانات كل حزمة داخل `node_modules`.

## 5. قاعدة التوثيق

1. لا تُضاف مكتبة أو أصل جديد قبل التحقق من ترخيصه وتسجيله هنا.
2. لا تُستخدم عبارة `© 2026 NEXORA. All Rights Reserved.` للادعاء بملكية حزم الطرف الثالث.
3. لا يُعدّ كون الكود مكتوباً داخل المستودع دليلاً على ملكية مكوّن خارجي.
4. أي تغيير في التبعيات يتطلب تحديث هذا الجدول و`docs/ownership/PROJECT_OWNERSHIP.md` و`docs/CHANGELOG.md`.
