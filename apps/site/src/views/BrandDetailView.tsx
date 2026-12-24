import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LOCALE_META, buildItemFactSentence, isLegacyOrClosed } from "@astrogear/catalog";
import { ArchiveIcon, ChevronRightIcon, ExternalLinkIcon, GlobeIcon, LayersIcon, ScaleIcon } from "lucide-react";
import { JsonLd } from "@/components/shell";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, StatusPill } from "@/components/ui";
import {
  getBrandBySlug,
  getBrandPath,
  getComparePath,
  getCountryPath,
  getGearPath,
  getItemBySlug,
  getItemsByBrandSlug,
  getTranslator,
  localizePath,
} from "@/lib/data";
import { formatItemReferencePrice, formatWeightValue } from "@/lib/format";
import { buildBreadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";
import type { CatalogItem, EquipmentCategory, Locale } from "@/lib/types";

export function buildBrandDetailMetadata(locale: Locale, brandSlug: string): Metadata {
  const { t } = getTranslator(locale);
  const brand = getBrandBySlug(brandSlug);
  if (!brand) {
    return buildPageMetadata({
      locale,
      pathname: `/brands/${brandSlug}`,
      title: t("nav.brands"),
      description: t("country.pageSubtitle"),
      noIndex: true,
    });
  }

  const countryName = t(`country.${brand.countryCode}`);
  const items = getItemsByBrandSlug(brand.slug);
  return buildPageMetadata({
    locale,
    pathname: `/brands/${brand.slug}`,
    title: `${brand.name} — ${countryName}`,
    description:
      brand.notes ??
      `${brand.name} (${countryName}) — ${t("summary.itemCount", { count: items.length })}. ${t("site.shortTagline")}`,
  });
}

export interface BrandDetailViewProps {
  readonly locale: Locale;
  readonly brandSlug: string;
}

export function BrandDetailView({ locale, brandSlug }: BrandDetailViewProps) {
  const { t } = getTranslator(locale);
  const brand = getBrandBySlug(brandSlug);
  if (!brand) {
    notFound();
  }

  const items = getItemsByBrandSlug(brand.slug);
  const isLegacy = isLegacyOrClosed(brand.lifecycleStatus);
  const replacementBrand = brand.replacementBrandSlug ? getBrandBySlug(brand.replacementBrandSlug) : undefined;
  const localeMeta = LOCALE_META[locale];
  const countryName = t(`country.${brand.countryCode}`);

  const categoryLabels: Readonly<Record<EquipmentCategory, string>> = {
    smart_telescope: t("nav.smartTelescopes"),
    ota: t("nav.telescopes"),
    mount: t("nav.mounts"),
    camera: t("nav.cameras"),
    optical_accessory: t("nav.accessories"),
    filter: t("nav.accessories"),
  };

  const groupedByCategory = new Map<EquipmentCategory, CatalogItem[]>();
  for (const item of items) {
    const existing = groupedByCategory.get(item.category);
    if (existing) {
      existing.push(item);
    } else {
      groupedByCategory.set(item.category, [item]);
    }
  }

  const breadcrumbs = [
    { name: t("nav.home"), pathname: "/" },
    { name: t("nav.brands"), pathname: "/brands" },
    { name: brand.name, pathname: `/brands/${brand.slug}` },
  ];

  // Collect unique active replacement models referenced by archived items
  const replacementItems = Array.from(
    new Map(
      items
        .flatMap((item) => item.replacementSlugs)
        .map((slug) => getItemBySlug(slug))
        .filter((entry): entry is CatalogItem => entry !== undefined && !isLegacyOrClosed(entry.lifecycleStatus))
        .map((entry) => [entry.slug, entry] as const),
    ).values(),
  );

  return (
    <div className="container-wiki py-8">
      <JsonLd data={buildBreadcrumbJsonLd(breadcrumbs, locale)} />

      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
        <Link href={localizePath(locale, "/")} className="hover:text-brand">
          {t("nav.home")}
        </Link>
        <ChevronRightIcon className="size-3.5" aria-hidden="true" />
        <Link href={localizePath(locale, "/brands")} className="hover:text-brand">
          {t("nav.brands")}
        </Link>
        <ChevronRightIcon className="size-3.5" aria-hidden="true" />
        <span className="font-medium text-foreground">{brand.name}</span>
      </nav>

      {/* Brand Summary Header */}
      <Card className="mb-8">
        <CardHeader className="gap-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-[var(--text-2xl)] leading-[var(--leading-2xl)] font-bold tracking-tight text-foreground">
                  {brand.name}
                </h1>
                {isLegacy ? (
                  <StatusPill tone="legacy">{t("lifecycle.bankrupt_legacy")}</StatusPill>
                ) : (
                  <StatusPill tone="safe">{t("lifecycle.active")}</StatusPill>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                <Link
                  href={getCountryPath(brand.countryCode, locale)}
                  className="inline-flex items-center gap-1 font-medium text-foreground hover:text-brand"
                >
                  <GlobeIcon className="size-3.5 text-brand" aria-hidden="true" />
                  <span>
                    {t("brand.originCountry")}: {countryName} ({brand.countryCode})
                  </span>
                </Link>
                {brand.parentGroup && (
                  <span>
                    {t("brand.parentGroup")}: <strong className="text-foreground">{brand.parentGroup}</strong>
                  </span>
                )}
                <Badge variant="outline" className="font-mono tabular-nums">
                  {t("summary.itemCount", { count: items.length })}
                </Badge>
              </div>
            </div>

            {!isLegacy && brand.websiteUrl && (
              <Button asChild variant="outline" size="sm">
                <a href={brand.websiteUrl} target="_blank" rel="noopener noreferrer">
                  <span>{t("common.openOfficialSite")}</span>
                  <ExternalLinkIcon className="size-3.5" aria-hidden="true" />
                </a>
              </Button>
            )}
          </div>
        </CardHeader>

        {(brand.notes || isLegacy) && (
          <CardContent className="flex flex-col gap-4">
            {brand.notes && <p className="text-sm leading-6 text-foreground">{brand.notes}</p>}

            {/* Archived / Bankrupt Manufacturer Notice — Zero affiliate buttons */}
            {isLegacy && (
              <div className="flex flex-col gap-3 rounded-lg border border-dashed border-status-legacy-stroke bg-status-legacy-bg p-4">
                <div className="flex items-start gap-2.5">
                  <ArchiveIcon className="mt-0.5 size-4 shrink-0 text-status-legacy-fg" aria-hidden="true" />
                  <div className="flex flex-col gap-1 text-sm">
                    <span className="font-semibold text-foreground">{t("detail.legacyBannerTitle")}</span>
                    <p className="text-muted-foreground">
                      {t("warning.legacyNotice", { status: t("lifecycle.bankrupt_legacy") })}
                    </p>
                    <p className="text-xs text-muted-foreground">{t("brand.legacyBrandNotice")}</p>
                  </div>
                </div>

                {(replacementBrand || replacementItems.length > 0) && (
                  <div className="flex flex-col gap-2 border-t border-border pt-3">
                    <span className="text-xs font-semibold text-foreground">{t("detail.recommendedReplacements")}</span>
                    <div className="flex flex-wrap gap-2">
                      {replacementBrand && (
                        <Link
                          href={getBrandPath(replacementBrand.slug, locale)}
                          className="inline-flex items-center gap-1 rounded-full bg-brand px-3 py-1 text-xs font-semibold text-brand-foreground"
                        >
                          <span>{replacementBrand.name}</span>
                          <span aria-hidden="true">→</span>
                        </Link>
                      )}
                      {replacementItems.map((rep) => (
                        <Link
                          key={rep.slug}
                          href={getGearPath(rep, locale)}
                          className="inline-flex items-center gap-1 rounded-full border border-input bg-card px-3 py-1 text-xs font-medium text-foreground hover:border-brand hover:text-brand"
                        >
                          <span>{rep.name}</span>
                          <span aria-hidden="true">→</span>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        )}
      </Card>

      {/* Equipment List Grouped by Category */}
      <div className="flex flex-col gap-8">
        <h2 className="text-xl font-bold text-foreground">{t("brand.itemsHeading", { brand: brand.name })}</h2>

        {Array.from(groupedByCategory.entries()).map(([category, catItems]) => (
          <section key={category} className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 border-b border-border pb-2">
              <h3 className="flex items-center gap-2 text-base font-bold text-foreground">
                <LayersIcon className="size-4 text-brand" aria-hidden="true" />
                <span>{categoryLabels[category]}</span>
              </h3>
              {catItems.length >= 2 && (
                <Link
                  href={getComparePath(
                    catItems.slice(0, 4).map((i) => i.slug),
                    locale,
                  )}
                  className="inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline"
                >
                  <ScaleIcon className="size-3.5" aria-hidden="true" />
                  <span>{t("common.compareNow")}</span>
                </Link>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {catItems.map((item) => {
                const itemLegacy = isLegacy || isLegacyOrClosed(item.lifecycleStatus);
                const price = itemLegacy ? null : formatItemReferencePrice(item, localeMeta.defaultRegion, locale);
                return (
                  <Card
                    key={item.slug}
                    variant={itemLegacy ? "subtle" : "default"}
                    className={
                      itemLegacy
                        ? "border-dashed border-status-legacy-stroke/70"
                        : "transition-colors hover:border-brand"
                    }
                  >
                    <CardHeader className="gap-1.5 pb-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <CardTitle className="line-clamp-2 text-base">
                          <Link href={getGearPath(item, locale)} className="hover:text-brand">
                            {item.name}
                          </Link>
                        </CardTitle>
                        {itemLegacy ? (
                          <StatusPill tone="legacy" size="sm">
                            {t("lifecycle.bankrupt_legacy")}
                          </StatusPill>
                        ) : price !== null ? (
                          <Badge variant="outline" className="shrink-0 font-mono tabular-nums">
                            {price}
                          </Badge>
                        ) : null}
                      </div>
                    </CardHeader>
                    <CardContent className="flex flex-1 flex-col gap-3 pt-2.5">
                      <p className="line-clamp-3 text-xs leading-5 text-muted-foreground">
                        {buildItemFactSentence(item, brand.name)}
                      </p>
                      <div className="mt-auto flex items-center justify-between gap-2 border-t border-border pt-2.5 text-xs">
                        <span className="font-mono text-muted-foreground tabular-nums">
                          {item.weightKg !== undefined && item.weightKg !== null
                            ? formatWeightValue(item.weightKg, localeMeta.defaultUnitSystem, 2)
                            : t("common.verifiedAt", { date: item.provenance.verifiedAt.slice(0, 10) })}
                        </span>
                        <Link href={getGearPath(item, locale)} className="font-semibold text-brand hover:underline">
                          {t("common.viewDetails")} →
                        </Link>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
