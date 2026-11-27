#!/usr/bin/env node
/**
 * apply.mjs — تطبيق ترحيلات "بوابتي الجامعية" وبيانات التأسيس على قاعدة بيانات
 * Postgres/Supabase عبر اتصال مباشر (بدون Docker، وبدون محرّر SQL).
 *
 * الاستخدام:
 *   الطريقة (أ) — رابط واحد:
 *     أضف في .env.local:
 *       DATABASE_URL=postgresql://postgres.<ref>:<PASSWORD>@<host>:5432/postgres
 *     (إن احتوت كلمة المرور رموزاً خاصة، رمّزها: @ -> %40، # -> %23، % -> %25 ...)
 *
 *   الطريقة (ب) — متغيّرات منفصلة (موصى بها لكلمات المرور ذات الرموز الخاصة):
 *       DATABASE_HOST=<host>
 *       DATABASE_PORT=5432
 *       DATABASE_USER=postgres.<ref>
 *       DATABASE_PASSWORD=<كلمة المرور كما هي بلا ترميز>
 *       DATABASE_NAME=postgres
 *
 *   ثم شغّل:
 *     node supabase/_manual_apply/apply.mjs
 *
 * الأعلام:
 *   --check     : فحص الحالة فقط (الجداول/السياسات/البيانات) دون تطبيق.
 *   --seed-only : تطبيق بيانات التأسيس فقط.
 *
 * ملاحظة أمنية: لا تُطبع قيمة DATABASE_URL أبداً.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const __dirname = dirname(fileURLToPath(import.meta.url));
const supabaseDir = join(__dirname, ".."); // .../supabase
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

/**
 * صيغ الاتصال المدعومة:
 *  (1) DATABASE_URL — رابط كامل. إن احتوت كلمة المرور رموزاً خاصة، أضِف
 *      DATABASE_PASSWORD بالقيمة الصريحة (بلا ترميز) لنتجاوز كلمة مرور الرابط.
 *  (2) متغيّرات منفصلة كاملة:
 *      DATABASE_HOST, DATABASE_PORT, DATABASE_USER, DATABASE_PASSWORD, DATABASE_NAME
 */

// تحليل متساهل لرابط Postgres لا يعتمد على صيغة URL الصارمة (لتفادي رموز كلمة المرور).
function parsePgUrlLoose(url) {
  const m = url.match(/^(?:postgresql|postgres):\/\/(.+)$/s);
  if (!m) return null;
  let rest = m[1];
  const qIdx = rest.indexOf("?");
  if (qIdx !== -1) rest = rest.slice(0, qIdx);
  const atIdx = rest.lastIndexOf("@");
  const userinfo = atIdx === -1 ? "" : rest.slice(0, atIdx);
  const hostpart = atIdx === -1 ? rest : rest.slice(atIdx + 1);
  const colonIdx = userinfo.indexOf(":");
  const user = colonIdx === -1 ? userinfo : userinfo.slice(0, colonIdx);
  const password = colonIdx === -1 ? "" : userinfo.slice(colonIdx + 1);
  const slashIdx = hostpart.indexOf("/");
  const hostport = slashIdx === -1 ? hostpart : hostpart.slice(0, slashIdx);
  const database = slashIdx === -1 ? "postgres" : hostpart.slice(slashIdx + 1);
  const hpColon = hostport.lastIndexOf(":");
  const host = hpColon === -1 ? hostport : hostport.slice(0, hpColon);
  const port = hpColon === -1 ? 5432 : Number(hostport.slice(hpColon + 1));
  return { user, password, host, port, database };
}

const ssl = { rejectUnauthorized: false };
const passwordOverride = env.DATABASE_PASSWORD;

function describe(c) {
  return `${c.user}@${c.host}:${c.port}/${c.database}`;
}

let client = null;

