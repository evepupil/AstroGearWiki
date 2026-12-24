import Link from "next/link";
import { localizePath } from "@/lib/i18n";
import type { SiteTranslator } from "@/lib/i18n";
import type { Locale } from "@/lib/types";

export interface FooterProps {
  readonly locale: Locale;
  readonly translator: SiteTranslator;
}

export function Footer({ locale, translator }: FooterProps) {
  const { t } = translator;

  const footerLinks = [
    { label: t("nav.about"), href: localizePath(locale, "/about") },
    { label: t("nav.data"), href: localizePath(locale, "/data") },
    { label: t("nav.countries"), href: localizePath(locale, "/countries") },
    { label: t("nav.backfocus"), href: localizePath(locale, "/backfocus") },
    { label: t("nav.glossary"), href: localizePath(locale, "/glossary") },
    { label: t("nav.contact"), href: localizePath(locale, "/contact") },
    { label: t("nav.disclosure"), href: localizePath(locale, "/disclosure") },
    { label: t("nav.disclaimer"), href: localizePath(locale, "/disclaimer") },
    { label: t("nav.privacy"), href: localizePath(locale, "/privacy") },
  ];

  return (
    <footer className="mt-16 border-t border-border bg-card text-sm text-muted-foreground">
      <div className="container-wiki flex flex-col gap-5 py-8">
        <nav aria-label={t("nav.legalGroup")} className="flex flex-wrap items-center gap-x-5 gap-y-2">
          {footerLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-foreground/85 transition-colors hover:text-brand"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex flex-col gap-1.5 border-t border-border pt-5 text-xs leading-5 text-muted-foreground">
          <p>{t("legal.disclosureSummary")}</p>
          <p>{t("legal.disclaimerSummary")}</p>
          <p className="pt-1 text-foreground/75">{t("site.copyright", { year: 2026 })}</p>
        </div>
      </div>
    </footer>
  );
}
