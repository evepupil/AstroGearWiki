import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LOCALE_META, roundTo } from "@astrogear/catalog";
import {
  DEFAULT_FOV_CUSTOM_STATE,
  DEFAULT_RIG_BUILDER_STATE,
  encodeFovShareParams,
  encodeRigShareParams,
  solveBackfocusRig,
  type BackfocusRigSolution,
} from "@astrogear/astro-core";
import { ChevronRightIcon, CompassIcon, LayersIcon, RulerIcon, SlidersHorizontalIcon, WrenchIcon } from "lucide-react";
import { JsonLd } from "@/components/shell";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  StatusPill,
  type OpticalStatusTone,
} from "@/components/ui";
import {
  getAllInterfacePorts,
  getAllRuleOverrides,
  getBackfocusPath,
  getEditorial,
  getGearPath,
  getItemBySlug,
  getItemsByCategory,
  getTranslator,
  localizePath,
} from "@/lib/data";
import { formatItemReferencePrice, formatMillimetersExact } from "@/lib/format";
import { buildBreadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";
import type { CatalogItem, FilterItem, Locale, OpticalAccessoryItem } from "@/lib/types";
import { BackfocusKitBuyCard, type EditorialBuyCardLabels } from "./EditorialBuyCard";
import { StaticOpticalChainDiagram } from "./StaticOpticalChainDiagram";

export function buildBackfocusDetailMetadata(locale: Locale, comboSlug: string): Metadata {
  const { t } = getTranslator(locale);
  const editorial = getEditorial(locale);
  const entry = editorial.curatedBackfocus.find((item) => item.slug === comboSlug);
  if (!entry) {
    return buildPageMetadata({
      locale,
      pathname: `/backfocus/${comboSlug}`,
      title: t("backfocusPage.pageTitle"),
      description: t("backfocusPage.pageSubtitle"),
      noIndex: true,
    });
  }

  return buildPageMetadata({
    locale,
    pathname: `/backfocus/${entry.slug}`,
    title: entry.title,
    description: entry.summary,
  });
}

export interface BackfocusDetailViewProps {
  readonly locale: Locale;
  readonly comboSlug: string;
}

function getSolverStatusTone(status: BackfocusRigSolution["status"]): OpticalStatusTone {
  switch (status) {
    case "solved_exact":
      return "safe";
    case "solved_within_tolerance":
      return "caution";
    case "petzval_exempt":
      return "adapter";
    case "thread_blocked":
    case "insufficient_backfocus":
    case "no_solution_within_tolerance":
      return "danger";
  }
}

function getSolverStatusText(solution: BackfocusRigSolution, t: ReturnType<typeof getTranslator>["t"]): string {
  switch (solution.status) {
    case "solved_exact":
      return t("rig.spacerExactMatch");
    case "solved_within_tolerance":
      return t("rig.spacerWithinTolerance", { mm: roundTo(solution.residualMm ?? 0, 2).toFixed(2) });
    case "petzval_exempt":
      return t("rig.backfocusMode.none_petzval");
    case "thread_blocked":
      return t("rig.threadStatus.pitchMismatch");
    case "insufficient_backfocus":
    case "no_solution_within_tolerance":
      return t("rig.spacerNoSolution");
  }
}

export function BackfocusDetailView({ locale, comboSlug }: BackfocusDetailViewProps) {
  const { t } = getTranslator(locale);
  const editorial = getEditorial(locale);
  const entry = editorial.curatedBackfocus.find((item) => item.slug === comboSlug);
  if (!entry) {
    notFound();
  }

  const otaItem = getItemBySlug(entry.otaSlug);
  const cameraItem = getItemBySlug(entry.cameraSlug);
  if (!otaItem || otaItem.category !== "ota" || !cameraItem || cameraItem.category !== "camera") {
    notFound();
  }

  const reducerCandidate = entry.reducerSlug ? getItemBySlug(entry.reducerSlug) : undefined;
  const reducerItem: OpticalAccessoryItem | null =
    reducerCandidate && reducerCandidate.category === "optical_accessory" ? reducerCandidate : null;

  const filterCandidate = entry.filterSlug ? getItemBySlug(entry.filterSlug) : undefined;
  const filterItem: FilterItem | null =
    filterCandidate && filterCandidate.category === "filter" ? filterCandidate : null;

  const spacerLibrary = getItemsByCategory("optical_accessory", {
    includeDiscontinued: false,
    includeLegacy: false,
  }).filter((item): item is OpticalAccessoryItem => item.category === "optical_accessory");

  const solution = solveBackfocusRig({
    ota: otaItem,
    camera: cameraItem,
    reducerOrFlattener: reducerItem,
    filter: filterItem,
    removeTiltPlate: entry.removeTiltPlate,
    spacerLibrary,
    ports: getAllInterfacePorts(),
    ruleOverrides: getAllRuleOverrides(),
  });

  const rigShareQuery = encodeRigShareParams({
    ...DEFAULT_RIG_BUILDER_STATE,
    otaSlug: otaItem.slug,
    cameraSlug: cameraItem.slug,
    ...(reducerItem ? { reducerSlug: reducerItem.slug } : {}),
    filterSlugs: filterItem ? [filterItem.slug] : [],
    removeTiltPlate: entry.removeTiltPlate,
  });
  const rigBuilderHref = `${localizePath(locale, "/rig-builder")}?${rigShareQuery}`;

  const fovShareQuery = encodeFovShareParams({
    ...DEFAULT_FOV_CUSTOM_STATE,
    otaSlug: otaItem.slug,
    cameraSlug: cameraItem.slug,
    ...(reducerItem ? { reducerSlug: reducerItem.slug } : {}),
  });
  const fovSimulatorHref = `${localizePath(locale, "/fov-simulator")}?${fovShareQuery}`;

  const mainKitItems: CatalogItem[] = [otaItem, cameraItem];
  if (reducerItem) {
    mainKitItems.push(reducerItem);
  }

  // Deduplicate solved spacers + filter + SVBONY accessory boost candidates
  const accessoryKitMap = new Map<string, CatalogItem>();
  for (const spacer of solution.solvedSpacers) {
    accessoryKitMap.set(spacer.slug, spacer);
  }
  if (filterItem) {
    accessoryKitMap.set(filterItem.slug, filterItem);
  }
  const svbonyExtras = spacerLibrary.filter((acc) => acc.brandId === "svbony").slice(0, 2);
  for (const extra of svbonyExtras) {
    if (!accessoryKitMap.has(extra.slug)) {
      accessoryKitMap.set(extra.slug, extra);
    }
  }
  const accessoryKitItems = Array.from(accessoryKitMap.values());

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

  const localeMeta = LOCALE_META[locale];
  const breadcrumbs = [
    { name: t("nav.home"), pathname: "/" },
    { name: t("nav.backfocus"), pathname: "/backfocus" },
    { name: entry.title, pathname: `/backfocus/${entry.slug}` },
  ];

  const relatedCombos = editorial.curatedBackfocus
    .filter((c) => c.slug !== entry.slug && (c.otaSlug === entry.otaSlug || c.cameraSlug === entry.cameraSlug))
    .slice(0, 6);

  const modeLabel = t(`rig.backfocusMode.${solution.target.backfocusMode}`);

  return (
    <div className="container-wiki py-8">
      <JsonLd data={buildBreadcrumbJsonLd(breadcrumbs, locale)} />

      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
        <Link href={localizePath(locale, "/")} className="hover:text-brand">
          {t("nav.home")}
        </Link>
        <ChevronRightIcon className="size-3.5" aria-hidden="true" />
        <Link href={localizePath(locale, "/backfocus")} className="hover:text-brand">
          {t("nav.backfocus")}
        </Link>
        <ChevronRightIcon className="size-3.5" aria-hidden="true" />
        <span className="font-medium text-foreground">{entry.title}</span>
      </nav>

      {/* Hero Header */}
      <header className="mb-6 flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <StatusPill tone={getSolverStatusTone(solution.status)}>{getSolverStatusText(solution, t)}</StatusPill>
          <StatusPill tone={solution.target.isStrict ? "adapter" : "safe"} iconVariant="info">
            {modeLabel}
          </StatusPill>
          {solution.target.tiltPlateRemoved && (
            <Badge variant="caution">
              {t("rig.tiltPlateRemoved", { mm: solution.target.cameraFlangeMm.toFixed(1) })}
            </Badge>
          )}
        </div>

        <h1 className="text-[var(--text-2xl)] leading-[var(--leading-2xl)] font-bold tracking-tight text-foreground">
          {entry.title}
        </h1>
        <p className="max-w-3xl text-[var(--text-md)] leading-[var(--leading-md)] text-muted-foreground">
          {entry.summary}
        </p>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Button asChild variant="brand" size="sm">
            <Link href={rigBuilderHref}>
              <WrenchIcon className="size-4" aria-hidden="true" />
              <span>{t("common.openInRig")}</span>
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href={fovSimulatorHref}>
              <CompassIcon className="size-4" aria-hidden="true" />
              <span>{t("common.openInFov")}</span>
            </Link>
          </Button>
        </div>
      </header>

      {/* Main 2-Column Layout: Left Optical Engineering + Right Sticky Kit Buy Card */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex min-w-0 flex-col gap-6">
          {/* 4-Metric Backfocus Readout Strip */}
          <section
            aria-label={t("rig.backfocusHeading")}
            className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
          >
            <Card>
              <CardContent className="flex flex-col gap-1 p-4">
                <span className="text-xs font-medium text-muted-foreground">{t("rig.backfocusBaseLabel")}</span>
                <span className="font-mono text-xl font-bold text-foreground tabular-nums">
                  {solution.target.baseTargetMm !== null
                    ? formatMillimetersExact(solution.target.baseTargetMm, 2)
                    : "Petzval"}
                </span>
                <span className="text-xs text-muted-foreground">{reducerItem ? reducerItem.name : otaItem.name}</span>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="flex flex-col gap-1 p-4">
                <span className="text-xs font-medium text-muted-foreground">{t("rig.filterOffsetLabel")}</span>
                <span className="font-mono text-xl font-bold text-foreground tabular-nums">
                  +{roundTo(solution.target.filterOffsetMm, 2).toFixed(2)} mm
                </span>
                <span className="font-mono text-xs text-muted-foreground tabular-nums">
                  {filterItem
                    ? `${filterItem.specs.thicknessMm} mm × (${filterItem.specs.refractiveIndex}−1)/${filterItem.specs.refractiveIndex}`
                    : t("rig.noFilter")}
                </span>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="flex flex-col gap-1 p-4">
                <span className="text-xs font-medium text-muted-foreground">{t("rig.effectiveTargetLabel")}</span>
                <span className="font-mono text-xl font-bold text-brand tabular-nums">
                  {solution.target.effectiveTargetMm !== null
                    ? formatMillimetersExact(solution.target.effectiveTargetMm, 2)
                    : "∞ (Free)"}
                </span>
                <span className="font-mono text-xs text-muted-foreground tabular-nums">
                  {t("rig.sensorFlangeLabel")}: {solution.target.cameraFlangeMm.toFixed(1)} mm
                </span>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="flex flex-col gap-1 p-4">
                <span className="text-xs font-medium text-muted-foreground">{t("rig.remainingSpaceLabel")}</span>
                <span className="font-mono text-xl font-bold text-foreground tabular-nums">
                  {solution.requiredSpacerLengthMm !== null
                    ? formatMillimetersExact(solution.requiredSpacerLengthMm, 2)
                    : "0.00 mm"}
                </span>
                <span className="font-mono text-xs text-muted-foreground tabular-nums">
                  {solution.residualMm !== null
                    ? `${t("rig.residualErrorLabel")}: ${solution.residualMm >= 0 ? "+" : ""}${solution.residualMm.toFixed(2)} mm`
                    : t("summary.spacerCount", { count: solution.solvedSpacers.length })}
                </span>
              </CardContent>
            </Card>
          </section>

          {/* Conditional / Petzval / Shim Engineering Callout */}
          {(solution.target.resolutionReason === "petzval_exempt" ||
            solution.target.resolutionReason === "conditional_reducer_exempt" ||
            solution.target.resolutionReason === "conditional_reducer_active" ||
            solution.shimRecommendation.action === "add_shim") && (
            <Card variant="subtle">
              <CardContent className="flex flex-col gap-1.5 p-4 text-sm text-foreground">
                {solution.target.resolutionReason === "petzval_exempt" && <p>{t("rig.petzvalExemptNote")}</p>}
                {solution.target.resolutionReason === "conditional_reducer_exempt" && (
                  <p>{t("rig.conditionalReducerNativeNote")}</p>
                )}
                {solution.target.resolutionReason === "conditional_reducer_active" &&
                  solution.target.baseTargetMm !== null && (
                    <p>{t("rig.conditionalReducerActiveNote", { mm: solution.target.baseTargetMm.toFixed(1) })}</p>
                  )}
                {solution.shimRecommendation.action === "add_shim" && (
                  <p className="font-medium text-status-caution-fg">
                    {t("rig.spacerMicroShimNote")}
                    {solution.shimRecommendation.suggestedShimMm !== null
                      ? ` (+${solution.shimRecommendation.suggestedShimMm.toFixed(1)} mm)`
                      : ""}
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          {/* Static Horizontal SVG Optical Train Diagram */}
          <section aria-labelledby="optical-diagram-heading" className="flex flex-col gap-3">
            <h2 id="optical-diagram-heading" className="flex items-center gap-2 text-lg font-bold text-foreground">
              <LayersIcon className="size-4 text-brand" aria-hidden="true" />
              <span>{t("rig.opticalTrainHeading")}</span>
            </h2>

            <StaticOpticalChainDiagram
              solution={solution}
              ariaLabel={`${entry.title} — ${t("rig.opticalTrainAria")}`}
              targetLabel={t("backfocusPage.targetDistance")}
              achievedLabel={t("rig.effectiveTargetLabel")}
              sensorPlaneLabel="SENSOR"
              petzvalExemptLabel={t("rig.backfocusMode.none_petzval")}
              filterShiftLabel={t("backfocusPage.filterCompensation")}
            />
          </section>

          {/* Minimum-Part Spacer Stack Table */}
          <section aria-labelledby="spacer-stack-heading" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="spacer-stack-heading" className="flex items-center gap-2 text-lg font-bold text-foreground">
                <RulerIcon className="size-4 text-brand" aria-hidden="true" />
                <span>{t("rig.spacerSolutionHeading")}</span>
              </h2>
              <Badge variant="outline" className="font-mono tabular-nums">
                {t("summary.spacerCount", { count: solution.solvedSpacers.length })}
              </Badge>
            </div>

            <Card className="overflow-hidden">
              <div className="w-full overflow-x-auto">
                <table className="w-full min-w-[520px] border-collapse text-sm">
                  <thead className="border-b border-border bg-secondary/60">
                    <tr>
                      <th className="sticky left-0 z-10 border-r border-border bg-secondary px-3 py-2.5 text-left text-xs font-semibold text-muted-foreground uppercase">
                        {t("rig.bomPart")}
                      </th>
                      <th className="px-3 py-2.5 text-right text-xs font-semibold text-muted-foreground uppercase">
                        {t("rig.bomOpticalLength")}
                      </th>
                      <th className="px-3 py-2.5 text-left text-xs font-semibold text-muted-foreground uppercase">
                        {t("spec.frontPort")} → {t("spec.rearPort")}
                      </th>
                      <th className="px-3 py-2.5 text-right text-xs font-semibold text-muted-foreground uppercase">
                        {t("common.price")}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {solution.nodes.map((node, index) => {
                      const matchedItem = getItemBySlug(node.slug);
                      const price = matchedItem
                        ? formatItemReferencePrice(matchedItem, localeMeta.defaultRegion, locale)
                        : null;
                      return (
                        <tr
                          key={`${node.role}-${node.slug}-${String(index)}`}
                          className="border-b border-border last:border-b-0"
                        >
                          <td className="sticky left-0 z-10 border-r border-border bg-card px-3 py-2.5">
                            <div className="flex items-center gap-2">
                              <Badge
                                variant={node.role === "solved_spacer" ? "safe" : "secondary"}
                                className="text-[10px]"
                              >
                                #{index + 1}
                              </Badge>
                              {matchedItem ? (
                                <Link
                                  href={getGearPath(matchedItem, locale)}
                                  className="font-medium text-foreground hover:text-brand"
                                >
                                  {node.name}
                                </Link>
                              ) : (
                                <span className="font-medium text-foreground">{node.name}</span>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono text-xs text-foreground tabular-nums">
                            {node.role === "ota" ? "0.00 mm" : formatMillimetersExact(node.opticalLengthMm, 2)}
                          </td>
                          <td className="px-3 py-2.5 font-mono text-xs text-muted-foreground">
                            {node.frontPort ? node.frontPort.threadStandard : "—"} →{" "}
                            {node.rearPort ? node.rearPort.threadStandard : "Sensor"}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono text-xs text-foreground tabular-nums">
                            {price ?? "—"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          </section>

          {/* Per-Segment Thread Pitch & Gender Verification Table */}
          <section aria-labelledby="thread-check-heading" className="flex flex-col gap-3">
            <h2 id="thread-check-heading" className="flex items-center gap-2 text-lg font-bold text-foreground">
              <SlidersHorizontalIcon className="size-4 text-brand" aria-hidden="true" />
              <span>{t("rig.threadCheckHeading")}</span>
            </h2>

            <Card className="overflow-hidden">
              <div className="w-full overflow-x-auto">
                <table className="w-full min-w-[520px] border-collapse text-sm">
                  <thead className="border-b border-border bg-secondary/60">
                    <tr>
                      <th className="sticky left-0 z-10 border-r border-border bg-secondary px-3 py-2.5 text-left text-xs font-semibold text-muted-foreground uppercase">
                        #
                      </th>
                      <th className="px-3 py-2.5 text-left text-xs font-semibold text-muted-foreground uppercase">
                        {t("spec.rearPort")} → {t("spec.frontPort")}
                      </th>
                      <th className="px-3 py-2.5 text-left text-xs font-semibold text-muted-foreground uppercase">
                        {t("catalog.filterLifecycle")}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {solution.nodes.slice(1).map((node, idx) => {
                      const prevNode = solution.nodes[idx];
                      const conn = node.incomingConnection;
                      const tone: OpticalStatusTone = conn === null ? "adapter" : conn.compatible ? "safe" : "danger";
                      const statusLabel =
                        conn === null
                          ? t("rig.threadStatus.ok")
                          : conn.code === "COMPATIBLE"
                            ? t("rig.threadStatus.ok")
                            : conn.code === "THREAD_PITCH_MISMATCH"
                              ? t("rig.threadStatus.pitchMismatch")
                              : conn.code === "GENDER_CONFLICT"
                                ? t("rig.threadStatus.genderConflict")
                                : t("rig.threadStatus.adapterNeeded");

                      return (
                        <tr key={`conn-${node.slug}-${String(idx)}`} className="border-b border-border last:border-b-0">
                          <td className="sticky left-0 z-10 border-r border-border bg-card px-3 py-2.5 text-xs font-medium text-foreground">
                            {prevNode?.name ?? "—"} → {node.name}
                          </td>
                          <td className="px-3 py-2.5 font-mono text-xs text-muted-foreground">
                            {conn
                              ? `${conn.upstreamPort.threadStandard} (${conn.upstreamPort.gender}) → ${conn.downstreamPort.threadStandard} (${conn.downstreamPort.gender})`
                              : `${prevNode?.rearPort?.threadStandard ?? "Dedicated"} → ${node.frontPort?.threadStandard ?? "Dedicated"}`}
                          </td>
                          <td className="px-3 py-2.5">
                            <StatusPill tone={tone} size="sm">
                              {statusLabel}
                            </StatusPill>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          </section>
        </div>

        {/* Right Rail: Main Kit + Spacers/Filters Regional Compliant Buy Card */}
        <aside className="flex flex-col gap-4 lg:sticky lg:top-[calc(var(--header-height)+16px)] lg:self-start">
          <BackfocusKitBuyCard
            mainItems={mainKitItems}
            accessoryItems={accessoryKitItems}
            locale={locale}
            labels={buyLabels}
            kitHeading={t("backfocusPage.buyKitHeading")}
          />

          <Card variant="subtle">
            <CardHeader className="py-3">
              <CardTitle className="text-sm">{t("rig.bomHeading")}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2 pt-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">{t("rig.bomTotalWeight")}</span>
                <span className="font-mono font-semibold text-foreground tabular-nums">
                  {roundTo(solution.bom.imagingPayloadKg, 2).toFixed(2)} kg
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">{t("rig.bomTotalPrice")}</span>
                <span className="font-mono font-semibold text-foreground tabular-nums">
                  ${Math.round(solution.bom.totalPriceUsd).toLocaleString("en-US")}
                </span>
              </div>
              <Button asChild variant="brand" size="sm" className="mt-2 w-full">
                <Link href={rigBuilderHref}>
                  <WrenchIcon className="size-3.5" aria-hidden="true" />
                  <span>{t("common.openInRig")}</span>
                </Link>
              </Button>
            </CardContent>
          </Card>
        </aside>
      </div>

      {/* Related Backfocus Recipes */}
      {relatedCombos.length > 0 && (
        <section aria-labelledby="related-bf-heading" className="mt-12 flex flex-col gap-4">
          <h2 id="related-bf-heading" className="text-lg font-bold text-foreground">
            {t("home.curatedBackfocusHeading")}
          </h2>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {relatedCombos.map((rel) => (
              <Link key={rel.slug} href={getBackfocusPath(rel.slug, locale)} className="group block">
                <Card className="h-full transition-colors group-hover:border-brand">
                  <CardHeader className="pb-2">
                    <CardTitle className="line-clamp-2 text-sm font-semibold group-hover:text-brand">
                      {rel.title}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-2">
                    <p className="line-clamp-2 text-xs leading-5 text-muted-foreground">{rel.summary}</p>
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
