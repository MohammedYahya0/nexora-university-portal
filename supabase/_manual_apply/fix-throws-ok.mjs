import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const testsDir = join(__dirname, "..", "tests");

// يصلح نداءات throws_ok(sql, 'CODE', 'وصف')  ->  throws_ok(sql, 'CODE', NULL, 'وصف')
// لأن pgTAP يفسّر الوسيط الثالث كرسالة خطأ متوقعة لا كوصف.
const re = /^(\s*)'([0-9A-Z]{5})',\s*('(?:[^']|'')*'\);\s*)$/;

let changedFiles = 0;
let changedLines = 0;
for (const f of readdirSync(testsDir).filter((x) => x.endsWith(".sql")).sort()) {
  const p = join(testsDir, f);
  const text = readFileSync(p, "utf8");
  const lines = text.split(/\r?\n/);
  let n = 0;
  const out = lines.map((line) => {
    if (line.includes("NULL,")) return line;
    const m = line.match(re);
    if (m) {
      n++;
      return `${m[1]}'${m[2]}', NULL, ${m[3]}`;
    }
    return line;
  });
  if (n > 0) {
    writeFileSync(p, out.join("\n"), "utf8");
    changedFiles++;
    changedLines += n;
    console.log(`${f}: أُصلح ${n} نداءً`);
  } else {
    console.log(`${f}: لا تغيير`);
  }
}
console.log(`\nالمجموع: ${changedLines} نداءً في ${changedFiles} ملفاً.`);
