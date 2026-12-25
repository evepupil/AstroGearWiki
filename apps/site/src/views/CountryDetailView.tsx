import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLegacyOrClosed } from "@astrogear/catalog";
import { ArchiveIcon, ChevronRightIcon } from "lucide-react";
import { BrandAvatar, ProductCard, buildEnumLabels, type ProductCardLabels } from "@/components/catalog";
import { JsonLd } from "@/components/shell";
import { StatusPill } from "@/components/ui";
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
  const translator = getTranslator(locale);
  const { t } = translator;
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
  const activeItems = countryItems
    .filter((item) => !isLegacyOrClosed(item.lifecycleStatus))
    .sort((a, b) => (a.image ? 0 : 1) - (b.image ? 0 : 1) || a.name.localeCompare(b.name));

  const countryName = t(`country.${upper}`);
  const heading =
    locale === "en" && ENGLISH_SEO_COUNTRY_ADJECTIVES[upper]
      ? `${ENGLISH_SEO_COUNTRY_ADJECTIVES[upper]} Telescope & Astrophotography Brands`
      : `${countryName} — ${t("nav.brands")}`;

  const cardLabels: ProductCardLabels = {
    addToCompare: t("catalog.addToCompare"),
    removeFromCompare: t("catalog.removeFromCompare"),
    maxCompareReached: t("catalog.maxCompareReached"),
    lifecycleLabels: {
      active: t("lifecycle.active"),
      discontinued: t("lifecycle.discontinued"),
      bankrupt_legacy: t("lifecycle.bankrupt_legacy"),
      closed_acquired: t("lifecycle.closed_acquired"),
    },
    enumLabels: buildEnumLabels(translator),
  };

  const breadcrumbs = [
    { name: t("nav.home"), pathname: "/" },
    { name: t("nav.countries"), pathname: "/countries" },
    { name: countryName, pathname: `/countries/${upper.toLowerCase()}` },
  ];

  return (
    <div className="container-wiki py-6 md:py-8">
      <JsonLd data={buildBreadcrumbJsonLd(breadcrumbs, locale)} />

      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="mb-3 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
        <Link href={localizePath(locale, "/")} className="hover:text-foreground">
          {t("nav.home")}
        </Link>
        <ChevronRightIcon className="size-3.5" aria-hidden="true" />
        <Link href={localizePath(locale, "/countries")} className="hover:text-foreground">
          {t("nav.countries")}
        </Link>
        <ChevronRightIcon className="size-3.5" aria-hidden="true" />
        <span className="font-medium text-foreground">{countryName}</span>
      </nav>

      {/* Header */}
      <header className="mb-8 flex flex-col gap-4 border-b border-border pb-6">
        <h1 className="text-2xl leading-tight font-semibold tracking-[-0.015em] text-foreground sm:text-[28px]">
          {heading}
        </h1>
        <p className="max-w-3xl text-sm leading-6 text-muted-foreground sm:text-base">{t(`country.${upper}.desc`)}</p>

        {/* Brand Pills with 32px BrandAvatar (wiki-tpl country page pattern) */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {activeBrands.map((brand) => (
            <Link
              key={brand.slug}
              href={getBrandPath(brand.slug, locale)}
              className="inline-flex items-center gap-2 rounded-full border border-input bg-card py-1 pr-3.5 pl-1.5 text-sm font-medium text-foreground transition-colors hover:border-foreground"
            >
              <BrandAvatar name={brand.name} icon={brand.icon} className="size-7 text-[10px]" />
              <span>{brand.name}</span>
            </Link>
          ))}
        </div>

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
                    ? "rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground"
                    : "rounded-full border border-input bg-card px-3 py-1 text-xs font-medium text-foreground transition-colors hover:border-foreground"
                }
              >
                {t(`country.${code}`)}
              </Link>
            );
          })}
        </div>
      </header>

      {/* Active Equipment 5-Column Photo Grid */}
      {activeItems.length > 0 ? (
        <section aria-labelledby="country-equipment-heading" className="mb-12 flex flex-col gap-4">
          <h2 id="country-equipment-heading" className="text-xl leading-7 font-semibold text-foreground">
            {t("summary.itemCount", { count: activeItems.length })}
          </h2>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:gap-5 lg:grid-cols-4 xl:grid-cols-5">
            {activeItems.map((item, idx) => (
              <ProductCard
                key={item.slug}
                item={item}
                brandName={brandById.get(item.brandId)?.name ?? item.brandId}
                href={getGearPath(item, locale)}
                labels={cardLabels}
                priority={idx < 10}
              />
            ))}
          </div>
        </section>
      ) : null}

      {/* Archived / Bankrupt Legacy Brands in Country (Zero Affiliate Buttons) */}
      {archivedBrands.length > 0 ? (
        <section aria-labelledby="country-legacy-brands" className="flex flex-col gap-4 border-t border-border pt-8">
          <div className="flex flex-col gap-1">
            <h2 id="country-legacy-brands" className="flex items-center gap-2 text-lg font-semibold text-foreground">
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
                <div
                  key={brand.slug}
                  className="flex flex-col gap-3 rounded-xl border border-dashed border-status-legacy-stroke bg-status-legacy-bg p-4 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      href={getBrandPath(brand.slug, locale)}
                      className="flex items-center gap-2.5 text-base font-semibold text-foreground hover:underline"
                    >
                      <BrandAvatar name={brand.name} icon={brand.icon} className="size-8" />
                      <span>{brand.name}</span>
                    </Link>
                    <StatusPill tone="legacy" size="sm">
                      {t("lifecycle.bankrupt_legacy")}
                    </StatusPill>
                  </div>
                  {(() => {
                    const noteKey = `brandNotes.${brand.slug}`;
                    const localizedNote = translator.has(noteKey) ? t(noteKey) : brand.notes;
                    return localizedNote ? <p className="leading-5 text-muted-foreground">{localizedNote}</p> : null;
                  })()}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Link
                      href={getBrandPath(brand.slug, locale)}
                      className="rounded-full border border-input bg-card px-3 py-1 font-medium text-foreground hover:border-foreground"
                    >
                      {t("summary.itemCount", { count: itemsForBrand.length })} →
                    </Link>
                    {replacementBrand ? (
                      <Link
                        href={getBrandPath(replacementBrand.slug, locale)}
                        className="rounded-full bg-primary px-3 py-1 font-semibold text-primary-foreground"
                      >
                        {t("common.replacement")}: {replacementBrand.name} →
                      </Link>
                    ) : null}
                    <Link
                      href={getGuidePath("orion-meade-legacy-synta-compatibility-guide", locale)}
                      className="font-semibold text-foreground underline underline-offset-2"
                    >
                      Synta Compatibility →
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}
    </div>
  );
}
