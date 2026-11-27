import Link from "next/link";
import { GraduationCap, MapPin, Phone } from "lucide-react";
import { productIdentity } from "@/config/product";

const quickLinks = [
  { href: "/", label: "الرئيسية" },
  { href: "/announcements", label: "الإعلانات العامة" },
  { href: "/about", label: "عن المنصة" },
];

const accountLinks = [
  { href: "/login", label: "تسجيل الدخول" },
  { href: "/register", label: "إنشاء حساب طالب" },
  { href: "/forgot-password", label: "استعادة كلمة المرور" },
];

const areasLinks = [
  { href: "/student", label: "مساحة الطالب" },
  { href: "/delegate", label: "مساحة المندوب" },
  { href: "/admin", label: "مساحة الإدارة" },
];

export function PublicFooter() {
  return (
    <footer className="border-t border-border bg-card">
      <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {/* هوية المنصة */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="flex size-10 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-primary text-primary-foreground"
              >
                <GraduationCap className="size-5" />
              </span>
              <span className="flex flex-col leading-tight">
                <span className="text-base font-bold text-foreground">{productIdentity.name}</span>
                <span className="text-[11px] font-medium text-muted-foreground">
                  {productIdentity.englishName}
                </span>
              </span>
            </div>

            <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
              جامعتك، معلوماتك، مستقبلك. منصة عربية لتنظيم المعلومات الأكاديمية للطلاب في مكان
              واحد.
            </p>
          </div>

          {/* روابط سريعة */}
          <nav aria-labelledby="footer-quick" className="flex flex-col gap-3">
            <h2 id="footer-quick" className="text-sm font-semibold text-foreground">
              روابط سريعة
            </h2>
            <ul className="flex flex-col gap-2">
              {quickLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="rounded text-sm text-muted-foreground transition-colors hover:text-accent hover:underline"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* الحساب */}
          <nav aria-labelledby="footer-account" className="flex flex-col gap-3">
            <h2 id="footer-account" className="text-sm font-semibold text-foreground">
              الحساب
            </h2>
            <ul className="flex flex-col gap-2">
              {accountLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="rounded text-sm text-muted-foreground transition-colors hover:text-accent hover:underline"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* المساحات + تواصل */}
          <div className="flex flex-col gap-3">
            <h2 className="text-sm font-semibold text-foreground">المساحات</h2>
            <ul className="flex flex-col gap-2">
              {areasLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="rounded text-sm text-muted-foreground transition-colors hover:text-accent hover:underline"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>

            <ul className="mt-1 flex flex-col gap-2 text-sm text-muted-foreground">
              <li className="flex items-center gap-2">
                <MapPin className="size-4 shrink-0" aria-hidden="true" />
                <span>جامعة إقليم سبأ — بيانات تجريبية</span>
              </li>
              <li className="flex items-center gap-2">
                <Phone className="size-4 shrink-0" aria-hidden="true" />
                <a
                  href={productIdentity.contact.phoneHref}
                  dir="ltr"
                  className="rounded transition-colors hover:text-accent hover:underline"
                >
                  {productIdentity.contact.phone}
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-3 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted-foreground">
            {productIdentity.footerAttribution} · {productIdentity.copyright}
          </p>
          <p className="text-xs text-muted-foreground">
            بعض واجهات العرض تعتمد بيانات توضيحية؛ يُوضَّح ذلك داخل كل صفحة على حدة.
          </p>
        </div>
      </div>
    </footer>
  );
}
