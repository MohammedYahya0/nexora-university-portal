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

const env = loadEnvFile(envFile);
const v = env.DATABASE_URL || "";

const count = (s, ch) => s.split(ch).length - 1;
const scheme = v.match(/^(postgresql|postgres):\/\//)?.[0] ?? "(none)";

console.log("Diagnostics for DATABASE_URL (no secret shown):");
console.log("  length              :", v.length);
console.log("  scheme              :", scheme);
console.log("  contains whitespace :", /\s/.test(v));
console.log("  starts with quote   :", /^["']/.test(v));
console.log("  ends with quote     :", /["']$/.test(v));
console.log("  '@' count           :", count(v, "@"));
console.log("  '#' present         :", v.includes("#"));
console.log("  '?' present         :", v.includes("?"));
console.log("  '%' present         :", v.includes("%"));
console.log("  '[' or ']' present  :", /[\[\]]/.test(v));
console.log("  '/' count           :", count(v, "/"));
console.log("  ':' count           :", count(v, ":"));
console.log("  has 'YOUR-PASSWORD' :", v.includes("YOUR-PASSWORD"));

// Try to parse and, if it fails, show which index breaks (index only, not char).
try {
  const u = new URL(v, "postgres://base");
  console.log("  URL parse           : OK");
  console.log("  host                :", u.hostname);
  console.log("  port                :", u.port);
  console.log("  user (name only)    :", u.username);
  console.log("  pathname            :", u.pathname);
} catch (e) {
  console.log("  URL parse           : FAILED ->", e.code || e.message);
}
