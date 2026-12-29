import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLegacyOrClosed } from "@astrogear/catalog";
import { ArchiveIcon, ChevronRightIcon, ExternalLinkIcon, ScaleIcon } from "lucide-react";
import { BrandAvatar, BrandLogo, ProductCard, buildEnumLabels, type ProductCardLabels } from "@/components/catalog";
import { JsonLd } from "@/components/shell";
import { StatusPill } from "@/components/ui";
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
import { buildBreadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";
import type { CatalogItem, EquipmentCategory, Locale } from "@/lib/types";

const BRAND_TITLE_SUFFIXES: Readonly<Record<Locale, string>> = {
  en: "Optical Gear & Specs",
  de: "Ausrüstung & Optik-Daten",
  fr: "Matériel & Fiches Optiques",
  es: "Equipos y Especificaciones",
  ja: "機材・光学スペック一覧",
  zh: "器材与光学参数库",
};

export function buildBrandDetailMetadata(locale: Locale, brandSlug: string): Metadata {
  const translator = getTranslator(locale);
  const { t } = translator;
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
  const brandNoteKey = `brandNotes.${brand.slug}`;
  const localizedNote = translator.has(brandNoteKey) ? t(brandNoteKey) : brand.notes;
  const suffix = BRAND_TITLE_SUFFIXES[locale];
  return buildPageMetadata({
    locale,
    pathname: `/brands/${brand.slug}`,
    title: `${brand.name} — ${countryName} · ${suffix}`,
    description:
      localizedNote ??
      `${brand.name} (${countryName}) — ${suffix}: ${t("summary.itemCount", { count: items.length })}.`,
  });
}

function formatHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export interface BrandDetailViewProps {
  readonly locale: Locale;
  readonly brandSlug: string;
}

export function BrandDetailView({ locale, brandSlug }: BrandDetailViewProps) {
  const translator = getTranslator(locale);
  const { t } = translator;
  const brand = getBrandBySlug(brandSlug);
  if (!brand) {
    notFound();
  }

  const items = getItemsByBrandSlug(brand.slug);
  const isLegacy = isLegacyOrClosed(brand.lifecycleStatus);
  const replacementBrand = brand.replacementBrandSlug ? getBrandBySlug(brand.replacementBrandSlug) : undefined;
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
    if (existing) existing.push(item);
    else groupedByCategory.set(item.category, [item]);
  }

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
    { name: t("nav.brands"), pathname: "/brands" },
    { name: brand.name, pathname: `/brands/${brand.slug}` },
  ];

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
    <div className="container-wiki py-6 md:py-8">
      <JsonLd data={buildBreadcrumbJsonLd(breadcrumbs, locale)} />

      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
        <Link href={localizePath(locale, "/")} className="hover:text-foreground">
          {t("nav.home")}
        </Link>
        <ChevronRightIcon className="size-3.5" aria-hidden="true" />
        <Link href={localizePath(locale, "/brands")} className="hover:text-foreground">
          {t("nav.brands")}
        </Link>
        <ChevronRightIcon className="size-3.5" aria-hidden="true" />
        <span className="font-medium text-foreground">{brand.name}</span>
      </nav>

      {/* Brand Header (wiki-tpl pattern: 64px BrandLogo or 56px BrandAvatar + Brand Name + Country · Website) */}
      <header className="mb-8 flex flex-col gap-5 border-b border-border pb-7">
        <div className="flex flex-wrap items-center gap-5">
          {brand.logo ? (
            <BrandLogo logo={brand.logo} name={brand.name} />
          ) : (
            <BrandAvatar name={brand.name} icon={brand.icon} className="size-14 text-base" />
          )}

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl leading-tight font-semibold tracking-[-0.015em] text-foreground sm:text-[28px]">
                {brand.name}
              </h1>
              {isLegacy ? <StatusPill tone="legacy">{t("lifecycle.bankrupt_legacy")}</StatusPill> : null}
            </div>

            <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
              <Link
                href={getCountryPath(brand.countryCode, locale)}
                className="font-medium text-foreground underline-offset-2 hover:underline"
              >
                {countryName}
              </Link>
              {brand.parentGroup ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{brand.parentGroup}</span>
                </>
              ) : null}
              {!isLegacy && brand.websiteUrl ? (
                <>
                  <span aria-hidden="true">·</span>
                  <a
                    href={brand.websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 underline underline-offset-2 hover:text-foreground"
                  >
                    <span>{formatHost(brand.websiteUrl)}</span>
                    <ExternalLinkIcon className="size-3" aria-hidden="true" />
                  </a>
                </>
              ) : null}
            </p>
          </div>
        </div>

        {(() => {
          const brandNoteKey = `brandNotes.${brand.slug}`;
          const localizedNote = translator.has(brandNoteKey) ? t(brandNoteKey) : brand.notes;
          return localizedNote ? (
            <p className="max-w-3xl text-sm leading-6 text-muted-foreground">{localizedNote}</p>
          ) : null;
        })()}

        {/* Archived / Bankrupt Manufacturer Notice — Zero affiliate buttons */}
        {isLegacy ? (
          <section className="flex flex-col gap-3 rounded-xl border border-dashed border-status-legacy-stroke bg-status-legacy-bg p-4">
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

            {replacementBrand || replacementItems.length > 0 ? (
              <div className="flex flex-col gap-2 border-t border-border pt-3">
                <span className="text-xs font-semibold text-foreground">{t("detail.recommendedReplacements")}</span>
                <div className="flex flex-wrap gap-2">
                  {replacementBrand ? (
                    <Link
                      href={getBrandPath(replacementBrand.slug, locale)}
                      className="inline-flex items-center gap-1 rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground"
                    >
                      <span>{replacementBrand.name}</span>
                      <span aria-hidden="true">→</span>
                    </Link>
                  ) : null}
                  {replacementItems.map((rep) => (
                    <Link
                      key={rep.slug}
                      href={getGearPath(rep, locale)}
                      className="inline-flex items-center gap-1 rounded-full border border-input bg-card px-3 py-1 text-xs font-medium text-foreground hover:border-foreground"
                    >
                      <span>{rep.name}</span>
                      <span aria-hidden="true">→</span>
                    </Link>
                  ))}
                </div>
              </div>
            ) : null}
          </section>
        ) : null}
      </header>

      {/* Equipment List Grouped by Category (5-column minimalist photo cards) */}
      <div className="flex flex-col gap-10">
        {Array.from(groupedByCategory.entries()).map(([category, catItems]) => (
          <section key={category} className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xl leading-7 font-semibold tracking-tight text-foreground">
                {categoryLabels[category]}{" "}
                <span className="text-base font-normal text-muted-foreground tabular-nums">({catItems.length})</span>
              </h2>
              {catItems.length >= 2 ? (
                <Link
                  href={getComparePath(
                    catItems.slice(0, 4).map((i) => i.slug),
                    locale,
                  )}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground underline underline-offset-2 hover:opacity-80"
                >
                  <ScaleIcon className="size-3.5" aria-hidden="true" />
                  <span>{t("common.compareNow")}</span>
                </Link>
              ) : null}
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:gap-5 lg:grid-cols-4 xl:grid-cols-5">
              {catItems.map((item) => (
                <ProductCard
                  key={item.slug}
                  item={item}
                  brandName={brand.name}
                  href={getGearPath(item, locale)}
                  labels={cardLabels}
                />
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
