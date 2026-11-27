// فحص تشخيصي مؤقت: هل مسار المصادقة الحقيقي متصل ويعمل؟
// يستخدم بيانات دخول غير موجودة (لا يُنشئ أي حساب).
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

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
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const key = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!url || !key) {
  console.log("RESULT: MISSING_ENV");
  process.exit(2);
}

const supabase = createClient(url, key);
const { data, error } = await supabase.auth.signInWithPassword({
  email: `nonexistent-check-${Date.now()}@example.invalid`,
  password: "wrong-password-12345678",
});

console.log("RESULT: REACHABLE");
console.log("error.message:", error?.message ?? "(none)");
console.log("error.status:", error?.status ?? "(none)");
console.log("hasUser:", Boolean(data?.user));
