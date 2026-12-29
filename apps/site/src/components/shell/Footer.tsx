import Link from "next/link";
import { localizePath } from "@/lib/i18n";
import type { SiteTranslator } from "@/lib/i18n";
import type { Locale } from "@/lib/types";
import { FooterLocaleLinks } from "./FooterLocaleLinks";

export interface FooterProps {
  readonly locale: Locale;
  readonly translator: SiteTranslator;
}

export function Footer({ locale, translator }: FooterProps) {
  const { t } = translator;

  const footerLinks = [
    { label: t("nav.about"), href: localizePath(locale, "/about") },
    { label: t("nav.data"), href: localizePath(locale, "/data") },
    { label: t("nav.brands"), href: localizePath(locale, "/brands") },
    { label: t("nav.countries"), href: localizePath(locale, "/countries") },
    { label: t("nav.backfocus"), href: localizePath(locale, "/backfocus") },
    { label: t("nav.guides"), href: localizePath(locale, "/guides") },
    { label: t("nav.glossary"), href: localizePath(locale, "/glossary") },
    { label: t("nav.contact"), href: localizePath(locale, "/contact") },
    { label: t("nav.disclosure"), href: localizePath(locale, "/disclosure") },
    { label: t("nav.disclaimer"), href: localizePath(locale, "/disclaimer") },
    { label: t("nav.privacy"), href: localizePath(locale, "/privacy") },
  ];

  return (
    <footer className="mt-14 border-t border-border bg-background text-sm text-muted-foreground">
      <div className="container-wiki flex flex-col gap-4 py-7">
        <div className="flex flex-col gap-3">
          <nav aria-label={t("nav.legalGroup")} className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            {footerLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="text-sm text-muted-foreground underline-offset-2 transition-colors hover:text-foreground hover:underline"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <FooterLocaleLinks locale={locale} label={t("nav.language")} />
        </div>

        <div className="flex flex-col gap-1 border-t border-border pt-4 text-xs leading-5 text-muted-foreground">
          <p>{t("legal.disclosureSummary")}</p>
          <p>
            {translator.has("compliance.disclosure.amazonAssociateNotice")
              ? t("compliance.disclosure.amazonAssociateNotice")
              : "As an Amazon Associate I earn from qualifying purchases."}
          </p>
          <p>{t("legal.disclaimerSummary")}</p>
          <p className="pt-0.5 text-foreground/75">{t("site.copyright", { year: 2026 })}</p>
        </div>
      </div>
    </footer>
  );
}