if (env.DATABASE_HOST && env.DATABASE_USER && passwordOverride) {
  // (2) متغيّرات منفصلة كاملة
  const cfg = {
    host: env.DATABASE_HOST,
    port: env.DATABASE_PORT ? Number(env.DATABASE_PORT) : 5432,
    user: env.DATABASE_USER,
    password: passwordOverride,
    database: env.DATABASE_NAME || "postgres",
    ssl,
  };
  client = new pg.Client(cfg);
  console.log("اتصال: " + describe(cfg));
} else if (env.DATABASE_URL && passwordOverride) {
  // (1ب) رابط + كلمة مرور صريحة (تتجاوز كلمة مرور الرابط)
  const parsed = parsePgUrlLoose(env.DATABASE_URL);
  if (!parsed) {
    console.error("خطأ: تعذّر تحليل DATABASE_URL.");
    process.exit(1);
  }
  const cfg = { ...parsed, password: passwordOverride, ssl };
  client = new pg.Client(cfg);
  console.log("اتصال (بكلمة مرور صريحة): " + describe(cfg));
} else if (env.DATABASE_URL) {
  // (1أ) رابط كامل كما هو؛ وإن فشل، نحلّله بأنفسنا ونستخرج كلمة المرور الخام.
  try {
    client = new pg.Client({ connectionString: env.DATABASE_URL, ssl });
  } catch {
    const parsed = parsePgUrlLoose(env.DATABASE_URL);
    if (!parsed || !parsed.password) {
      console.error(
        "خطأ في صيغة DATABASE_URL. أضِف DATABASE_PASSWORD بقيمة كلمة المرور الصريحة.",
      );
      process.exit(1);
    }
    const cfg = { ...parsed, ssl };
    client = new pg.Client(cfg);
    console.log("اتصال (تحليل متساهل للرابط): " + describe(cfg));
  }
} else {
  console.error(
    [
      "خطأ: لم يُعثر على بيانات اتصال.",
      "أضف إلى .env.local إمّا DATABASE_URL، أو المتغيّرات المنفصلة:",
      "  DATABASE_HOST / DATABASE_PORT / DATABASE_USER / DATABASE_PASSWORD / DATABASE_NAME",
    ].join("\n"),
  );
  process.exit(1);
}

async function runFileTransaction(label, sql) {
  await client.query("begin");
  try {
    await client.query(sql);
    await client.query("commit");
    console.log(`  ✔ ${label}`);
  } catch (err) {
    await client.query("rollback");
    console.error(` ’ ${label} — فشل: ${err.message}`);
    if (err.position) {
      const pos = Number(err.position);
      const upto = sql.slice(0, pos);
      const line = upto.split("\n").length;
      console.error(`     الموضع: السطر ${line} داخل ${label}`);
    }
    throw err;
  }
}

async function verify() {
  const tables = await client.query(`
    select count(*)::int as n
    from information_schema.tables
    where table_schema = 'public' and table_type = 'BASE TABLE'`);
  const policies = await client.query(
    `select count(*)::int as n from pg_policies where schemaname = 'public'`,
  );
  const triggers = await client.query(`
    select count(*)::int as n
    from pg_trigger t
    join pg_class c on c.oid = t.tgrelid
    join pg_namespace ns on ns.oid = c.relnamespace
    where ns.nspname = 'public' and not t.tgisinternal`);

  console.log("");
  console.log(`الجداول في public: ${tables.rows[0].n} (المتوقع 18)`);
  console.log(`سياسات RLS: ${policies.rows[0].n}`);
  console.log(`Triggers: ${triggers.rows[0].n}`);

  const counts = await client.query(`
    select 'universities' t, count(*)::int n from public.universities
    union all select 'colleges', count(*)::int from public.colleges
    union all select 'majors', count(*)::int from public.majors
    union all select 'levels', count(*)::int from public.levels
    union all select 'cohorts', count(*)::int from public.cohorts
    union all select 'roles', count(*)::int from public.roles
    union all select 'permissions', count(*)::int from public.permissions
    order by t`);
  console.log("");
  console.log("البيانات:");
  for (const row of counts.rows) console.log(`  ${row.t} = ${row.n}`);
}

try {
  await client.connect();
  console.log("تم الاتصال بقاعدة البيانات.");

  if (checkOnly) {
    await verify();
    await client.end();
    process.exit(0);
  }

  if (!seedOnly) {
    const files = readdirSync(migrationsDir)
      .filter((f) => f.endsWith(".sql"))
      .sort();
    console.log(`\nتطبيق ${files.length} ترحيلاً:`);
    for (const f of files) {
      const sql = readFileSync(join(migrationsDir, f), "utf8");
      await runFileTransaction(f, sql);
    }
  }

  console.log("\nتطبيق بيانات التأسيس (seed):");
  await runFileTransaction("seed.sql", readFileSync(seedFile, "utf8"));

  await verify();
  console.log("\nتم بنجاح.");
  await client.end();
} catch (err) {
  console.error("\nتوقف التطبيق بسبب خطأ:");
  console.error("  code   :", err.code ?? "(none)");
  console.error("  message:", err.message ?? String(err));
  if (err.address) console.error("  address:", err.address);
  if (err.port) console.error("  port   :", err.port);
  try {
    await client.end();
  } catch {
    /* ignore */
  }
  process.exit(1);
}
