#!/usr/bin/env node
/**
 * grant-admin.mjs — منح دور «مدير النظام» (system_admin) لمستخدم موجود.
 *
 * لماذا سكربت منفصل؟ لأن RPC `public.assign_role` يشترط أن يكون المُنفِّذ مدير
 * نظام بالفعل (منع التصعيد الذاتي) — فلا يمكنه إنشاء **أول** مدير نظام. لذلك
 * يُنشأ الأول بإدراج مباشر عبر Management API (يعمل بدور postgres ويتجاوز RLS).
 *
 * المتطلبات في .env.local (غير متتبع في Git):
 *   SUPABASE_ACCESS_TOKEN=sbp_...   # سرّي
 *   SUPABASE_PROJECT_REF=...        # أو NEXT_PUBLIC_SUPABASE_URL
 *
 * الخطوات:
 *   1) أنشئ المستخدم من لوحة Supabase: Authentication → Users → Add user
 *      (أو دع المستخدم يسجّل عبر /register).
 *   2) شغّل:  node supabase/_manual_apply/grant-admin.mjs <email>
 *      لعرض المديرين الحاليين:  node supabase/_manual_apply/grant-admin.mjs --list
 *
 * ⚠️ لا يُنشئ السكربت أي كلمة مرور، ولا يطبع أي قيم سرّية.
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
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    out[key] = value;
  }
  return out;
}

const env = { ...loadEnvFile(envFile), ...process.env };
const token = env.SUPABASE_ACCESS_TOKEN;

function projectRef() {
  if (env.SUPABASE_PROJECT_REF) return env.SUPABASE_PROJECT_REF.trim();
  const url = env.NEXT_PUBLIC_SUPABASE_URL || "";
  const m = url.match(/^https?:\/\/([a-z0-9]+)\.supabase\./i);
  return m ? m[1] : null;
}

const ref = projectRef();
if (!token) {
  console.error("خطأ: لم يُعثر على SUPABASE_ACCESS_TOKEN في .env.local.");
  process.exit(1);
}
if (!ref) {
  console.error("خطأ: لم يُعثر على معرّف المشروع (SUPABASE_PROJECT_REF أو NEXT_PUBLIC_SUPABASE_URL).");
  process.exit(1);
}

const endpoint = `https://api.supabase.com/v1/projects/${ref}/database/query`;

async function runQuery(sql) {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query: sql }),
  });
  const text = await res.text();
  if (!res.ok) {
    let detail = text;
    try {
      const j = JSON.parse(text);
      detail = j.message || j.error || text;
    } catch {
      /* keep raw */
    }
    throw new Error(`HTTP ${res.status}: ${detail}`);
  }
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return null;
  }
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const arg = process.argv[2];

try {
  console.log(`المشروع: ${ref}`);

  if (!arg || arg === "--list") {
    const rows = await runQuery(`select u.email, ra.status, ra.start_date
      from public.role_assignments ra
      join public.roles r on r.id = ra.role_id
      join public.profiles p on p.id = ra.profile_id
      join auth.users u on u.id = p.id
      where r.key = 'system_admin'
      order by ra.created_at desc;`);
    console.log("مديرو النظام الحاليون:");
    console.log(JSON.stringify(rows ?? [], null, 2));
    if (!arg) {
      console.log("\nللاستخدام: node supabase/_manual_apply/grant-admin.mjs <email>");
    }
    process.exit(0);
  }

  const email = arg.trim();
  if (!EMAIL_RE.test(email)) {
    console.error("خطأ: بريد إلكتروني غير صالح.");
    process.exit(1);
  }
  const safeEmail = email.replace(/'/g, "''");

  const sql = `with target as (
      select p.id as profile_id
      from public.profiles p
      join auth.users u on u.id = p.id
      where lower(u.email) = lower('${safeEmail}')
    ),
    role_row as (
      select id as role_id from public.roles where key = 'system_admin'
    ),
    ins as (
      insert into public.role_assignments (profile_id, role_id, start_date, status)
      select t.profile_id, r.role_id, current_date, 'active'
      from target t cross join role_row r
      where not exists (
        select 1 from public.role_assignments ra
        where ra.profile_id = t.profile_id and ra.role_id = r.role_id and ra.status = 'active'
      )
      returning id
    )
    select
      (select count(*)::int from target) as matched_profiles,
      (select count(*)::int from ins) as inserted_assignments,
      (select count(*)::int from public.role_assignments ra
         join public.roles rr on rr.id = ra.role_id
         where rr.key = 'system_admin' and ra.status = 'active') as active_system_admins;`;

  const result = await runQuery(sql);
  const row = Array.isArray(result) ? result[0] : result;
  console.log("النتيجة:", JSON.stringify(row ?? {}, null, 2));

  if (!row || row.matched_profiles === 0) {
    console.error(
      "\nلم يُعثر على مستخدم مطابق في profiles/auth.users. تأكد من إنشاء الحساب أولاً.",
    );
    process.exit(2);
  }
  if (row.inserted_assignments === 0) {
    console.log("\nالحساب يملك دور مدير النظام مسبقاً (لا تغيير).");
  } else {
    console.log("\nتم منح دور مدير النظام بنجاح.");
  }
} catch (err) {
  console.error("\nفشل:", err.message);
  process.exit(1);
}
