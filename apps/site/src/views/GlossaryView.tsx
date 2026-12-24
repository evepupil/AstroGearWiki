import type { Metadata } from "next";
import Link from "next/link";
import { LOCALE_META } from "@astrogear/catalog";
import { BookMarkedIcon, ChevronRightIcon, HashIcon } from "lucide-react";
import { JsonLd } from "@/components/shell";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui";
import { getEditorial, getSiteConfig, getTranslator, localizePath } from "@/lib/data";
import { buildBreadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";
import type { Locale } from "@/lib/types";

export function buildGlossaryMetadata(locale: Locale): Metadata {
  const { t } = getTranslator(locale);
  return buildPageMetadata({
    locale,
    pathname: "/glossary",
    title: t("glossary.pageTitle"),
    description: t("glossary.pageSubtitle"),
  });
}

export interface GlossaryViewProps {
  readonly locale: Locale;
}

export function GlossaryView({ locale }: GlossaryViewProps) {
  const { t } = getTranslator(locale);
  const editorial = getEditorial(locale);
  const site = getSiteConfig();
  const localeMeta = LOCALE_META[locale];

  const categories = ["optics", "mechanics", "equipment", "ecosystem"] as const;

  const categoryCounts = new Map<string, number>();
  for (const term of editorial.glossary) {
    categoryCounts.set(term.category, (categoryCounts.get(term.category) ?? 0) + 1);
  }

  const breadcrumbs = [
    { name: t("nav.home"), pathname: "/" },
    { name: t("nav.glossary"), pathname: "/glossary" },
  ];

  const definedTermSetJsonLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "DefinedTermSet",
    name: t("glossary.pageTitle"),
    description: t("glossary.pageSubtitle"),
    inLanguage: localeMeta.hreflang,
    url: `${site.siteOrigin.replace(/\/+$/, "")}${localizePath(locale, "/glossary")}`,
    hasDefinedTerm: editorial.glossary.map((term) => ({
      "@type": "DefinedTerm",
      name: term.title,
      description: term.definition,
      url: `${site.siteOrigin.replace(/\/+$/, "")}${localizePath(locale, "/glossary")}#${term.slug}`,
    })),
  };

  return (
    <div className="container-wiki py-8">
      <JsonLd data={[buildBreadcrumbJsonLd(breadcrumbs, locale), definedTermSetJsonLd]} />

      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
        <Link href={localizePath(locale, "/")} className="hover:text-brand">
          {t("nav.home")}
        </Link>
        <ChevronRightIcon className="size-3.5" aria-hidden="true" />
        <span className="font-medium text-foreground">{t("nav.glossary")}</span>
      </nav>

      {/* Header */}
      <header className="mb-6 flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <Badge variant="brand" className="font-mono tabular-nums">
            {editorial.glossary.length}
          </Badge>
          <span className="text-xs font-medium text-muted-foreground">{t("nav.glossary")}</span>
        </div>
        <h1 className="text-[var(--text-2xl)] leading-[var(--leading-2xl)] font-bold tracking-tight text-foreground">
          {t("glossary.pageTitle")}
        </h1>
        <p className="max-w-3xl text-[var(--text-md)] leading-[var(--leading-md)] text-muted-foreground">
          {t("glossary.pageSubtitle")}
        </p>
      </header>

      {/* Pure CSS Named-Peer Category Filter + Term Anchor Index */}
      <div className="flex flex-col gap-6">
        <input id="gl-cat-all" type="radio" name="gl-cat" defaultChecked className="peer/all sr-only" />
        <input id="gl-cat-optics" type="radio" name="gl-cat" className="peer/optics sr-only" />
        <input id="gl-cat-mechanics" type="radio" name="gl-cat" className="peer/mechanics sr-only" />
        <input id="gl-cat-equipment" type="radio" name="gl-cat" className="peer/equipment sr-only" />
        <input id="gl-cat-ecosystem" type="radio" name="gl-cat" className="peer/ecosystem sr-only" />

        <Card>
          <CardContent className="flex flex-col gap-4 p-4">
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t("common.filters")}>
              <label
                htmlFor="gl-cat-all"
                className="cursor-pointer rounded-full border border-input bg-card px-3.5 py-1 text-xs font-medium text-foreground transition-colors hover:border-brand peer-checked/all:border-brand peer-checked/all:bg-brand peer-checked/all:text-brand-foreground"
              >
                {t("common.all")} ({editorial.glossary.length})
              </label>
              {categories.map((cat) => {
                const count = categoryCounts.get(cat) ?? 0;
                const peerClass =
                  cat === "optics"
                    ? "peer-checked/optics:border-brand peer-checked/optics:bg-brand peer-checked/optics:text-brand-foreground"
                    : cat === "mechanics"
                      ? "peer-checked/mechanics:border-brand peer-checked/mechanics:bg-brand peer-checked/mechanics:text-brand-foreground"
                      : cat === "equipment"
                        ? "peer-checked/equipment:border-brand peer-checked/equipment:bg-brand peer-checked/equipment:text-brand-foreground"
                        : "peer-checked/ecosystem:border-brand peer-checked/ecosystem:bg-brand peer-checked/ecosystem:text-brand-foreground";
                return (
                  <label
                    key={cat}
                    htmlFor={`gl-cat-${cat}`}
                    className={`cursor-pointer rounded-full border border-input bg-card px-3.5 py-1 text-xs font-medium capitalize text-foreground transition-colors hover:border-brand ${peerClass}`}
                  >
                    {cat} ({count})
                  </label>
                );
              })}
            </div>

            <div className="flex flex-wrap gap-1.5 border-t border-border pt-3">
              {editorial.glossary.map((term) => (
                <a
                  key={term.slug}
                  href={`#${term.slug}`}
                  className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-foreground transition-colors hover:bg-brand hover:text-brand-foreground"
                >
                  <HashIcon className="size-3 opacity-70" aria-hidden="true" />
                  <span>{term.title}</span>
                </a>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Glossary Term Cards */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 peer-checked/optics:[&_[data-cat]:not([data-cat='optics'])]:hidden peer-checked/mechanics:[&_[data-cat]:not([data-cat='mechanics'])]:hidden peer-checked/equipment:[&_[data-cat]:not([data-cat='equipment'])]:hidden peer-checked/ecosystem:[&_[data-cat]:not([data-cat='ecosystem'])]:hidden">
          {editorial.glossary.map((term) => (
            <Card key={term.slug} id={term.slug} data-cat={term.category} className="scroll-mt-24">
              <CardHeader className="gap-2 pb-3">
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <BookMarkedIcon className="size-4 shrink-0 text-brand" aria-hidden="true" />
                    <a href={`#${term.slug}`} className="hover:text-brand">
                      {term.title}
                    </a>
                  </CardTitle>
                  <Badge variant="outline" className="shrink-0 capitalize">
                    {term.category}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="pt-3">
                <p className="text-[var(--text-md)] leading-[var(--leading-md)] text-foreground">{term.definition}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
