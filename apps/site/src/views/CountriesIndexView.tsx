import type { Metadata } from "next";
import Link from "next/link";
import { isLegacyOrClosed } from "@astrogear/catalog";
import { ChevronRightIcon, GlobeIcon } from "lucide-react";
import { JsonLd } from "@/components/shell";
import { Badge, Card, CardContent, CardHeader, CardTitle, StatusPill } from "@/components/ui";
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
import type { Locale } from "@/lib/types";

export function buildCountriesIndexMetadata(locale: Locale): Metadata {
  const { t } = getTranslator(locale);
  return buildPageMetadata({
    locale,
    pathname: "/countries",
    title: t("country.pageTitle"),
    description: t("country.pageSubtitle"),
  });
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
    <div className="container-wiki py-8">
      <JsonLd data={buildBreadcrumbJsonLd(breadcrumbs, locale)} />

      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
        <Link href={localizePath(locale, "/")} className="hover:text-brand">
          {t("nav.home")}
        </Link>
        <ChevronRightIcon className="size-3.5" aria-hidden="true" />
        <span className="font-medium text-foreground">{t("nav.countries")}</span>
      </nav>

      {/* Header */}
      <header className="mb-8 flex flex-col gap-2">
        <h1 className="text-[var(--text-2xl)] leading-[var(--leading-2xl)] font-bold tracking-tight text-foreground">
          {t("country.pageTitle")}
        </h1>
        <p className="max-w-3xl text-[var(--text-md)] leading-[var(--leading-md)] text-muted-foreground">
          {t("country.pageSubtitle")}
        </p>
      </header>

      {/* Country Grid */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {countryCodes.map((code) => {
          const brands = getBrandsByCountry(code);
          const brandIds = new Set(brands.map((b) => b.id));
          const itemCount = allItems.filter((item) => brandIds.has(item.brandId)).length;
          const activeCount = brands.filter((b) => !isLegacyOrClosed(b.lifecycleStatus)).length;
          const legacyCount = brands.length - activeCount;

          return (
            <Card key={code} className="transition-colors hover:border-brand">
              <CardHeader className="gap-2">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <GlobeIcon className="size-4 text-brand" aria-hidden="true" />
                    <Link href={getCountryPath(code, locale)} className="hover:text-brand">
                      {t(`country.${code}`)}
                    </Link>
                  </CardTitle>
                  <Badge variant="brand" className="font-mono">
                    {code}
                  </Badge>
                </div>
                <p className="text-sm leading-5 text-muted-foreground">{t(`country.${code}.desc`)}</p>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col gap-4">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <Badge variant="outline" className="font-mono tabular-nums">
                    {activeCount} {t("nav.brands")}
                  </Badge>
                  <Badge variant="secondary" className="font-mono tabular-nums">
                    {t("summary.itemCount", { count: itemCount })}
                  </Badge>
                  {legacyCount > 0 && (
                    <StatusPill tone="legacy" size="sm">
                      {legacyCount} {t("detail.legacyBannerTitle")}
                    </StatusPill>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {brands.map((brand) => {
                    const legacy = isLegacyOrClosed(brand.lifecycleStatus);
                    return (
                      <Link
                        key={brand.slug}
                        href={getBrandPath(brand.slug, locale)}
                        className={
                          legacy
                            ? "rounded-full border border-dashed border-status-legacy-stroke bg-status-legacy-bg px-2.5 py-0.5 text-xs text-status-legacy-fg hover:border-brand"
                            : "rounded-full border border-border bg-secondary/50 px-2.5 py-0.5 text-xs font-medium text-foreground hover:border-brand hover:text-brand"
                        }
                      >
                        {brand.name}
                      </Link>
                    );
                  })}
                </div>

                <div className="mt-auto border-t border-border pt-3">
                  <Link
                    href={getCountryPath(code, locale)}
                    className="text-xs font-semibold text-brand hover:underline"
                  >
                    {t("common.showAll")} ({t(`country.${code}`)}) →
                  </Link>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
