import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LOCALE_META, isLegacyOrClosed } from "@astrogear/catalog";
import {
  ArrowLeftRightIcon,
  ChevronRightIcon,
  CompassIcon,
  ScaleIcon,
  SlidersHorizontalIcon,
  WrenchIcon,
} from "lucide-react";
import { ProductTile } from "@/components/catalog";
import { JsonLd } from "@/components/shell";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, StatusPill } from "@/components/ui";
import {
  buildCompareLabels,
  buildCompareSpecRows,
  buildFovLinkForItems,
  buildRigLinkForItems,
} from "@/features/dynamic-compare/compare-specs";
import {
  getAllBrands,
  getAllInterfacePorts,
  getBrandById,
  getComparePath,
  getEditorial,
  getGearPath,
  getItemBySlug,
  getItemsByCategory,
  getRetailersConfig,
  getTranslator,
  getVsPath,
  localizePath,
} from "@/lib/data";
import { formatItemReferencePrice } from "@/lib/format";
import { buildBreadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";
import type { Locale } from "@/lib/types";
import { EditorialBuyCard, type EditorialBuyCardLabels } from "./EditorialBuyCard";

const VS_TITLE_SUFFIXES: Readonly<Record<Locale, string>> = {
  en: "Specs & Optical Comparison",
  de: "Technischer Optik-Vergleich",
  fr: "Comparatif Optique & Fiches",
  es: "Comparativa Técnica y Óptica",
  ja: "スペック・光学比較",
  zh: "参数与光学对比",
};

export function buildVsDetailMetadata(locale: Locale, pairSlug: string): Metadata {
  const { t } = getTranslator(locale);
  const editorial = getEditorial(locale);
  const entry = editorial.curatedVs.find((item) => item.slug === pairSlug);
  if (!entry) {
    return buildPageMetadata({
      locale,
      pathname: `/vs/${pairSlug}`,
      title: t("compare.pageTitle"),
      description: t("compare.pageSubtitle"),
      noIndex: true,
    });
  }

  return buildPageMetadata({
    locale,
    pathname: `/vs/${entry.slug}`,
    title: `${entry.title} — ${VS_TITLE_SUFFIXES[locale]}`,
    description: entry.verdict,
  });
}

export interface VsDetailViewProps {
  readonly locale: Locale;
  readonly pairSlug: string;
}

export function VsDetailView({ locale, pairSlug }: VsDetailViewProps) {
  const { t } = getTranslator(locale);
  const editorial = getEditorial(locale);
  const entry = editorial.curatedVs.find((item) => item.slug === pairSlug);
  if (!entry) {
    notFound();
  }

  const leftItem = getItemBySlug(entry.leftSlug);
  const rightItem = getItemBySlug(entry.rightSlug);
  if (!leftItem || !rightItem) {
    notFound();
  }

  const leftBrand = getBrandById(leftItem.brandId);
  const rightBrand = getBrandById(rightItem.brandId);
  const retailersConfig = getRetailersConfig();
  const leftReplacements = leftItem.replacementSlugs
    .map((slug) => getItemBySlug(slug))
    .filter((entry): entry is NonNullable<typeof entry> => entry !== undefined);
  const rightReplacements = rightItem.replacementSlugs
    .map((slug) => getItemBySlug(slug))
    .filter((entry): entry is NonNullable<typeof entry> => entry !== undefined);
  const brandsById = new Map(getAllBrands().map((b) => [b.id, b]));
  const portsById = new Map(getAllInterfacePorts().map((p) => [p.id, p]));
  const localeMeta = LOCALE_META[locale];

  const items = [leftItem, rightItem] as const;
  const specRows = buildCompareSpecRows({
    items,
    brandsById,
    portsById,
    unitSystem: localeMeta.defaultUnitSystem,
    region: localeMeta.defaultRegion,
    locale,
    labels: buildCompareLabels(t),
  });

  const fovHref = buildFovLinkForItems(items, locale);
  const rigHref = buildRigLinkForItems(items, locale);
  const dynamicCompareHref = getComparePath([leftItem.slug, rightItem.slug], locale);

  const accessoryBoostCandidates = getItemsByCategory("optical_accessory", {
    includeDiscontinued: false,
    includeLegacy: false,
  })
    .filter((acc) => acc.brandId === "svbony")
    .slice(0, 3);

  const buyLabels: EditorialBuyCardLabels = {
    buyHeading: t("detail.buyHeading"),
    regionLabel: t("detail.regionLabel"),
    regionNames: {
      EU: t("detail.region.EU"),
      NA: t("detail.region.NA"),
      UK: t("detail.region.UK"),
      JP: t("detail.region.JP"),
    },
    primaryChannel: t("detail.primaryChannel"),
    secondaryChannel: t("detail.secondaryChannel"),
    directChannel: t("detail.directChannel"),
    checkPriceTemplate: t("detail.affiliateButton"),
    hpsZeroCommissionNotice: t("detail.hpsZeroCommissionNotice"),
    ukBrexitNotice: t("detail.ukBrexitNotice"),
    ftcInlineDisclosure: t("detail.ftcInlineDisclosure"),
    legacyBannerTitle: t("detail.legacyBannerTitle"),
    legacyNoticeTemplate: t("warning.legacyNotice"),
    discontinuedBanner: t("detail.discontinuedBanner"),
    recommendedReplacements: t("detail.recommendedReplacements"),
    bomAccessoriesHeading: t("detail.bomAccessoriesHeading"),
    bomAccessoriesSubtitle: t("detail.bomAccessoriesSubtitle"),
    referencePriceLabel: t("common.price"),
    viewSpecs: t("common.viewDetails"),
  };

  const relatedPairs = editorial.curatedVs
    .filter((candidate) => candidate.slug !== entry.slug && candidate.category === entry.category)
    .slice(0, 6);

  const breadcrumbs = [
    { name: t("nav.home"), pathname: "/" },
    { name: t("nav.compare"), pathname: "/compare" },
    { name: entry.title, pathname: `/vs/${entry.slug}` },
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
        <Link href={localizePath(locale, "/compare")} className="hover:text-brand">
          {t("nav.compare")}
        </Link>
        <ChevronRightIcon className="size-3.5" aria-hidden="true" />
        <span className="font-medium text-foreground">{entry.title}</span>
      </nav>

      {/* Header + Action CTAs */}
      <header className="mb-6 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl leading-tight font-semibold tracking-[-0.015em] text-foreground sm:text-[28px]">
            {entry.title}
          </h1>
          <div className="flex flex-wrap items-center gap-2">
            {fovHref !== null && (
              <Button asChild variant="brand" size="sm">
                <Link href={fovHref}>
                  <CompassIcon className="size-4" aria-hidden="true" />
                  <span>{t("common.openInFov")}</span>
                </Link>
              </Button>
            )}
            {rigHref !== null && (
              <Button asChild variant="outline" size="sm">
                <Link href={rigHref}>
                  <WrenchIcon className="size-4" aria-hidden="true" />
                  <span>{t("common.openInRig")}</span>
                </Link>
              </Button>
            )}
            <Button asChild variant="secondary" size="sm">
              <Link href={dynamicCompareHref}>
                <ScaleIcon className="size-4" aria-hidden="true" />
                <span>{t("common.compareNow")} (2–4)</span>
              </Link>
            </Button>
          </div>
        </div>

        {/* Objective Verdict Card */}
        <Card variant="workbench">
          <CardHeader className="py-3.5">
            <CardTitle className="flex items-center gap-2 text-base">
              <ArrowLeftRightIcon className="size-4 text-muted-foreground" aria-hidden="true" />
              <span>{t("compare.verdictHeading")}</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <p className="text-base leading-6 text-foreground">{entry.verdict}</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {items.map((item, idx) => {
                const brand = idx === 0 ? leftBrand : rightBrand;
                const price = formatItemReferencePrice(item, localeMeta.defaultRegion, locale);
                const legacy = isLegacyOrClosed(item.lifecycleStatus);
                return (
                  <div
                    key={item.slug}
                    className="flex items-center gap-3 rounded-xl border border-border bg-background/60 p-3"
                  >
                    <Link href={getGearPath(item, locale)} className="shrink-0">
                      <ProductTile
                        image={item.image}
                        fallbackCategory={item.category}
                        alt={item.name}
                        fit="contain"
                        className="size-16 rounded-lg border border-border/60"
                      />
                    </Link>
                    <div className="min-w-0 flex-1">
                      <span className="text-xs text-muted-foreground">{brand?.name ?? item.brandId}</span>
                      <Link
                        href={getGearPath(item, locale)}
                        className="line-clamp-1 block text-sm font-semibold text-foreground hover:underline"
                      >
                        {item.name}
                      </Link>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {legacy ? (
                        <StatusPill tone="legacy" size="sm">
                          {t("lifecycle.bankrupt_legacy")}
                        </StatusPill>
                      ) : price !== null ? (
                        <Badge variant="outline" className="font-mono tabular-nums">
                          {price}
                        </Badge>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </header>

      {/* Side-by-Side Spec Comparison Table (Static HTML + Mobile Sticky First Column) */}
      <section aria-labelledby="vs-specs-heading" className="mb-8">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 id="vs-specs-heading" className="flex items-center gap-2 text-lg font-bold text-foreground">
            <SlidersHorizontalIcon className="size-4 text-brand" aria-hidden="true" />
            <span>{t("detail.specsHeading")}</span>
          </h2>
          <Link href={dynamicCompareHref} className="text-xs font-medium text-brand hover:underline">
            {t("catalog.onlyDifferences")} / {t("units.metricShort")} ↔ {t("units.imperialShort")} →
          </Link>
        </div>

        <Card className="overflow-hidden">
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[520px] border-collapse text-sm">
              <thead className="border-b border-border bg-secondary/60">
                <tr>
                  <th
                    scope="col"
                    className="sticky left-0 z-20 w-36 min-w-36 border-r border-border bg-secondary px-3 py-3 text-left text-xs font-semibold tracking-wide text-muted-foreground uppercase sm:w-52 sm:min-w-52"
                  >
                    {t("detail.specsHeading")}
                  </th>
                  {items.map((item) => (
                    <th
                      key={item.slug}
                      scope="col"
                      className="min-w-44 border-r border-border/60 px-4 py-3 text-left last:border-r-0"
                    >
                      <Link href={getGearPath(item, locale)} className="font-semibold text-foreground hover:text-brand">
                        {item.name}
                      </Link>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {specRows.map((row) => (
                  <tr
                    key={row.id}
                    className={
                      row.hasDifference
                        ? "border-b border-border bg-status-adapter-bg/25 transition-colors hover:bg-secondary/50"
                        : "border-b border-border transition-colors hover:bg-secondary/40"
                    }
                  >
                    <th
                      scope="row"
                      className={
                        row.hasDifference
                          ? "sticky left-0 z-10 border-r border-border bg-card px-3 py-2.5 text-left text-xs font-semibold text-foreground"
                          : "sticky left-0 z-10 border-r border-border bg-card px-3 py-2.5 text-left text-xs font-medium text-muted-foreground"
                      }
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="line-clamp-2">{row.label}</span>
                        {row.hasDifference && (
                          <Badge variant="adapter" className="hidden px-1.5 py-0 text-[10px] sm:inline-flex">
                            Δ
                          </Badge>
                        )}
                      </div>
                    </th>
                    {row.values.map((val, idx) => (
                      <td
                        key={`${row.id}-${String(idx)}`}
                        className={
                          row.isNumeric
                            ? "border-r border-border/50 px-4 py-2.5 font-mono text-xs text-foreground tabular-nums last:border-r-0 sm:text-sm"
                            : "border-r border-border/50 px-4 py-2.5 text-xs text-foreground last:border-r-0 sm:text-sm"
                        }
                      >
                        {val}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </section>

      {/* Dual Regional Compliant Buy Cards */}
      <section aria-labelledby="vs-buy-heading" className="mb-12">
        <h2 id="vs-buy-heading" className="mb-4 text-lg font-bold text-foreground">
          {t("detail.buyHeading")}
        </h2>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <EditorialBuyCard
            item={leftItem}
            brand={leftBrand}
            retailersConfig={retailersConfig}
            replacementItems={leftReplacements}
            locale={locale}
            labels={buyLabels}
            recommendedAccessories={
              leftItem.category === "ota" || leftItem.category === "camera" ? accessoryBoostCandidates : undefined
            }
          />
          <EditorialBuyCard
            item={rightItem}
            brand={rightBrand}
            retailersConfig={retailersConfig}
            replacementItems={rightReplacements}
            locale={locale}
            labels={buyLabels}
            recommendedAccessories={
              rightItem.category === "ota" || rightItem.category === "camera" ? accessoryBoostCandidates : undefined
            }
          />
        </div>
      </section>

      {/* Related Curated Matchups */}
      {relatedPairs.length > 0 && (
        <section aria-labelledby="related-vs-heading" className="flex flex-col gap-4">
          <h2 id="related-vs-heading" className="text-lg font-bold text-foreground">
            {t("compare.curatedPairsHeading")}
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {relatedPairs.map((rel) => (
              <Link key={rel.slug} href={getVsPath(rel.slug, locale)} className="group block">
                <Card className="h-full transition-colors group-hover:border-brand">
                  <CardHeader className="pb-2.5">
                    <CardTitle className="line-clamp-2 text-base group-hover:text-brand">{rel.title}</CardTitle>
                  </CardHeader>
                  <CardContent className="pt-2.5">
                    <p className="line-clamp-2 text-xs leading-5 text-muted-foreground">{rel.verdict}</p>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
