#!/usr/bin/env node
/**
 * verify.mjs — تحقق تفصيلي (قراءة فقط) من حالة قاعدة بيانات "بوابتي الجامعية"
 * عبر Supabase Management API. لا يعدّل أي شيء.
 *
 * التشغيل:  node supabase/_manual_apply/verify.mjs
 */
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const envFile = join(__dirname, "..", "..", ".env.local");

function loadEnvFile(path) {
  const out = {};
  let text;
  try {
    text = readFileSync(path, "utf8");
  } catch {
    return out;
  }
  for (const line of text.split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const eq = t.indexOf("=");
    if (eq === -1) continue;
    const k = t.slice(0, eq).trim();
    let v = t.slice(eq + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'")))
      v = v.slice(1, -1);
    out[k] = v;
  }
  return out;
}

const env = { ...loadEnvFile(envFile), ...process.env };
const token = env.SUPABASE_ACCESS_TOKEN;
const ref = env.SUPABASE_PROJECT_REF;
if (!token || !ref) {
  console.error("خطأ: SUPABASE_ACCESS_TOKEN أو SUPABASE_PROJECT_REF غير مضبوط.");
  process.exit(1);
}
const endpoint = `https://api.supabase.com/v1/projects/${ref}/database/query`;

async function q(sql) {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query: sql }),
  });
  const text = await res.text();
  if (!res.ok) {
    let d = text;
    try {
      const j = JSON.parse(text);
      d = j.message || j.error || text;
    } catch {}
    throw new Error(`HTTP ${res.status}: ${d}`);
  }
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return text;
  }
}

function table(rows, cols) {
  if (!rows || rows.length === 0) return "(لا صفوف)";
  const widths = cols.map((c) =>
    Math.max(c.length, ...rows.map((r) => String(r[c] ?? "").length)),
  );
  const line = (cells) => cells.map((c, i) => String(c).padEnd(widths[i])).join("  ");
  const out = [line(cols), line(widths.map((w) => "-".repeat(w)))];
  for (const r of rows) out.push(line(cols.map((c) => r[c] ?? "")));
  return out.join("\n");
}

try {
  console.log(`المشروع: ${ref}\n`);

  console.log("========== 1) الجداول + حالة RLS ==========");
  const t = await q(`
    select c.relname as table_name,
           c.relrowsecurity as rls_enabled,
           (select count(*)::int from pg_policies p
             where p.schemaname='public' and p.tablename=c.relname) as policies,
           (select count(*)::int from pg_trigger tg
             where tg.tgrelid=c.oid and not tg.tgisinternal) as triggers
    from pg_class c
    join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relkind='r'
    order by c.relname;`);
  console.log(table(t, ["table_name", "rls_enabled", "policies", "triggers"]));

  console.log("\n========== 2) الدوال في public ==========");
  const f = await q(`
    select p.proname as function_name,
           pg_get_function_identity_arguments(p.oid) as args,
           p.prosecdef as security_definer
    from pg_proc p
    join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public'
    order by p.proname;`);
  console.log(table(f, ["function_name", "args", "security_definer"]));

  console.log("\n========== 3) الامتدادات ==========");
  const e = await q(`select extname, extversion from pg_extension order by extname;`);
  console.log(table(e, ["extname", "extversion"]));

  console.log("\n========== 4) حاويات التخزين ==========");
  const b = await q(`select id, name, public, file_size_limit from storage.buckets order by id;`);
  console.log(table(b, ["id", "name", "public", "file_size_limit"]));

  console.log("\n========== 5) محتوى البيانات (seed) ==========");
  console.log("\n-- universities --");
  console.log(table(await q(`select id, name, code, status from public.universities order by name;`),
    ["id", "name", "code", "status"]));
  console.log("\n-- colleges --");
  console.log(table(await q(`select id, name, code, university_id, status from public.colleges order by name;`),
    ["id", "name", "code", "university_id", "status"]));
  console.log("\n-- majors --");
  console.log(table(await q(`select id, name, code, college_id, department_id from public.majors order by name;`),
    ["id", "name", "code", "college_id", "department_id"]));
  console.log("\n-- levels --");
  console.log(table(await q(`select id, name, ordinal, major_id from public.levels order by ordinal;`),
    ["id", "name", "ordinal", "major_id"]));
  console.log("\n-- cohorts --");
  console.log(table(await q(`select id, name, level_id, status from public.cohorts order by name;`),
    ["id", "name", "level_id", "status"]));
  console.log("\n-- roles --");
  console.log(table(await q(`select key, name_ar, is_system from public.roles order by key;`),
    ["key", "name_ar", "is_system"]));
  console.log("\n-- permissions --");
  console.log(table(await q(`select key, description from public.permissions order by key;`),
    ["key", "description"]));
  console.log("\n-- role_permissions (ربط الأدوار بالصلاحيات) --");
  console.log(table(await q(`
    select r.key as role_key, count(rp.permission_id)::int as permissions
    from public.roles r
    left join public.role_permissions rp on rp.role_id = r.id
    group by r.key order by r.key;`), ["role_key", "permissions"]));
  console.log("\n-- جداول متوقعة فارغة --");
  console.log(table(await q(`
    select 'departments' t, count(*)::int n from public.departments
    union all select 'sections', count(*) from public.sections
    union all select 'academic_years', count(*) from public.academic_years
    union all select 'semesters', count(*) from public.semesters
    union all select 'students', count(*) from public.students
    union all select 'profiles', count(*) from public.profiles
    union all select 'role_assignments', count(*) from public.role_assignments
    union all select 'delegate_assignments', count(*) from public.delegate_assignments
    union all select 'student_enrollments', count(*) from public.student_enrollments
    union all select 'audit_logs', count(*) from public.audit_logs
    order by t;`), ["t", "n"]));
} catch (err) {
  console.error("فشل التحقق:", err.message);
  process.exit(1);
}
