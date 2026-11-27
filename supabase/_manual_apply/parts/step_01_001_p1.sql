-- ============================================================
-- PART 1 -- FROM: 001_extensions_and_helpers.sql (chunk 1)
-- ============================================================
-- =============================================================================
-- 001_extensions_and_helpers.sql
-- المرحلة الثانية — الإضافات والدوال المساعدة المشتركة.
-- المرجع: docs/phase-2/02-data-dictionary.md
-- ملاحظة: هذا الترحيل لم يُشغَّل بعد (لا توجد بيئة قاعدة بيانات). غير مُتحقَّق منه.
-- =============================================================================

-- امتدادات مطلوبة -------------------------------------------------------------
-- pgcrypto: gen_random_uuid (متوفّر أصلاً في PostgreSQL 13+، لكن نضمنه).
create extension if not exists "pgcrypto" with schema extensions;
-- citext: مقارنات نصية غير حسّاسة لحالة الأحرف (للرموز/الأسماء).
create extension if not exists "citext" with schema extensions;
-- btree_gist: مطلوب لقيود الاستبعاد (منع تداخل الفترات الزمنية) على أعمدة UUID.
create extension if not exists "btree_gist" with schema extensions;

-- دالة تحديث updated_at --------------------------------------------------------
-- تُستدعى من Trigger BEFORE UPDATE على كل جدول قابل للتحديث.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

comment on function public.set_updated_at() is
  'تحديث عمود updated_at تلقائياً عند كل تعديل.';
