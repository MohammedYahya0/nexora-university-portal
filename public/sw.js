/*
 * Service Worker للإشعارات — المرحلة الخامسة (الخطوة E).
 *
 * مسؤولياته ثلاث فقط:
 *   1) التثبيت/التفعيل بلا تأخير (حتى يعمل الاشتراك الحالي فوراً).
 *   2) عرض إشعار من حدث `push` بمحمولة غير حساسة.
 *   3) فتح مسار داخلي آمن عند النقر (same-origin فقط).
 *
 * لا يجري هذا الملف أي طلب HTTP بنفسه، ولا يخزّن مفاتيح أو بيانات اشتراك،
 * ولا يعتبر وصول Push دليلاً على قراءة الإشعار (القراءة تُسجَّل في قاعدة البيانات).
 *
 * ملف JS خادم ثابت: لا يستورد وحدات TS ولا يتصل بـSupabase مباشرة.
 */

const DEFAULT_PATH = "/notifications";
const MAX_TITLE = 120;
const MAX_BODY = 300;

/** مسار داخلي فقط: يبدأ بـ/، وليس //، ولا يحتوي مخططاً أو شرطة مائلة عكسية. */
function safeInternalPath(value) {
  if (typeof value !== "string") return DEFAULT_PATH;
  if (value.length === 0 || value.length > 512) return DEFAULT_PATH;
  if (!value.startsWith("/")) return DEFAULT_PATH;
  if (value.startsWith("//")) return DEFAULT_PATH;
  if (value.includes("://") || value.includes("\\")) return DEFAULT_PATH;
  return value;
}

function safeText(value, max) {
  return typeof value === "string" && value.length > 0
    ? value.slice(0, max)
    : "";
}

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let data = {};
  if (event.data) {
    try {
      const parsed = event.data.json();
      if (parsed && typeof parsed === "object") data = parsed;
    } catch {
      data = { body: "" };
    }
  }

  const title = safeText(data.title, MAX_TITLE) || "إشعار جديد";
  const body = safeText(data.body, MAX_BODY);
  const path = safeInternalPath(data.path);
  const tag = safeText(data.tag, 80) || "university-portal";

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      tag,
      lang: "ar",
      dir: "rtl",
      data: { path },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const path = safeInternalPath(
    event.notification.data && event.notification.data.path,
  );
  // البناء من origin الخدمة نفسها يمنع أي رابط خارجي حتى لو تسلّل إلى البيانات.
  const target = new URL(path, self.location.origin).toString();

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clients) => {
        for (const client of clients) {
          if (
            client.url.startsWith(self.location.origin + "/") &&
            "navigate" in client &&
            "focus" in client
          ) {
            return client
              .navigate(target)
              .then((navigated) =>
                navigated ? navigated.focus() : self.clients.openWindow(target),
              )
              .catch(() => self.clients.openWindow(target));
          }
        }
        return self.clients.openWindow(target);
      }),
  );
});
