-- ============================================================
-- PART 9 -- FROM: 004_roles_and_permissions.sql (chunk 3)
-- ============================================================

drop trigger if exists trg_delegate_assignments_updated_at on public.delegate_assignments;
create trigger trg_delegate_assignments_updated_at
  before update on public.delegate_assignments
  for each row execute function public.set_updated_at();
