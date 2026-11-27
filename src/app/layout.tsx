import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans_Arabic } from "next/font/google";
import { ToastProvider } from "@/components/feedback/toast";
import { ServiceWorkerRegistrar } from "@/components/service-worker-registrar";
import { productIdentity } from "@/config/product";
import "./globals.css";

const plexArabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plex-arabic",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: `${productIdentity.name} — ${productIdentity.englishName}`,
    template: `%s | ${productIdentity.name}`,
  },
  description: productIdentity.description,
  applicationName: productIdentity.name,
  keywords: [...productIdentity.keywords],
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f7fb" },
    { media: "(prefers-color-scheme: dark)", color: "#0b1220" },
  ],
};

/**
 * سكربت صغير يُنفَّذ قبل رسم الصفحة لتفادي وميض الوضع الخاطئ (FOUC).
 * يقرأ تفضيل المستخدم من localStorage، ويرجع إلى تفضيل النظام.
 * يُخزَّن تفضيل العرض فقط — لا بيانات حساسة.
 */
const themeInitScript = `(function(){try{var s=localStorage.getItem("up-theme");var d=window.matchMedia("(prefers-color-scheme: dark)").matches;if(s==="dark"||(s!=="light"&&d)){document.documentElement.classList.add("dark");}}catch(e){}})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ar"
      dir="rtl"
      data-scroll-behavior="smooth"
      className={plexArabic.variable}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-screen bg-background text-foreground antialiased">
        <ServiceWorkerRegistrar />
        <a
          href="#main-content"
          className="sr-only-focusable fixed top-3 start-3 z-[100] rounded-[var(--radius-control)] bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-raised"
        >
          تخطَّ إلى المحتوى الرئيسي
        </a>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
