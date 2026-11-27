#!/usr/bin/env node
/**
 * run-tests.mjs — تشغيل اختبارات pgTAP (supabase/tests/*.sql) عبر Management API.
 *
 * المشكلة: واجهة Management API تُعيد نتيجة آخر استعلام فقط، واختبارات pgTAP
 * تُصدر أسطر TAP عبر استعلامات متعددة. الحل: نُحوّل كل `select <assertion>()`
 * إلى `insert into _tap(line) select <assertion>()`، ثم نُعيد الجدول في النهاية.
 *
 * التشغيل:
 *   node supabase/_manual_apply/run-tests.mjs            # كل الاختبارات
 *   node supabase/_manual_apply/run-tests.mjs 01         # اختبار واحد بالبادئة
 *
 * كل ملف اختبار يبدأ بـ begin وينتهي بـ rollback فلا يبقى أثر في القاعدة.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const testsDir = join(__dirname, "..", "tests");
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
  let lastErr;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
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
    } catch (err) {
      lastErr = err;
      const transient = /fetch failed|ECONNRESET|ETIMEDOUT|socket hang up/i.test(
        String(err.message || err),
      );
      if (!transient || attempt === 3) throw err;
      await new Promise((r) => setTimeout(r, 1500 * attempt));
    }
  }
  throw lastErr;
}

/**
 * يقسّم SQL إلى عبارات على مستوى القمة، مع تجاهل `;` داخل النصوص
 * (المفردة '...' والمرمّزة $$...$$ والتعليقات). يعيد [{start,end}].
 */
function scanStatements(sql) {
  const n = sql.length;
  let i = 0;
  let state = "normal";
  let dollarTag = "";
  let atStart = true;
  let curStart = -1;
  const statements = [];
  while (i < n) {
    const c = sql[i];
    if (state === "normal") {
      if (c === "'") { state = "sq"; i++; continue; }
      if (c === "-" && sql[i + 1] === "-") { state = "lc"; i += 2; continue; }
      if (c === "/" && sql[i + 1] === "*") { state = "bc"; i += 2; continue; }
      if (c === "$") {
        const m = sql.slice(i).match(/^\$([A-Za-z_][A-Za-z0-9_]*)?\$/);
        if (m) { state = "dollar"; dollarTag = m[0]; i += dollarTag.length; continue; }
      }
      if (c === ";") {
        if (curStart !== -1) { statements.push({ start: curStart, end: i + 1 }); curStart = -1; }
        atStart = true; i++; continue;
      }
      if (/\s/.test(c)) { i++; continue; }
      if (atStart) { curStart = i; atStart = false; }
      i++; continue;
    }
    if (state === "sq") {
      if (c === "'") { if (sql[i + 1] === "'") { i += 2; continue; } state = "normal"; }
      i++; continue;
    }
    if (state === "dollar") {
      if (sql.startsWith(dollarTag, i)) { i += dollarTag.length; state = "normal"; continue; }
      i++; continue;
    }
    if (state === "lc") { if (c === "\n") state = "normal"; i++; continue; }
    if (state === "bc") { if (c === "*" && sql[i + 1] === "/") { i += 2; state = "normal"; continue; } i++; continue; }
  }
  if (curStart !== -1) statements.push({ start: curStart, end: n });
  return statements;
}

/** يحوّل ملف اختبار pgTAP ليعمل عبر Management API (يجمع أسطر TAP في جدول مؤقت). */
function transformForApi(sql) {
  const statements = scanStatements(sql);
  const edits = []; // {start, end, text}
  let finishHandled = false;

  for (const st of statements) {
    const text = sql.slice(st.start, st.end);
    const word = (text.match(/^[A-Za-z_]+/) || [""])[0].toLowerCase();

    if (word === "begin") {
      edits.push({
        start: st.end,
        end: st.end,
        text:
          "\ncreate temp table _tap(line text);\n" +
          "do $tap$ declare s text; begin select nspname into s from pg_namespace where oid = pg_my_temp_schema(); execute format('grant usage on schema %I to public', s); end $tap$;\n" +
          "grant all on _tap to public;",
      });
      continue;
    }

    if (word === "select") {
      if (/^select\s+no_plan\s*\(\s*\)\s*;\s*$/i.test(text)) {
        edits.push({ start: st.start, end: st.end, text: "insert into _tap(line) select no_plan()::text;" });
        continue;
      }
      edits.push({ start: st.start, end: st.start, text: "insert into _tap(line) " });
      if (/\bfinish\s*\(\s*\)/i.test(text) && !finishHandled) {
        edits.push({ start: st.end, end: st.end, text: "\nselect line from _tap order by ctid;" });
        finishHandled = true;
      }
    }
  }

  if (!finishHandled) {
    edits.push({ start: sql.length, end: sql.length, text: "\nselect line from _tap order by ctid;\n" });
  }

  edits.sort((a, b) => b.start - a.start);
  let out = sql;
  for (const e of edits) {
    out = out.slice(0, e.start) + e.text + out.slice(e.end);
  }
  return out;
}

const filter = process.argv[2];

try {
  await q("create extension if not exists pgtap;");
} catch (err) {
  console.error("تعذّر تفعيل pgTAP:", err.message);
  process.exit(1);
}

const files = readdirSync(testsDir)
  .filter((f) => f.endsWith(".sql"))
  .filter((f) => !filter || f.startsWith(filter))
  .sort();

let totalOk = 0;
let totalFail = 0;
const failures = [];

for (const f of files) {
  const original = readFileSync(join(testsDir, f), "utf8");
  const transformed = transformForApi(original);
  console.log(`\n===================== ${f} =====================`);
  try {
    const rows = await q(transformed);
    const tap = [];
    if (Array.isArray(rows)) {
      for (const r of rows) {
        const v = r && typeof r === "object" ? r.line : null;
        if (typeof v === "string") tap.push(v);
      }
    }
    let ok = 0;
    let fail = 0;
    for (const l of tap) {
      const s = l.trim();
      if (/^ok\s+\d+/i.test(s)) {
        ok++;
        console.log("  " + s);
      } else if (/^not ok\s+\d+/i.test(s)) {
        fail++;
        console.log("  " + s);
        failures.push(`${f} :: ${s}`);
      } else if (/^#/.test(s) || /^\d+\.\.\d+/.test(s)) {
        console.log("  " + s);
      }
    }
    if (tap.length === 0) {
      console.log("  (لا مخرجات TAP — مخرجات خام:)");
      console.log(JSON.stringify(rows, null, 2));
    }
    console.log(`  → ناجح: ${ok} | فاشل: ${fail}`);
    totalOk += ok;
    totalFail += fail;
  } catch (err) {
    console.log("  ✗ خطأ أثناء التنفيذ:", err.message);
    failures.push(`${f} :: ERROR ${err.message}`);
    totalFail++;
  }
}

console.log(`\n===================== الملخص =====================`);
console.log(`ناجح: ${totalOk} | فاشل: ${totalFail}`);
if (failures.length) {
  console.log("\nالإخفاقات:");
  for (const x of failures) console.log("  - " + x);
  process.exit(1);
}
