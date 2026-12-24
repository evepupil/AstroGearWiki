import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LOCALE_META, isLegacyOrClosed } from "@astrogear/catalog";
import { BookOpenIcon, ChevronRightIcon, ClockIcon, LayersIcon, WrenchIcon } from "lucide-react";
import { JsonLd } from "@/components/shell";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, StatusPill } from "@/components/ui";
import {
  getBrandById,
  getEditorial,
  getGearPath,
  getGuidePath,
  getItemBySlug,
  getSiteConfig,
  getTranslator,
  localizePath,
} from "@/lib/data";
import { formatItemReferencePrice } from "@/lib/format";
import { buildBreadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";
import type { CatalogItem, Locale } from "@/lib/types";

export function buildGuideDetailMetadata(locale: Locale, guideSlug: string): Metadata {
  const { t } = getTranslator(locale);
  const editorial = getEditorial(locale);
  const guide = editorial.guides.find((item) => item.slug === guideSlug);
  if (!guide) {
    return buildPageMetadata({
      locale,
      pathname: `/guides/${guideSlug}`,
      title: t("guides.pageTitle"),
      description: t("guides.pageSubtitle"),
      noIndex: true,
    });
  }

  return buildPageMetadata({
    locale,
    pathname: `/guides/${guide.slug}`,
    title: guide.title,
    description: guide.summary,
    ogType: "article",
  });
}

export interface GuideDetailViewProps {
  readonly locale: Locale;
  readonly guideSlug: string;
}

export function GuideDetailView({ locale, guideSlug }: GuideDetailViewProps) {
  const { t } = getTranslator(locale);
  const editorial = getEditorial(locale);
  const guide = editorial.guides.find((item) => item.slug === guideSlug);
  if (!guide) {
    notFound();
  }

  const site = getSiteConfig();
  const localeMeta = LOCALE_META[locale];

  const relatedItems = guide.relatedSlugs
    .map((slug) => getItemBySlug(slug))
    .filter((entry): entry is CatalogItem => entry !== undefined);

  const otherGuides = editorial.guides.filter((g) => g.slug !== guide.slug);

  const relatedToolLabel =
    guide.relatedTool === "/fov-simulator"
      ? t("home.ctaFov")
      : guide.relatedTool === "/rig-builder"
        ? t("home.ctaRig")
        : guide.relatedTool === "/countries"
          ? t("nav.countries")
          : t("nav.mounts");

  const breadcrumbs = [
    { name: t("nav.home"), pathname: "/" },
    { name: t("nav.guides"), pathname: "/guides" },
    { name: guide.title, pathname: `/guides/${guide.slug}` },
  ];

  const articleJsonLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "TechArticle",
    headline: guide.title,
    description: guide.summary,
    dateModified: guide.updatedAt,
    inLanguage: localeMeta.hreflang,
    url: `${site.siteOrigin.replace(/\/+$/, "")}${localizePath(locale, `/guides/${guide.slug}`)}`,
    publisher: {
      "@type": "Organization",
      name: site.siteName,
      url: site.siteOrigin,
    },
  };

  return (
    <div className="container-wiki py-8">
      <JsonLd data={[buildBreadcrumbJsonLd(breadcrumbs, locale), articleJsonLd]} />

      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
        <Link href={localizePath(locale, "/")} className="hover:text-brand">
          {t("nav.home")}
        </Link>
        <ChevronRightIcon className="size-3.5" aria-hidden="true" />
        <Link href={localizePath(locale, "/guides")} className="hover:text-brand">
          {t("nav.guides")}
        </Link>
        <ChevronRightIcon className="size-3.5" aria-hidden="true" />
        <span className="font-medium text-foreground">{guide.title}</span>
      </nav>

      {/* Main 2-Column Article Layout */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        <article className="flex min-w-0 flex-col gap-6">
          <header className="flex flex-col gap-3 border-b border-border pb-5">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Badge variant="outline" className="uppercase">
                {guide.category.replace(/_/g, " ")}
              </Badge>
              <span className="inline-flex items-center gap-1 text-muted-foreground">
                <ClockIcon className="size-3.5" aria-hidden="true" />
                {t("guides.readingTime", { minutes: guide.readingMinutes })}
              </span>
              <span className="text-muted-foreground">{t("guides.updatedAt", { date: guide.updatedAt })}</span>
            </div>

            <h1 className="text-[var(--text-2xl)] leading-[var(--leading-2xl)] font-bold tracking-tight text-foreground">
              {guide.title}
            </h1>
            <p className="text-[var(--text-md)] leading-[var(--leading-md)] text-muted-foreground">{guide.summary}</p>
          </header>

          {/* Guide Sections */}
          <div className="flex flex-col gap-5">
            {guide.sections.map((section, idx) => (
              <Card key={section.heading} id={`section-${String(idx + 1)}`} className="scroll-mt-24">
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <span className="font-mono text-xs text-brand">0{idx + 1}</span>
                    <span>{section.heading}</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-3">
                  <p className="text-[var(--text-md)] leading-[var(--leading-md)] text-foreground">{section.body}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Related Equipment Mentioned in Guide */}
          {relatedItems.length > 0 && (
            <section aria-labelledby="guide-related-gear" className="mt-4 flex flex-col gap-4">
              <h2 id="guide-related-gear" className="flex items-center gap-2 text-lg font-bold text-foreground">
                <LayersIcon className="size-4 text-brand" aria-hidden="true" />
                <span>{t("common.compatibleWith")}</span>
              </h2>
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                {relatedItems.map((item) => {
                  const brand = getBrandById(item.brandId);
                  const legacy = isLegacyOrClosed(item.lifecycleStatus);
                  const price = legacy ? null : formatItemReferencePrice(item, localeMeta.defaultRegion, locale);
                  return (
                    <Link key={item.slug} href={getGearPath(item, locale)} className="group block">
                      <Card
                        variant={legacy ? "subtle" : "default"}
                        className={
                          legacy
                            ? "h-full border-dashed border-status-legacy-stroke/70"
                            : "h-full transition-colors group-hover:border-brand"
                        }
                      >
                        <CardContent className="flex items-center justify-between gap-3 p-4">
                          <div className="min-w-0">
                            <span className="text-xs text-muted-foreground">{brand?.name ?? item.brandId}</span>
                            <span className="line-clamp-1 block text-sm font-semibold text-foreground group-hover:text-brand">
                              {item.name}
                            </span>
                          </div>
                          {legacy ? (
                            <StatusPill tone="legacy" size="sm">
                              {t("lifecycle.bankrupt_legacy")}
                            </StatusPill>
                          ) : price !== null ? (
                            <Badge variant="outline" className="shrink-0 font-mono tabular-nums">
                              {price}
                            </Badge>
                          ) : null}
                        </CardContent>
                      </Card>
                    </Link>
                  );
                })}
              </div>
            </section>
          )}
        </article>

        {/* Sticky Sidebar: Related Tool CTA + Other Guides */}
        <aside className="flex flex-col gap-5 lg:sticky lg:top-[calc(var(--header-height)+16px)] lg:self-start">
          <Card variant="workbench" className="border-brand/30">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <WrenchIcon className="size-4 text-brand" aria-hidden="true" />
                <span>{t("detail.quickActionsHeading")}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 pt-3">
              <Button asChild variant="brand" size="default" className="w-full">
                <Link href={localizePath(locale, guide.relatedTool)}>
                  <span>{relatedToolLabel}</span>
                </Link>
              </Button>
              <Button asChild variant="outline" size="sm" className="w-full">
                <Link href={localizePath(locale, "/backfocus")}>{t("nav.backfocus")}</Link>
              </Button>
              <Button asChild variant="outline" size="sm" className="w-full">
                <Link href={localizePath(locale, "/glossary")}>{t("nav.glossary")}</Link>
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-sm">
                <BookOpenIcon className="size-4 text-brand" aria-hidden="true" />
                <span>{t("nav.guides")}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2.5 pt-3">
              {otherGuides.map((other) => (
                <Link
                  key={other.slug}
                  href={getGuidePath(other.slug, locale)}
                  className="block rounded-md border border-border bg-secondary/35 px-3 py-2 text-xs font-medium text-foreground transition-colors hover:border-brand hover:text-brand"
                >
                  {other.title}
                </Link>
              ))}
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
