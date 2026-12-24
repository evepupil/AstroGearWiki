import type { Metadata } from "next";
import Link from "next/link";
import { isLegacyOrClosed } from "@astrogear/catalog";
import { ChevronRightIcon } from "lucide-react";
import { BrandAvatar, ImageStrip } from "@/components/catalog";
import { JsonLd } from "@/components/shell";
import {
  getAllItems,
  getAvailableCountryCodes,
  getBrandPath,
  getBrandsByCountry,
  getCountryPath,
  getTranslator,
  localizePath,
} from "@/lib/data";
import { buildBreadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";
import type { CatalogItem, Locale } from "@/lib/types";

export function buildCountriesIndexMetadata(locale: Locale): Metadata {
  const { t } = getTranslator(locale);
  return buildPageMetadata({
    locale,
    pathname: "/countries",
    title: t("country.pageTitle"),
    description: t("country.pageSubtitle"),
  });
}

function pickShowcase(brandIds: Set<string>, allItems: readonly CatalogItem[]): CatalogItem[] {
  const candidates = allItems
    .filter((item) => brandIds.has(item.brandId) && !isLegacyOrClosed(item.lifecycleStatus))
    .sort((a, b) => (a.image ? 0 : 1) - (b.image ? 0 : 1) || a.name.localeCompare(b.name));

  const picked: CatalogItem[] = [];
  const seenBrands = new Set<string>();
  for (const item of candidates) {
    if (picked.length >= 3) break;
    if (!seenBrands.has(item.brandId)) {
      picked.push(item);
      seenBrands.add(item.brandId);
    }
  }
  for (const item of candidates) {
    if (picked.length >= 3) break;
    if (!picked.some((p) => p.slug === item.slug)) picked.push(item);
  }
  return picked;
}

export interface CountriesIndexViewProps {
  readonly locale: Locale;
}

export function CountriesIndexView({ locale }: CountriesIndexViewProps) {
  const { t } = getTranslator(locale);
  const countryCodes = getAvailableCountryCodes();
  const allItems = getAllItems();

  const breadcrumbs = [
    { name: t("nav.home"), pathname: "/" },
    { name: t("nav.countries"), pathname: "/countries" },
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
        <span className="font-medium text-foreground">{t("nav.countries")}</span>
      </nav>

      {/* Header */}
      <header className="mb-8 flex flex-col gap-2">
        <h1 className="text-2xl leading-tight font-semibold tracking-[-0.015em] text-foreground sm:text-[28px]">
          {t("country.pageTitle")}
        </h1>
        <p className="max-w-3xl text-sm leading-6 text-muted-foreground sm:text-base">{t("country.pageSubtitle")}</p>
      </header>

      {/* Country Grid with 3-up real ImageStrip + BrandAvatar chips */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {countryCodes.map((code) => {
          const brands = getBrandsByCountry(code);
          const brandIds = new Set(brands.map((b) => b.id));
          const itemCount = allItems.filter((item) => brandIds.has(item.brandId)).length;
          const showcase = pickShowcase(brandIds, allItems);

          return (
            <article key={code} className="group flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
              <Link href={getCountryPath(code, locale)} className="block">
                <ImageStrip items={showcase} />
              </Link>

              <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-lg font-semibold text-foreground">
                  <Link href={getCountryPath(code, locale)} className="hover:underline">
                    {t(`country.${code}`)}
                  </Link>
                </h2>
                <span className="text-xs font-medium text-muted-foreground tabular-nums">
                  {t("summary.itemCount", { count: itemCount })}
                </span>
              </div>

              <p className="text-sm leading-5 text-muted-foreground">{t(`country.${code}.desc`)}</p>

              <div className="mt-auto flex flex-wrap gap-1.5 pt-2">
                {brands.map((brand) => {
                  const legacy = isLegacyOrClosed(brand.lifecycleStatus);
                  return (
                    <Link
                      key={brand.slug}
                      href={getBrandPath(brand.slug, locale)}
                      className={
                        legacy
                          ? "inline-flex items-center gap-1.5 rounded-full border border-dashed border-status-legacy-stroke bg-status-legacy-bg py-0.5 pr-2.5 pl-1 text-xs text-status-legacy-fg"
                          : "inline-flex items-center gap-1.5 rounded-full border border-input bg-background py-0.5 pr-2.5 pl-1 text-xs font-medium text-foreground transition-colors hover:border-foreground"
                      }
                    >
                      <BrandAvatar name={brand.name} icon={brand.icon} className="size-5 text-[9px]" />
                      <span>{brand.name}</span>
                    </Link>
                  );
                })}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
