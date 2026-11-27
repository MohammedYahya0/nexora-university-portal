#!/usr/bin/env node
/**
 * apply-api.mjs — تطبيق الترحيلات عبر Supabase Management API (HTTPS).
 *
 * لماذا؟ الاتصال المباشر بقاعدة البيانات يحتاج IPv6 (غير متوفّر) أو Session
 * Pooler (يتطلب اشتراكاً مدفوعاً). هذه الواجهة تعمل عبر HTTPS (IPv4) وبتوكن مجاني.
 *
 * المتطلبات في .env.local (غير متتبع في Git):
 *   SUPABASE_ACCESS_TOKEN=sbp_...        # توكن وصول شخصي (سرّي)
 *   SUPABASE_PROJECT_REF=xxxxxxxxxxxx    # معرّف المشروع (اختياري إن وُجد رابط المشروع)
 *   NEXT_PUBLIC_SUPABASE_URL=https://<ref>.supabase.co   # لاستخراج المعرّف تلقائياً
 *
 * إنشاء التوكن: https://supabase.com/dashboard/account/tokens
 *
 * التشغيل:
 *   node supabase/_manual_apply/apply-api.mjs            # تطبيق كل الترحيلات + seed
 *   node supabase/_manual_apply/apply-api.mjs --check    # فحص الحالة فقط
 *   node supabase/_manual_apply/apply-api.mjs --seed-only
 */
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const supabaseDir = join(__dirname, "..");
const migrationsDir = join(supabaseDir, "migrations");
const seedFile = join(supabaseDir, "seed.sql");
const envFile = join(supabaseDir, "..", ".env.local");

const args = new Set(process.argv.slice(2));
const checkOnly = args.has("--check");
const seedOnly = args.has("--seed-only");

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
  console.error(
    "خطأ: لم يُعثر على SUPABASE_ACCESS_TOKEN في .env.local.\nأنشئ توكن وصول من: https://supabase.com/dashboard/account/tokens",
  );
  process.exit(1);
}
if (!ref) {
  console.error(
    "خطأ: لم يُعثر على معرّف المشروع. أضف SUPABASE_PROJECT_REF أو NEXT_PUBLIC_SUPABASE_URL إلى .env.local.",
  );
  process.exit(1);
}

const endpoint = `https://api.supabase.com/v1/projects/${ref}/database/query`;

async function runQuery(sql) {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query: sql }),
  });
  const text = await res.text();
  if (!res.ok) {
    let detail = text;
    try {
      const j = JSON.parse(text);
      detail = j.message || j.error || text;
    } catch {
      /* keep raw text */
    }
    const err = new Error(`HTTP ${res.status}: ${detail}`);
    err.status = res.status;
    throw err;
  }
  let parsed = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    /* not json */
  }
  return parsed;
}

async function runFile(label, path) {
  const sql = readFileSync(path, "utf8");
  process.stdout.write(`  … ${label}\r`);
  try {
    await runQuery(sql);
    console.log(`  ✔ ${label}`);
  } catch (err) {
    console.log(`  ’ ${label} — فشل`);
    throw err;
  }
}

async function check() {
  // متساهل: يعمل حتى قبل إنشاء الجداول (يُعيد null للجداول غير الموجودة).
  const countIf = (t) =>
    `case when to_regclass('public.${t}') is null then null else (select count(*)::int from public.${t}) end`;
  const q = `select json_build_object(
    'tables', (select count(*)::int from information_schema.tables where table_schema='public' and table_type='BASE TABLE'),
    'policies', (select count(*)::int from pg_policies where schemaname='public'),
    'universities', ${countIf("universities")},
    'colleges', ${countIf("colleges")},
    'majors', ${countIf("majors")},
    'levels', ${countIf("levels")},
    'cohorts', ${countIf("cohorts")},
    'roles', ${countIf("roles")},
    'permissions', ${countIf("permissions")}
  ) as s;`;
  const result = await runQuery(q);
  const row = Array.isArray(result) ? result[0] : result;
  const s = row && (row.s ?? row) ? row.s ?? row : row;
  console.log("الحالة الحالية:");
  console.log(JSON.stringify(s, null, 2));
}

try {
  console.log(`المشروع: ${ref}`);
  if (checkOnly) {
    await check();
    process.exit(0);
  }

  if (!seedOnly) {
    const files = readdirSync(migrationsDir)
      .filter((f) => f.endsWith(".sql"))
      .sort();
    console.log(`\nتطبيق ${files.length} ترحيلاً عبر Management API:`);
    for (const f of files) {
      await runFile(f, join(migrationsDir, f));
    }
  }

  console.log("\nتطبيق بيانات التأسيس (seed):");
  await runFile("seed.sql", seedFile);

  console.log("\nالتحقق:");
  await check();
  console.log("\nتم بنجاح.");
} catch (err) {
  console.error("\nتوقف التطبيق بسبب خطأ:");
  console.error("  ", err.message);
  process.exit(1);
}
