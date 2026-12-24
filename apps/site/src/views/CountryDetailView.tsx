import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LOCALE_META, isLegacyOrClosed } from "@astrogear/catalog";
import { ArchiveIcon, Building2Icon, ChevronRightIcon, GlobeIcon, LayersIcon } from "lucide-react";
import { JsonLd } from "@/components/shell";
import { Badge, Card, CardContent, CardHeader, CardTitle, StatusPill } from "@/components/ui";
import {
  getAllItems,
  getAvailableCountryCodes,
  getBrandBySlug,
  getBrandPath,
  getBrandsByCountry,
  getCountryPath,
  getGearPath,
  getGuidePath,
  getTranslator,
  localizePath,
} from "@/lib/data";
import { formatItemReferencePrice } from "@/lib/format";
import { buildBreadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";
import type { Locale } from "@/lib/types";

const ENGLISH_SEO_COUNTRY_ADJECTIVES: Readonly<Record<string, string>> = {
  CN: "Chinese",
  JP: "Japanese",
  US: "American (US)",
  FR: "French",
  DE: "German",
  TW: "Taiwanese",
};

export function buildCountryDetailMetadata(locale: Locale, codeParam: string): Metadata {
  const { t } = getTranslator(locale);
  const upper = codeParam.toUpperCase();
  const available = getAvailableCountryCodes();
  if (!available.includes(upper)) {
    return buildPageMetadata({
      locale,
      pathname: `/countries/${codeParam.toLowerCase()}`,
      title: t("country.pageTitle"),
      description: t("country.pageSubtitle"),
      noIndex: true,
    });
  }

  const countryName = t(`country.${upper}`);
  const desc = t(`country.${upper}.desc`);
  const title =
    locale === "en" && ENGLISH_SEO_COUNTRY_ADJECTIVES[upper]
      ? `${ENGLISH_SEO_COUNTRY_ADJECTIVES[upper]} Telescope & Astrophotography Brands`
      : `${countryName} — ${t("country.pageTitle")}`;

  return buildPageMetadata({
    locale,
    pathname: `/countries/${upper.toLowerCase()}`,
    title,
    description: desc,
  });
}

export interface CountryDetailViewProps {
  readonly locale: Locale;
  readonly countryCode: string;
}

export function CountryDetailView({ locale, countryCode }: CountryDetailViewProps) {
  const { t } = getTranslator(locale);
  const upper = countryCode.toUpperCase();
  const availableCodes = getAvailableCountryCodes();
  if (!availableCodes.includes(upper)) {
    notFound();
  }

  const brands = getBrandsByCountry(upper);
  const activeBrands = brands.filter((b) => !isLegacyOrClosed(b.lifecycleStatus));
  const archivedBrands = brands.filter((b) => isLegacyOrClosed(b.lifecycleStatus));
  const brandById = new Map(brands.map((b) => [b.id, b]));
  const countryItems = getAllItems().filter((item) => brandById.has(item.brandId));
  const activeHighlightItems = countryItems.filter((item) => !isLegacyOrClosed(item.lifecycleStatus)).slice(0, 12);

  const countryName = t(`country.${upper}`);
  const localeMeta = LOCALE_META[locale];
  const heading =
    locale === "en" && ENGLISH_SEO_COUNTRY_ADJECTIVES[upper]
      ? `${ENGLISH_SEO_COUNTRY_ADJECTIVES[upper]} Telescope & Astrophotography Brands`
      : `${countryName} — ${t("nav.brands")}`;

  const breadcrumbs = [
    { name: t("nav.home"), pathname: "/" },
    { name: t("nav.countries"), pathname: "/countries" },
    { name: countryName, pathname: `/countries/${upper.toLowerCase()}` },
  ];

  return (
    <div className="container-wiki py-8">
      <JsonLd data={buildBreadcrumbJsonLd(breadcrumbs, locale)} />

      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
        <Link href={localizePath(locale, "/")} className="hover:text-brand">
          {t("nav.home")}
        </Link>
        <ChevronRightIcon className="size-3.5" aria-hidden="true" />
        <Link href={localizePath(locale, "/countries")} className="hover:text-brand">
          {t("nav.countries")}
        </Link>
        <ChevronRightIcon className="size-3.5" aria-hidden="true" />
        <span className="font-medium text-foreground">{countryName}</span>
      </nav>

      {/* Header */}
      <header className="mb-8 flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="brand" className="font-mono">
            {upper}
          </Badge>
          <Badge variant="outline" className="font-mono tabular-nums">
            {brands.length} {t("nav.brands")}
          </Badge>
          <Badge variant="secondary" className="font-mono tabular-nums">
            {t("summary.itemCount", { count: countryItems.length })}
          </Badge>
        </div>

        <h1 className="text-[var(--text-2xl)] leading-[var(--leading-2xl)] font-bold tracking-tight text-foreground">
          {heading}
        </h1>
        <p className="max-w-3xl text-[var(--text-md)] leading-[var(--leading-md)] text-muted-foreground">
          {t(`country.${upper}.desc`)}
        </p>

        {/* Cross-country quick switcher */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          {availableCodes.map((code) => {
            const active = code === upper;
            return (
              <Link
                key={code}
                href={getCountryPath(code, locale)}
                className={
                  active
                    ? "rounded-full bg-brand px-3 py-1 text-xs font-semibold text-brand-foreground"
                    : "rounded-full border border-input bg-card px-3 py-1 text-xs font-medium text-foreground transition-colors hover:border-brand hover:text-brand"
                }
              >
                {t(`country.${code}`)}
              </Link>
            );
          })}
        </div>
      </header>

      {/* Active Brands in Country */}
      <section aria-labelledby="country-active-brands" className="mb-10 flex flex-col gap-4">
        <h2 id="country-active-brands" className="flex items-center gap-2 text-lg font-bold text-foreground">
          <Building2Icon className="size-4 text-brand" aria-hidden="true" />
          <span>
            {t("common.activeOnly")} ({activeBrands.length})
          </span>
        </h2>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {activeBrands.map((brand) => {
            const itemsForBrand = countryItems.filter((item) => item.brandId === brand.id);
            return (
              <Card key={brand.slug} className="transition-colors hover:border-brand">
                <CardHeader className="gap-2 pb-3">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="text-base">
                      <Link href={getBrandPath(brand.slug, locale)} className="hover:text-brand">
                        {brand.name}
                      </Link>
                    </CardTitle>
                    <Badge variant="outline" className="font-mono tabular-nums">
                      {t("summary.itemCount", { count: itemsForBrand.length })}
                    </Badge>
                  </div>
                  {brand.parentGroup && (
                    <span className="text-xs text-muted-foreground">
                      {t("brand.parentGroup")}: {brand.parentGroup}
                    </span>
                  )}
                </CardHeader>
                <CardContent className="flex flex-col gap-3 pt-3">
                  {brand.notes && <p className="line-clamp-3 text-xs leading-5 text-muted-foreground">{brand.notes}</p>}
                  <Link
                    href={getBrandPath(brand.slug, locale)}
                    className="mt-auto text-xs font-semibold text-brand hover:underline"
                  >
                    {t("brand.itemsHeading", { brand: brand.name })} →
                  </Link>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Archived / Bankrupt Legacy Brands in Country (e.g., US: Orion & Meade) — Zero Affiliate Buttons */}
      {archivedBrands.length > 0 && (
        <section aria-labelledby="country-legacy-brands" className="mb-10 flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <h2 id="country-legacy-brands" className="flex items-center gap-2 text-lg font-bold text-foreground">
              <ArchiveIcon className="size-4 text-status-legacy-fg" aria-hidden="true" />
              <span>
                {t("detail.legacyBannerTitle")} ({archivedBrands.length})
              </span>
            </h2>
            <p className="text-sm text-muted-foreground">{t("brand.legacyBrandNotice")}</p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {archivedBrands.map((brand) => {
              const itemsForBrand = countryItems.filter((item) => item.brandId === brand.id);
              const replacementBrand = brand.replacementBrandSlug
                ? getBrandBySlug(brand.replacementBrandSlug)
                : undefined;

              return (
                <Card key={brand.slug} variant="subtle" className="border-dashed border-status-legacy-stroke/70">
                  <CardHeader className="gap-2 pb-3">
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="text-base">
                        <Link href={getBrandPath(brand.slug, locale)} className="hover:text-brand">
                          {brand.name}
                        </Link>
                      </CardTitle>
                      <StatusPill tone="legacy" size="sm">
                        {t("lifecycle.bankrupt_legacy")}
                      </StatusPill>
                    </div>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-3 pt-3 text-xs">
                    {brand.notes && <p className="leading-5 text-muted-foreground">{brand.notes}</p>}
                    <p className="text-muted-foreground">
                      {t("warning.legacyNotice", { status: t("lifecycle.bankrupt_legacy") })}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <Link
                        href={getBrandPath(brand.slug, locale)}
                        className="rounded-full border border-input bg-card px-3 py-1 font-medium text-foreground hover:border-brand hover:text-brand"
                      >
                        {t("summary.itemCount", { count: itemsForBrand.length })} →
                      </Link>
                      {replacementBrand && (
                        <Link
                          href={getBrandPath(replacementBrand.slug, locale)}
                          className="rounded-full bg-brand px-3 py-1 font-semibold text-brand-foreground"
                        >
                          {t("common.replacement")}: {replacementBrand.name} →
                        </Link>
                      )}
                      <Link
                        href={getGuidePath("orion-meade-legacy-synta-compatibility-guide", locale)}
                        className="font-semibold text-brand hover:underline"
                      >
                        Synta Compatibility →
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>
      )}

      {/* Notable Active Equipment Highlights */}
      {activeHighlightItems.length > 0 && (
        <section aria-labelledby="country-equipment-heading" className="flex flex-col gap-4">
          <h2 id="country-equipment-heading" className="flex items-center gap-2 text-lg font-bold text-foreground">
            <LayersIcon className="size-4 text-brand" aria-hidden="true" />
            <span>
              {t("home.categoriesHeading")} — {countryName}
            </span>
          </h2>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {activeHighlightItems.map((item) => {
              const brand = brandById.get(item.brandId);
              const price = formatItemReferencePrice(item, localeMeta.defaultRegion, locale);
              return (
                <Link key={item.slug} href={getGearPath(item, locale)} className="group block">
                  <Card className="h-full transition-colors group-hover:border-brand">
                    <CardContent className="flex items-center justify-between gap-3 p-4">
                      <div className="min-w-0">
                        <span className="flex items-center gap-1 text-xs text-muted-foreground">
                          <GlobeIcon className="size-3" aria-hidden="true" />
                          {brand?.name ?? item.brandId}
                        </span>
                        <span className="line-clamp-1 block text-sm font-semibold text-foreground group-hover:text-brand">
                          {item.name}
                        </span>
                      </div>
                      {price !== null && (
                        <Badge variant="outline" className="shrink-0 font-mono tabular-nums">
                          {price}
                        </Badge>
                      )}
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
