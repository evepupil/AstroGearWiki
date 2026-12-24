import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeftRightIcon, ChevronRightIcon } from "lucide-react";
import { JsonLd } from "@/components/shell";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui";
import { buildCompareLabels } from "@/features/dynamic-compare/compare-specs";
import { DynamicCompareClient, type DynamicCompareUiLabels } from "@/features/dynamic-compare/DynamicCompareClient";
import { getEditorial, getTranslator, getVsPath, localizePath } from "@/lib/data";
import { buildBreadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";
import type { EquipmentCategory, Locale } from "@/lib/types";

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
    compareLabels: buildCompareLabels(t),
  };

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
        <h1 className="text-[var(--text-2xl)] leading-[var(--leading-2xl)] font-bold tracking-tight text-foreground">
          {t("compare.pageTitle")}
        </h1>
        <p className="max-w-3xl text-[var(--text-md)] leading-[var(--leading-md)] text-muted-foreground">
          {t("compare.pageSubtitle")}
        </p>
      </header>

      {/* Interactive 2-4 Item Comparison Matrix */}
      <DynamicCompareClient locale={locale} uiLabels={uiLabels} />

      {/* Curated A vs B Quick-Entry Grid */}
      <section className="mt-12 flex flex-col gap-5" aria-labelledby="curated-vs-heading">
        <div className="flex flex-col gap-1">
          <h2
            id="curated-vs-heading"
            className="text-[var(--text-xl)] leading-[var(--leading-xl)] font-bold text-foreground"
          >
            {t("compare.curatedPairsHeading")}
          </h2>
          <p className="text-sm text-muted-foreground">{t("compare.curatedPairsSubtitle")}</p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {editorial.curatedVs.map((pair) => (
            <Link key={pair.slug} href={getVsPath(pair.slug, locale)} className="group block">
              <Card className="h-full transition-colors group-hover:border-brand">
                <CardHeader className="gap-2 pb-3">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="outline">{categoryBadgeLabel(pair.category)}</Badge>
                    <ArrowLeftRightIcon
                      className="size-4 text-muted-foreground transition-colors group-hover:text-brand"
                      aria-hidden="true"
                    />
                  </div>
                  <CardTitle className="line-clamp-2 text-base group-hover:text-brand">{pair.title}</CardTitle>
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
