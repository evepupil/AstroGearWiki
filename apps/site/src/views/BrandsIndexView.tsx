import type { Metadata } from "next";
import Link from "next/link";
import { isLegacyOrClosed } from "@astrogear/catalog";
import { ArchiveIcon, Building2Icon, ChevronRightIcon, GlobeIcon } from "lucide-react";
import { JsonLd } from "@/components/shell";
import { Badge, Card, CardContent, CardHeader, CardTitle, StatusPill } from "@/components/ui";
import {
  getAllBrands,
  getAllItems,
  getAvailableCountryCodes,
  getBrandPath,
  getCountryPath,
  getTranslator,
  localizePath,
} from "@/lib/data";
import { buildBreadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";
import type { Brand, Locale } from "@/lib/types";

export function buildBrandsIndexMetadata(locale: Locale): Metadata {
  const { t } = getTranslator(locale);
  return buildPageMetadata({
    locale,
    pathname: "/brands",
    title: `${t("nav.brands")} — ${t("site.title")}`,
    description: t("country.pageSubtitle"),
  });
}

export interface BrandsIndexViewProps {
  readonly locale: Locale;
}

export function BrandsIndexView({ locale }: BrandsIndexViewProps) {
  const { t } = getTranslator(locale);
  const allBrands = getAllBrands();
  const allItems = getAllItems();
  const countries = getAvailableCountryCodes();

  const itemCountByBrand = new Map<string, number>();
  for (const item of allItems) {
    itemCountByBrand.set(item.brandId, (itemCountByBrand.get(item.brandId) ?? 0) + 1);
  }

  const activeBrands = allBrands
    .filter((b) => !isLegacyOrClosed(b.lifecycleStatus))
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name));

  const archivedBrands = allBrands
    .filter((b) => isLegacyOrClosed(b.lifecycleStatus))
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name));

  const breadcrumbs = [
    { name: t("nav.home"), pathname: "/" },
    { name: t("nav.brands"), pathname: "/brands" },
  ];

  const renderBrandCard = (brand: Brand) => {
    const count = itemCountByBrand.get(brand.id) ?? 0;
    const isLegacy = isLegacyOrClosed(brand.lifecycleStatus);
    const countryName = t(`country.${brand.countryCode}`);
    return (
      <Card
        key={brand.slug}
        variant={isLegacy ? "subtle" : "default"}
        className={isLegacy ? "border-dashed border-status-legacy-stroke/70" : "transition-colors hover:border-brand"}
      >
        <CardHeader className="gap-2 pb-3">
          <div className="flex items-start justify-between gap-2">
            <CardTitle className="text-base">
              <Link href={getBrandPath(brand.slug, locale)} className="transition-colors hover:text-brand">
                {brand.name}
              </Link>
            </CardTitle>
            {isLegacy ? (
              <StatusPill tone="legacy" size="sm">
                {t("lifecycle.bankrupt_legacy")}
              </StatusPill>
            ) : (
              <Badge variant="outline" className="font-mono tabular-nums">
                {t("summary.itemCount", { count })}
              </Badge>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <Link
              href={getCountryPath(brand.countryCode, locale)}
              className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary/50 px-2 py-0.5 text-foreground hover:border-brand hover:text-brand"
            >
              <GlobeIcon className="size-3" aria-hidden="true" />
              <span>{countryName}</span>
            </Link>
            {brand.parentGroup && <span>{brand.parentGroup}</span>}
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 pt-3">
          {brand.notes && <p className="line-clamp-2 text-xs leading-5 text-muted-foreground">{brand.notes}</p>}
          <div className="mt-auto flex items-center justify-between pt-1 text-xs">
            <span className="font-mono text-muted-foreground tabular-nums">{t("summary.itemCount", { count })}</span>
            <Link href={getBrandPath(brand.slug, locale)} className="font-semibold text-brand hover:underline">
              {t("common.viewDetails")} →
            </Link>
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="container-wiki py-8">
      <JsonLd data={buildBreadcrumbJsonLd(breadcrumbs, locale)} />

      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
        <Link href={localizePath(locale, "/")} className="hover:text-brand">
          {t("nav.home")}
        </Link>
        <ChevronRightIcon className="size-3.5" aria-hidden="true" />
        <span className="font-medium text-foreground">{t("nav.brands")}</span>
      </nav>

      {/* Header */}
      <header className="mb-6 flex flex-col gap-3">
        <h1 className="text-[var(--text-2xl)] leading-[var(--leading-2xl)] font-bold tracking-tight text-foreground">
          {t("nav.brands")}
        </h1>
        <p className="max-w-3xl text-[var(--text-md)] leading-[var(--leading-md)] text-muted-foreground">
          {t("country.pageSubtitle")}
        </p>

        {/* Quick Country Links */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="text-xs font-semibold text-muted-foreground">{t("nav.countries")}:</span>
          {countries.map((code) => (
            <Link
              key={code}
              href={getCountryPath(code, locale)}
              className="rounded-full border border-input bg-card px-3 py-1 text-xs font-medium text-foreground transition-colors hover:border-brand hover:text-brand"
            >
              {t(`country.${code}`)} ({code})
            </Link>
          ))}
        </div>
      </header>

      {/* Active Manufacturers */}
      <section aria-labelledby="active-brands-heading" className="mb-10 flex flex-col gap-4">
        <h2 id="active-brands-heading" className="flex items-center gap-2 text-lg font-bold text-foreground">
          <Building2Icon className="size-4 text-brand" aria-hidden="true" />
          <span>
            {t("common.activeOnly")} ({activeBrands.length})
          </span>
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {activeBrands.map((brand) => renderBrandCard(brand))}
        </div>
      </section>

      {/* Archived / Bankrupt Legacy Manufacturers */}
      {archivedBrands.length > 0 && (
        <section aria-labelledby="archived-brands-heading" className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <h2 id="archived-brands-heading" className="flex items-center gap-2 text-lg font-bold text-foreground">
              <ArchiveIcon className="size-4 text-status-legacy-fg" aria-hidden="true" />
              <span>
                {t("detail.legacyBannerTitle")} ({archivedBrands.length})
              </span>
            </h2>
            <p className="text-sm text-muted-foreground">{t("brand.legacyBrandNotice")}</p>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {archivedBrands.map((brand) => renderBrandCard(brand))}
          </div>
        </section>
      )}
    </div>
  );
}
