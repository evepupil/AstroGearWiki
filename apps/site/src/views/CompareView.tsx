import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeftRightIcon, ChevronRightIcon } from "lucide-react";
import { JsonLd } from "@/components/shell";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui";
import { buildCompareLabels } from "@/features/dynamic-compare/compare-specs";
import { DynamicCompareClient, type DynamicCompareUiLabels } from "@/features/dynamic-compare/DynamicCompareClient";
import {
  getAllBrands,
  getAllInterfacePorts,
  getAllItems,
  getEditorial,
  getTranslator,
  getVsPath,
  localizePath,
} from "@/lib/data";
import { buildBreadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";
import type { Brand, CatalogItem, EquipmentCategory, Locale } from "@/lib/types";

function stripCompareItem<T extends CatalogItem>(item: T): T {
  return {
    ...item,
    officialUrl: undefined,
    notes: undefined,
    skuHints: undefined,
    provenance: {
      sourceUrl: "",
      sourceType: item.provenance.sourceType,
      verifiedAt: item.provenance.verifiedAt,
      confidence: item.provenance.confidence,
    },
  };
}

function stripCompareBrand(brand: Brand): Brand {
  return {
    ...brand,
    notes: undefined,
  };
}

export function buildCompareMetadata(locale: Locale): Metadata {
  const { t } = getTranslator(locale);
  return buildPageMetadata({
    locale,
    pathname: "/compare",
    title: t("compare.pageTitle"),
    description: t("compare.pageSubtitle"),
  });
}

export interface CompareViewProps {
  readonly locale: Locale;
}

export function CompareView({ locale }: CompareViewProps) {
  const { t } = getTranslator(locale);
  const editorial = getEditorial(locale);

  const breadcrumbs = [
    { name: t("nav.home"), pathname: "/" },
    { name: t("nav.compare"), pathname: "/compare" },
  ];

  const uiLabels: DynamicCompareUiLabels = {
    selectItemsHint: t("compare.selectItemsHint"),
    addToCompare: t("catalog.addToCompare"),
    removeFromCompare: t("catalog.removeFromCompare"),
    maxCompareReached: t("catalog.maxCompareReached"),
    onlyDifferences: t("catalog.onlyDifferences"),
    showAllRows: t("catalog.showAllRows"),
    reset: t("common.reset"),
    viewDetails: t("common.viewDetails"),
    openInFov: t("common.openInFov"),
    openInRig: t("common.openInRig"),
    metricShort: t("units.metricShort"),
    imperialShort: t("units.imperialShort"),
    unitSystem: t("nav.unitSystem"),
    specColumnLabel: t("detail.specsHeading"),
    noDifferencesFound: t("common.noMatches"),
    legacyNoticeShort: t("brand.legacyBrandNotice"),
    ariaCategoriesLabel: t("nav.wikiGroup"),
    compareLabels: buildCompareLabels(t),
  };

  const compareItems = getAllItems().map(stripCompareItem);
  const compareBrands = getAllBrands().map(stripCompareBrand);
  const comparePorts = getAllInterfacePorts();

  const categoryBadgeLabel = (cat: string): string => {
    const map: Record<EquipmentCategory, string> = {
      smart_telescope: t("nav.smartTelescopes"),
      ota: t("nav.telescopes"),
      mount: t("nav.mounts"),
      camera: t("nav.cameras"),
      optical_accessory: t("nav.accessories"),
      filter: t("nav.accessories"),
    };
    return map[cat as EquipmentCategory] ?? cat;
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
        <span className="font-medium text-foreground">{t("nav.compare")}</span>
      </nav>

      {/* Page Header */}
      <header className="mb-6 flex flex-col gap-2">
        <h1 className="text-2xl leading-tight font-semibold tracking-[-0.015em] text-foreground sm:text-[28px]">
          {t("compare.pageTitle")}
        </h1>
        <p className="max-w-3xl text-sm leading-6 text-muted-foreground sm:text-base">{t("compare.pageSubtitle")}</p>
      </header>

      {/* Interactive 2-4 Item Comparison Matrix */}
      <DynamicCompareClient
        locale={locale}
        allItems={compareItems}
        brands={compareBrands}
        interfacePorts={comparePorts}
        uiLabels={uiLabels}
      />

      {/* Curated A vs B Quick-Entry Grid */}
      <section className="mt-12 flex flex-col gap-5" aria-labelledby="curated-vs-heading">
        <div className="flex flex-col gap-1">
          <h2
            id="curated-vs-heading"
            className="text-xl leading-7 font-semibold tracking-tight text-foreground md:text-[22px]"
          >
            {t("compare.curatedPairsHeading")}
          </h2>
          <p className="text-sm text-muted-foreground">{t("compare.curatedPairsSubtitle")}</p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {editorial.curatedVs.map((pair) => (
            <Link key={pair.slug} href={getVsPath(pair.slug, locale)} className="group block">
              <Card className="h-full rounded-xl transition-colors group-hover:border-foreground/50">
                <CardHeader className="gap-2 pb-3">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="outline">{categoryBadgeLabel(pair.category)}</Badge>
                    <ArrowLeftRightIcon
                      className="size-4 text-muted-foreground transition-colors group-hover:text-foreground"
                      aria-hidden="true"
                    />
                  </div>
                  <CardTitle className="line-clamp-2 text-base group-hover:underline">{pair.title}</CardTitle>
                </CardHeader>
                <CardContent className="pt-3">
                  <p className="line-clamp-3 text-sm leading-5 text-muted-foreground">{pair.verdict}</p>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
