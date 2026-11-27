-- =============================================================================
-- 021_course_offerings_section_requires_cohort.sql
-- المرحلة الرابعة — المرحلة الفرعية C: تحصين سلامة بيانات الطرح.
--
-- المشكلة المكتشفة في الاختبار 12: المفتاح المركّب
-- course_offerings_section_scope_fk = (section_id, cohort_id) references
-- sections(id, cohort_id) يعمل بسلوك MATCH SIMPLE الافتراضي، أي إن وجود NULL في
-- أي عمود من المفتاح يُعفي الصف من التحقق — فيُقبل طرح بشعبة بلا دفعة. الواجهة
-- تمنع ذلك، لكن القاعدة يجب أن تفرضه (دفاع في العمق).
--
-- الحل: قيد CHECK بسيط. إضافي وآمن ولا يحذف بيانات (لا صفوف مخالفة عند التطبيق).
-- idempotent: إعادة التشغيل لا تُغيّر النتيجة.
-- =============================================================================

alter table public.course_offerings
  drop constraint if exists course_offerings_section_requires_cohort;
alter table public.course_offerings
  add constraint course_offerings_section_requires_cohort
  check (section_id is null or cohort_id is not null);

comment on constraint course_offerings_section_requires_cohort on public.course_offerings is
  'لا شعبة بلا دفعة: يُفرض في القاعدة لا في الواجهة فقط.';
