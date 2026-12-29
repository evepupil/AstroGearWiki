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
  getBrandById,
  getEditorial,
  getGearPath,
  getItemBySlug,
  getItemsByCategory,
  getRetailersConfig,
  getTranslator,
  localizePath,
} from "@/lib/data";
import { formatItemReferencePrice, formatMillimetersExact } from "@/lib/format";
import type { SiteTranslator } from "@/lib/i18n";
import { buildBreadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";
import type { CatalogItem, FilterItem, Locale, OpticalAccessoryItem } from "@/lib/types";
import { BackfocusKitBuyCard, type EditorialBuyCardLabels, type KitBuyItemEntry } from "./EditorialBuyCard";
import { StaticOpticalChainDiagram } from "./StaticOpticalChainDiagram";

const BACKFOCUS_TITLE_SUFFIXES: Readonly<Record<Locale, string>> = {
  en: "Backfocus & Spacer Stack",
  de: "Arbeitsabstand & Adapter-Lösung",
  fr: "Backfocus & Bagues Allonges",
  es: "Backfocus y Espaciadores",
  ja: "バックフォーカス接続レシピ",
  zh: "后截距配环方案",
};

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
    title: `${entry.title} — ${BACKFOCUS_TITLE_SUFFIXES[locale]}`,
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

const PORT_GENDER_FALLBACKS: Readonly<Record<Locale, Readonly<Record<string, string>>>> = {
  en: {
    male: "Male",
    female: "Female",
    bayonet_body: "Camera Bayonet",
    bayonet_lens: "Lens Bayonet",
    clamp: "Compression Clamp",
    clamp_2in: '2" Clamp',
    clamp_125in: '1.25" Clamp',
    none: "None",
  },
  de: {
    male: "Außengewinde",
    female: "Innengewinde",
    bayonet_body: "Kamera-Bajonett",
    bayonet_lens: "Objektiv-Bajonett",
    clamp: "Klemmhülse",
    clamp_2in: '2"-Klemmung',
    clamp_125in: '1,25"-Klemmung',
    none: "Kein Anschluss",
  },
  fr: {
    male: "Mâle",
    female: "Femelle",
    bayonet_body: "Baïonnette boîtier",
    bayonet_lens: "Baïonnette objectif",
    clamp: "Serrage annulaire",
    clamp_2in: 'Serrage 2"',
    clamp_125in: 'Serrage 1,25"',
    none: "Aucun",
  },
  es: {
    male: "Macho",
    female: "Hembra",
    bayonet_body: "Bayoneta de cámara",
    bayonet_lens: "Bayoneta de lente",
    clamp: "Abrazadera",
    clamp_2in: 'Abrazadera 2"',
    clamp_125in: 'Abrazadera 1,25"',
    none: "Ninguno",
  },
  ja: {
    male: "オス",
    female: "メス",
    bayonet_body: "カメラ側バヨネット",
    bayonet_lens: "レンズ側バヨネット",
    clamp: "スリーブ固定",
    clamp_2in: "2インチ固定",
    clamp_125in: "31.7mm固定",
    none: "なし",
  },
  zh: {
    male: "公口",
    female: "母口",
    bayonet_body: "机身卡口",
    bayonet_lens: "镜头卡口",
    clamp: "夹紧套筒",
    clamp_2in: "2英寸夹紧口",
    clamp_125in: "1.25英寸夹紧口",
    none: "无螺纹口",
  },
};

const EXTRA_BF_COPY: Readonly<
  Record<
    Locale,
    {
      readonly statusHeader: string;
      readonly dedicatedReducerMatch: string;
      readonly needsFlattenerOrReducer: string;
      readonly needsFlattenerNote: string;
      readonly noAdapter: string;
      readonly diameterMismatch: string;
    }
  >
> = {
  en: {
    statusHeader: "Status",
    dedicatedReducerMatch: "Dedicated Reducer Match",
    needsFlattenerOrReducer: "Requires Flattener / Reducer",
    needsFlattenerNote:
      "Non-Petzval optical tube: add a dedicated field flattener or focal reducer to establish a strict imaging backfocus plane.",
    noAdapter: "Adapter Path Needed",
    diameterMismatch: "Diameter Adapter Needed",
  },
  de: {
    statusHeader: "Status",
    dedicatedReducerMatch: "Original-Reducer direkt",
    needsFlattenerOrReducer: "Flattener / Reducer nötig",
    needsFlattenerNote:
      "Kein Petzval-Design: Für ein ebenes Bildfeld wird ein passender Flattener oder Reducer benötigt.",
    noAdapter: "Übergangsadapter nötig",
    diameterMismatch: "Durchmesseradapter nötig",
  },
  fr: {
    statusHeader: "Statut",
    dedicatedReducerMatch: "Réducteur dédié direct",
    needsFlattenerOrReducer: "Aplanisseur / Réducteur requis",
    needsFlattenerNote:
      "Tube non-Petzval : ajoutez un aplanisseur de champ ou un réducteur dédié pour fixer le backfocus.",
    noAdapter: "Adaptateur requis",
    diameterMismatch: "Bague de diamètre requise",
  },
  es: {
    statusHeader: "Estado",
    dedicatedReducerMatch: "Reductor dedicado directo",
    needsFlattenerOrReducer: "Requiere aplanador / reductor",
    needsFlattenerNote:
      "Tubo no Petzval: añada un aplanador de campo o reductor dedicado para establecer el backfocus de imagen.",
    noAdapter: "Requiere adaptador",
    diameterMismatch: "Adaptador de diámetro",
  },
  ja: {
    statusHeader: "状態",
    dedicatedReducerMatch: "専用補正レンズ直結",
    needsFlattenerOrReducer: "フラットナー / レデューサー必要",
    needsFlattenerNote:
      "非Petzval鏡筒です。周辺星像を補正しバックフォーカスを確定するため専用フラットナーまたはレデューサーを併用してください。",
    noAdapter: "変換リングが必要",
    diameterMismatch: "口径変換リングが必要",
  },
  zh: {
    statusHeader: "状态",
    dedicatedReducerMatch: "原厂专用减焦直连",
    needsFlattenerOrReducer: "需配平场 / 减焦镜",
    needsFlattenerNote: "非 Petzval 光学镜筒：需加装配套平场镜或减焦镜后，才能确定严格的成像后截距基准面。",
    noAdapter: "缺少转接环路径",
    diameterMismatch: "口径需转接环",
  },
};

function formatLocalizedGender(gender: string, translator: SiteTranslator): string {
  const key = `portGender.${gender}`;
  if (translator.has(key)) {
    return translator.t(key);
  }
  return PORT_GENDER_FALLBACKS[translator.locale][gender] ?? gender.replace(/_/g, " ");
}

function getSolverStatusText(solution: BackfocusRigSolution, translator: SiteTranslator): string {
  const { t, locale } = translator;
  const ex = EXTRA_BF_COPY[locale];

  if (solution.target.resolutionReason === "needs_flattener_or_reducer") {
    return translator.has("rig.threadStatus.needsFlattenerOrReducer")
      ? t("rig.threadStatus.needsFlattenerOrReducer")
      : ex.needsFlattenerOrReducer;
  }

  switch (solution.status) {
    case "solved_exact":
      return t("rig.spacerExactMatch");
    case "solved_within_tolerance":
      return t("rig.spacerWithinTolerance", { mm: roundTo(solution.residualMm ?? 0, 2).toFixed(2) });
    case "petzval_exempt":
      return t("rig.backfocusMode.none_petzval");
    case "thread_blocked": {
      const blockReason = solution.blockReason;
      const firstIssueCode = solution.threadIssues[0]?.code;
      if (blockReason === "pitch_mismatch" || firstIssueCode === "THREAD_PITCH_MISMATCH") {
        return t("rig.threadStatus.pitchMismatch");
      }
      if (blockReason === "gender_conflict" || firstIssueCode === "GENDER_CONFLICT") {
        return t("rig.threadStatus.genderConflict");
      }
      if (blockReason === "diameter_mismatch" || firstIssueCode === "DIAMETER_MISMATCH_NEEDS_ADAPTER") {
        return translator.has("rig.threadStatus.diameterMismatch")
          ? t("rig.threadStatus.diameterMismatch")
          : t("rig.threadStatus.adapterNeeded");
      }
      return translator.has("rig.threadStatus.noAdapter") ? t("rig.threadStatus.noAdapter") : ex.noAdapter;
    }
    case "insufficient_backfocus":
      return translator.has("rig.threadStatus.insufficientBackfocus")
        ? t("rig.threadStatus.insufficientBackfocus")
        : t("rig.spacerNoSolution");
    case "no_solution_within_tolerance":
      return t("rig.spacerNoSolution");
  }
}

export function BackfocusDetailView({ locale, comboSlug }: BackfocusDetailViewProps) {
  const translator = getTranslator(locale);
  const { t } = translator;
  const extraBf = EXTRA_BF_COPY[locale];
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
  const retailersConfig = getRetailersConfig();
  const mainKitEntries: KitBuyItemEntry[] = mainKitItems.map((kitItem) => ({
    item: kitItem,
    brand: getBrandById(kitItem.brandId),
  }));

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
  const accessoryKitEntries: KitBuyItemEntry[] = accessoryKitItems.map((accItem) => ({
    item: accItem,
    brand: getBrandById(accItem.brandId),
  }));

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

  const modeKey = `rig.backfocusMode.${solution.target.backfocusMode}`;
  const modeLabel = translator.has(modeKey) ? t(modeKey) : extraBf.needsFlattenerOrReducer;
  const needsFlattener = solution.target.resolutionReason === "needs_flattener_or_reducer";
  const showShimNotice =
    solution.status === "solved_within_tolerance" &&
    solution.shimRecommendation.action === "add_shim" &&
    solution.shimRecommendation.suggestedShimMm !== null &&
    solution.shimRecommendation.suggestedShimMm <= 2.0;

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
          <StatusPill tone={getSolverStatusTone(solution.status)}>
            {getSolverStatusText(solution, translator)}
          </StatusPill>
          <StatusPill tone={solution.target.isStrict || needsFlattener ? "adapter" : "safe"} iconVariant="info">
            {modeLabel}
          </StatusPill>
          {solution.target.tiltPlateRemoved && (
            <Badge variant="caution">
              {t("rig.tiltPlateRemoved", { mm: solution.target.cameraFlangeMm.toFixed(1) })}
            </Badge>
          )}
        </div>

        <h1 className="text-2xl leading-tight font-semibold tracking-[-0.015em] text-foreground sm:text-[28px]">
          {entry.title}
        </h1>
        <p className="max-w-3xl text-sm leading-6 text-muted-foreground sm:text-base">{entry.summary}</p>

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
                    : needsFlattener
                      ? "—"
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
                    : needsFlattener
                      ? extraBf.needsFlattenerOrReducer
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

          {/* Conditional / Petzval / Flattener / Shim Engineering Callout */}
          {(solution.target.resolutionReason === "petzval_exempt" ||
            solution.target.resolutionReason === "conditional_reducer_exempt" ||
            solution.target.resolutionReason === "conditional_reducer_active" ||
            needsFlattener ||
            showShimNotice) && (
            <Card variant="subtle">
              <CardContent className="flex flex-col gap-1.5 p-4 text-sm text-foreground">
                {solution.target.resolutionReason === "petzval_exempt" && <p>{t("rig.petzvalExemptNote")}</p>}
                {solution.target.resolutionReason === "conditional_reducer_exempt" && (
                  <p>{t("rig.conditionalReducerNativeNote")}</p>
                )}
                {needsFlattener && (
                  <p>
                    {translator.has("rig.backfocusHint.needsFlattenerOrReducer")
                      ? t("rig.backfocusHint.needsFlattenerOrReducer")
                      : extraBf.needsFlattenerNote}
                  </p>
                )}
                {solution.target.resolutionReason === "conditional_reducer_active" &&
                  solution.target.baseTargetMm !== null && (
                    <p>{t("rig.conditionalReducerActiveNote", { mm: solution.target.baseTargetMm.toFixed(1) })}</p>
                  )}
                {showShimNotice && solution.shimRecommendation.suggestedShimMm !== null && (
                  <p className="font-medium text-status-caution-fg">
                    {t("rig.spacerMicroShimNote")} (+{solution.shimRecommendation.suggestedShimMm.toFixed(2)} mm)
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
                        {translator.has("rig.threadTable.statusHeader")
                          ? t("rig.threadTable.statusHeader")
                          : extraBf.statusHeader}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {solution.nodes.slice(1).map((node, idx) => {
                      const prevNode = solution.nodes[idx];
                      const conn = node.incomingConnection;
                      const isDedicatedReducer = conn === null && node.role === "reducer_flattener";
                      const tone: OpticalStatusTone = conn === null ? "adapter" : conn.compatible ? "safe" : "danger";
                      const statusLabel = isDedicatedReducer
                        ? translator.has("rig.threadStatus.dedicatedReducerMatch")
                          ? t("rig.threadStatus.dedicatedReducerMatch")
                          : extraBf.dedicatedReducerMatch
                        : conn === null
                          ? t("rig.threadStatus.ok")
                          : conn.code === "COMPATIBLE"
                            ? t("rig.threadStatus.ok")
                            : conn.code === "THREAD_PITCH_MISMATCH"
                              ? t("rig.threadStatus.pitchMismatch")
                              : conn.code === "GENDER_CONFLICT"
                                ? t("rig.threadStatus.genderConflict")
                                : conn.code === "DIAMETER_MISMATCH_NEEDS_ADAPTER"
                                  ? translator.has("rig.threadStatus.diameterMismatch")
                                    ? t("rig.threadStatus.diameterMismatch")
                                    : t("rig.threadStatus.adapterNeeded")
                                  : t("rig.threadStatus.adapterNeeded");

                      return (
                        <tr key={`conn-${node.slug}-${String(idx)}`} className="border-b border-border last:border-b-0">
                          <td className="sticky left-0 z-10 border-r border-border bg-card px-3 py-2.5 text-xs font-medium text-foreground">
                            {prevNode?.name ?? "—"} → {node.name}
                          </td>
                          <td className="px-3 py-2.5 font-mono text-xs text-muted-foreground">
                            {conn
                              ? `${conn.upstreamPort.threadStandard.replace("x", "×")} (${formatLocalizedGender(conn.upstreamPort.gender, translator)}) → ${conn.downstreamPort.threadStandard.replace("x", "×")} (${formatLocalizedGender(conn.downstreamPort.gender, translator)})`
                              : `${(prevNode?.rearPort?.threadStandard ?? "Dedicated").replace("x", "×")} → ${(node.frontPort?.threadStandard ?? "Dedicated").replace("x", "×")}`}
                          </td>
                          <td className="px-3 py-2.5">
                            <StatusPill tone={tone} size="sm" iconVariant={isDedicatedReducer ? "info" : "default"}>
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
            mainItems={mainKitEntries}
            accessoryItems={accessoryKitEntries}
            retailersConfig={retailersConfig}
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
