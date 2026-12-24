import type { Metadata } from "next";
import type { ReactNode } from "react";
import { LOCALE_META } from "@astrogear/catalog";
import { getSiteConfig, getTranslator } from "@/lib/data";
import type { Locale } from "@/lib/types";
import "@/styles/globals.css";
import { SiteShell } from "./SiteShell";
import { ThemeInitScript } from "./ThemeInitScript";

export function buildRootMetadata(locale: Locale): Metadata {
  const site = getSiteConfig();
  const { t } = getTranslator(locale);

  return {
    metadataBase: new URL(site.siteOrigin),
    title: {
      default: `${t("site.title")} — ${t("site.shortTagline")}`,
      template: `%s | ${t("site.title")}`,
    },
    description: t("site.description"),
  };
}

export interface RootDocumentProps {
  readonly locale: Locale;
  readonly children: ReactNode;
}

export function RootDocument({ locale, children }: RootDocumentProps) {
  const langAttr = LOCALE_META[locale].hreflang;

  return (
    <html lang={langAttr} data-theme="light" suppressHydrationWarning>
      {/* eslint-disable-next-line @next/next/no-head-element -- App Router shared root document renders inline ThemeInitScript before paint */}
      <head>
        <ThemeInitScript />
      </head>
      <body className="flex min-h-dvh flex-col bg-background text-foreground">
        <SiteShell locale={locale}>{children}</SiteShell>
      </body>
    </html>
  );
}
