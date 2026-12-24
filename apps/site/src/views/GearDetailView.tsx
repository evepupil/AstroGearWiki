import type { Metadata } from "next";
import Link from "next/link";
import {
  DEFAULT_FOV_CUSTOM_STATE,
  DEFAULT_RIG_BUILDER_STATE,
  DEFAULT_TARGET_ID,
  encodeFovShareParams,
  encodeRigShareParams,
} from "@astrogear/astro-core";
import { buildItemFactSentence, computePercentile, isLegacyOrClosed, roundTo } from "@astrogear/catalog";
import { ArrowRightIcon, CompassIcon, CrosshairIcon, ExternalLinkIcon, ScaleIcon, WrenchIcon } from "lucide-react";
import {
  BomAccessoryCard,
  GearIllustration,
  LegacyBanner,
  ProvenanceBadge,
  RegionalBuyCard,
  SpecTable,
  buildEnumLabels,
  buildProvenanceLabels,
  buildSpecTableLabels,
  type BomAccessoryCardLabels,
  type BomAccessoryEntry,
  type RegionalBuyCardLabels,
  type ReplacementLinkEntry,
} from "@/components/catalog";
import { JsonLd } from "@/components/shell";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, StatusPill } from "@/components/ui";
import {
  getBrandById,
  getBrandBySlug,
  getBrandPath,
  getCategoryPath,
  getComparePath,
  getEditorial,
  getGearCategorySegment,
  getGearPath,
  getInterfacePortById,
  getItemBySlug,
  getItemsByCategory,
  getRetailersConfig,
  getSimilarItems,
  getTranslator,
  getBackfocusPath,
  getVsPath,
  localizePath,
} from "@/lib/data";
import { formatFocalRatio, formatFovDimensions, formatMillimetersExact } from "@/lib/format";
import { buildBreadcrumbJsonLd, buildPageMetadata, buildProductJsonLd } from "@/lib/seo";
import type { CatalogItem, InterfacePort, Locale } from "@/lib/types";

export interface GearDetailViewProps {
  readonly item: CatalogItem;
  readonly locale: Locale;
}

interface PercentileBarEntry {
  readonly key: string;
  readonly label: string;
  readonly displayValue: string;
  readonly percentile: number;
}

interface QuickHighlightMetric {
  readonly label: string;
  readonly value: string;
}

const CATEGORY_NAV_KEYS: Readonly<Record<CatalogItem["category"], string>> = {
  smart_telescope: "nav.smartTelescopes",
  ota: "nav.telescopes",
  mount: "nav.mounts",
  camera: "nav.cameras",
  optical_accessory: "nav.accessories",
  filter: "nav.accessories",
};

export function buildGearDetailMetadata(item: CatalogItem, locale: Locale): Metadata {
  const translator = getTranslator(locale);
  const { t } = translator;
  const brand = getBrandById(item.brandId);
  const brandName = brand?.name ?? item.brandId;
  const segment = getGearCategorySegment(item.category);
  const factSentence = buildItemFactSentence(item, brandName);

  return buildPageMetadata({
    locale,
    pathname: `/gear/${segment}/${item.slug}`,
    title: `${item.name} — ${t("detail.specsHeading")} | ${t("site.title")}`,
    description: factSentence,
  });
}

function getIllustrationSubType(item: CatalogItem): string | undefined {
  switch (item.category) {
    case "ota":
      return item.specs.opticalDesign;
    case "mount":
      return item.specs.driveType;
    case "camera":
      return item.specs.cameraType;
    case "optical_accessory":
      return item.specs.accessoryType;
    case "filter":
      return item.specs.filterType;
    case "smart_telescope":
      return undefined;
  }
}

function computeItemPercentiles(
  item: CatalogItem,
  peers: readonly CatalogItem[],
  t: (key: string) => string,
): readonly PercentileBarEntry[] {
  switch (item.category) {
    case "smart_telescope": {
      const smartPeers = peers.filter(
        (p): p is Extract<CatalogItem, { category: "smart_telescope" }> => p.category === "smart_telescope",
      );
      return [
        {
          key: "aperture",
          label: t("spec.aperture"),
          displayValue: `${String(item.specs.apertureMm)} mm`,
          percentile: Math.round(
            computePercentile(
              item.specs.apertureMm,
              smartPeers.map((p) => p.specs.apertureMm),
            ),
          ),
        },
        {
          key: "focalLength",
          label: t("spec.focalLength"),
          displayValue: `${String(item.specs.focalLengthMm)} mm`,
          percentile: Math.round(
            computePercentile(
              item.specs.focalLengthMm,
              smartPeers.map((p) => p.specs.focalLengthMm),
            ),
          ),
        },
        {
          key: "weight",
          label: t("common.weight"),
          displayValue: `${roundTo(item.specs.totalWeightKg, 2).toFixed(2)} kg`,
          percentile: Math.round(
            computePercentile(
              item.specs.totalWeightKg,
              smartPeers.map((p) => p.specs.totalWeightKg),
            ),
          ),
        },
      ];
    }

    case "ota": {
      const otaPeers = peers.filter((p): p is Extract<CatalogItem, { category: "ota" }> => p.category === "ota");
      return [
        {
          key: "aperture",
          label: t("spec.aperture"),
          displayValue: `${String(item.specs.apertureMm)} mm`,
          percentile: Math.round(
            computePercentile(
              item.specs.apertureMm,
              otaPeers.map((p) => p.specs.apertureMm),
            ),
          ),
        },
        {
          key: "focalLength",
          label: t("spec.focalLength"),
          displayValue: `${String(item.specs.focalLengthMm)} mm`,
          percentile: Math.round(
            computePercentile(
              item.specs.focalLengthMm,
              otaPeers.map((p) => p.specs.focalLengthMm),
            ),
          ),
        },
        {
          key: "imageCircle",
          label: t("spec.imageCircle"),
          displayValue: `${String(item.specs.imageCircleMm)} mm`,
          percentile: Math.round(
            computePercentile(
              item.specs.imageCircleMm,
              otaPeers.map((p) => p.specs.imageCircleMm),
            ),
          ),
        },
      ];
    }

    case "mount": {
      const mountPeers = peers.filter((p): p is Extract<CatalogItem, { category: "mount" }> => p.category === "mount");
      const getPayload = (m: Extract<CatalogItem, { category: "mount" }>): number =>
        m.specs.driveType === "harmonic"
          ? (m.specs.harmonicWithCwKg ?? m.specs.harmonicNoCwKg ?? 0)
          : (m.specs.ratedPayloadKg ?? 0);
      const myPayload = getPayload(item);
      return [
        {
          key: "payload",
          label: t("catalog.sortPayload"),
          displayValue: `${roundTo(myPayload, 1).toFixed(1)} kg`,
          percentile: Math.round(computePercentile(myPayload, mountPeers.map(getPayload))),
        },
        {
          key: "headWeight",
          label: t("spec.headWeight"),
          displayValue: `${roundTo(item.specs.mountHeadWeightKg, 1).toFixed(1)} kg`,
          percentile: Math.round(
            computePercentile(
              item.specs.mountHeadWeightKg,
              mountPeers.map((p) => p.specs.mountHeadWeightKg),
            ),
          ),
        },
      ];
    }

    case "camera": {
      const camPeers = peers.filter((p): p is Extract<CatalogItem, { category: "camera" }> => p.category === "camera");
      return [
        {
          key: "diagonal",
          label: t("spec.sensorDiagonal"),
          displayValue: `${roundTo(item.specs.diagonalMm, 1).toFixed(1)} mm`,
          percentile: Math.round(
            computePercentile(
              item.specs.diagonalMm,
              camPeers.map((p) => p.specs.diagonalMm),
            ),
          ),
        },
        {
          key: "pixelSize",
          label: t("spec.pixelSize"),
          displayValue: `${roundTo(item.specs.pixelSizeUm, 2).toFixed(2)} μm`,
          percentile: Math.round(
            computePercentile(
              item.specs.pixelSizeUm,
              camPeers.map((p) => p.specs.pixelSizeUm),
            ),
          ),
        },
      ];
    }

    case "optical_accessory": {
      const accPeers = peers.filter(
        (p): p is Extract<CatalogItem, { category: "optical_accessory" }> => p.category === "optical_accessory",
      );
      return [
        {
          key: "opticalLength",
          label: t("spec.opticalLength"),
          displayValue: `${roundTo(item.specs.opticalLengthMm, 1).toFixed(1)} mm`,
          percentile: Math.round(
            computePercentile(
              item.specs.opticalLengthMm,
              accPeers.map((p) => p.specs.opticalLengthMm),
            ),
          ),
        },
      ];
    }

    case "filter": {
      const filterPeers = peers.filter(
        (p): p is Extract<CatalogItem, { category: "filter" }> => p.category === "filter",
      );
      return [
        {
          key: "thickness",
          label: t("spec.thickness"),
          displayValue: `${roundTo(item.specs.thicknessMm, 2).toFixed(2)} mm`,
          percentile: Math.round(
            computePercentile(
              item.specs.thicknessMm,
              filterPeers.map((p) => p.specs.thicknessMm),
            ),
          ),
        },
      ];
    }
  }
}

function buildQuickSummaryMetrics(
  item: CatalogItem,
  t: (key: string) => string,
  enumLabels: Readonly<Record<string, string>>,
): readonly QuickHighlightMetric[] {
  switch (item.category) {
    case "smart_telescope":
      return [
        { label: t("spec.aperture"), value: `${String(item.specs.apertureMm)} mm` },
        { label: t("spec.focalRatio"), value: formatFocalRatio(item.specs.focalRatio) },
        { label: t("spec.nativeFov"), value: formatFovDimensions(item.specs.nativeFovWdeg, item.specs.nativeFovHdeg) },
        { label: t("common.weight"), value: `${roundTo(item.specs.totalWeightKg, 2).toFixed(2)} kg` },
      ];
    case "ota":
      return [
        { label: t("spec.aperture"), value: `${String(item.specs.apertureMm)} mm` },
        { label: t("spec.focalLength"), value: `${String(item.specs.focalLengthMm)} mm` },
        { label: t("spec.focalRatio"), value: formatFocalRatio(item.specs.focalRatio) },
        { label: t("spec.imageCircle"), value: `${String(item.specs.imageCircleMm)} mm` },
      ];
    case "mount": {
      const s = item.specs;
      return s.driveType === "harmonic"
        ? [
            { label: t("spec.driveType"), value: enumLabels[`driveType.${s.driveType}`] ?? s.driveType },
            { label: t("spec.headWeight"), value: `${roundTo(s.mountHeadWeightKg, 2).toFixed(2)} kg` },
            { label: t("spec.harmonicNoCw"), value: `${roundTo(s.harmonicNoCwKg ?? 0, 1).toFixed(1)} kg` },
            { label: t("spec.harmonicWithCw"), value: `${roundTo(s.harmonicWithCwKg ?? 0, 1).toFixed(1)} kg` },
          ]
        : [
            { label: t("spec.driveType"), value: enumLabels[`driveType.${s.driveType}`] ?? s.driveType },
            { label: t("spec.headWeight"), value: `${roundTo(s.mountHeadWeightKg, 2).toFixed(2)} kg` },
            { label: t("spec.ratedPayload"), value: `${roundTo(s.ratedPayloadKg ?? 0, 1).toFixed(1)} kg` },
            { label: t("spec.goto"), value: s.gotoSupported ? t("common.yes") : t("common.no") },
          ];
    }
    case "camera":
      return [
        { label: t("spec.sensorName"), value: item.specs.sensorName },
        { label: t("spec.pixelSize"), value: `${roundTo(item.specs.pixelSizeUm, 2).toFixed(2)} μm` },
        { label: t("spec.sensorDiagonal"), value: `${roundTo(item.specs.diagonalMm, 1).toFixed(1)} mm` },
        { label: t("spec.flangeDistance"), value: `${roundTo(item.specs.flangeDistanceMm, 1).toFixed(1)} mm` },
      ];
    case "optical_accessory":
      return [
        {
          label: t("catalog.filterAccessoryType"),
          value: enumLabels[`accessoryType.${item.specs.accessoryType}`] ?? item.specs.accessoryType,
        },
        { label: t("spec.opticalLength"), value: `${roundTo(item.specs.opticalLengthMm, 1).toFixed(1)} mm` },
        ...(item.specs.magnificationFactor !== undefined && item.specs.magnificationFactor !== null
          ? [{ label: t("spec.magnification"), value: `${roundTo(item.specs.magnificationFactor, 2)}×` }]
          : []),
      ];
    case "filter": {
      const shiftMm = item.specs.thicknessMm * (1 - 1 / item.specs.refractiveIndex);
      return [
        {
          label: t("catalog.filterFilterType"),
          value: enumLabels[`filterType.${item.specs.filterType}`] ?? item.specs.filterType,
        },
        { label: t("spec.sizeSpec"), value: enumLabels[`filterSize.${item.specs.sizeSpec}`] ?? item.specs.sizeSpec },
        { label: t("spec.thickness"), value: `${roundTo(item.specs.thicknessMm, 2).toFixed(2)} mm` },
        { label: t("rig.filterOffsetLabel"), value: `+${formatMillimetersExact(shiftMm, 2)}` },
      ];
    }
  }
}

function buildWorkbenchLinks(
  item: CatalogItem,
  locale: Locale,
): { readonly fovHref: string | null; readonly rigHref: string | null } {
  const fovBase = localizePath(locale, "/fov-simulator");
  const rigBase = localizePath(locale, "/rig-builder");

  switch (item.category) {
    case "smart_telescope": {
      const fovQuery = encodeFovShareParams({
        mode: "smart",
        smartSlugs: [item.slug],
        targetId: DEFAULT_TARGET_ID,
        mosaic: "native",
        rotationDeg: 0,
      });
      return { fovHref: `${fovBase}?${fovQuery}`, rigHref: null };
    }

    case "ota": {
      const fovQuery = encodeFovShareParams({
        mode: "custom",
        otaSlug: item.slug,
        ...(DEFAULT_FOV_CUSTOM_STATE.cameraSlug !== undefined
          ? { cameraSlug: DEFAULT_FOV_CUSTOM_STATE.cameraSlug }
          : {}),
        binning: 1,
        seeingArcsec: 2.5,
        targetId: DEFAULT_TARGET_ID,
        rotationDeg: 0,
      });
      const rigQuery = encodeRigShareParams({
        ...DEFAULT_RIG_BUILDER_STATE,
        otaSlug: item.slug,
      });
      return { fovHref: `${fovBase}?${fovQuery}`, rigHref: `${rigBase}?${rigQuery}` };
    }

    case "camera": {
      const fovQuery = encodeFovShareParams({
        mode: "custom",
        ...(DEFAULT_FOV_CUSTOM_STATE.otaSlug !== undefined ? { otaSlug: DEFAULT_FOV_CUSTOM_STATE.otaSlug } : {}),
        cameraSlug: item.slug,
        binning: 1,
        seeingArcsec: 2.5,
        targetId: DEFAULT_TARGET_ID,
        rotationDeg: 0,
      });
      const rigQuery = encodeRigShareParams({
        ...DEFAULT_RIG_BUILDER_STATE,
        cameraSlug: item.slug,
      });
      return { fovHref: `${fovBase}?${fovQuery}`, rigHref: `${rigBase}?${rigQuery}` };
    }

    case "mount": {
      const rigQuery = encodeRigShareParams({
        ...DEFAULT_RIG_BUILDER_STATE,
        mountSlug: item.slug,
      });
      return { fovHref: null, rigHref: `${rigBase}?${rigQuery}` };
    }

    case "optical_accessory": {
      const isReducer = item.specs.accessoryType === "reducer_flattener";
      const compatibleOta = item.specs.compatibleOtaSlugs[0];
      const rigQuery = encodeRigShareParams({
        ...DEFAULT_RIG_BUILDER_STATE,
        ...(compatibleOta !== undefined ? { otaSlug: compatibleOta } : {}),
        ...(isReducer ? { reducerSlug: item.slug } : { accessorySlugs: [item.slug] }),
      });
      const fovHref = isReducer
        ? `${fovBase}?${encodeFovShareParams({
            mode: "custom",
            ...(compatibleOta !== undefined
              ? { otaSlug: compatibleOta }
              : DEFAULT_FOV_CUSTOM_STATE.otaSlug !== undefined
                ? { otaSlug: DEFAULT_FOV_CUSTOM_STATE.otaSlug }
                : {}),
            reducerSlug: item.slug,
            ...(DEFAULT_FOV_CUSTOM_STATE.cameraSlug !== undefined
              ? { cameraSlug: DEFAULT_FOV_CUSTOM_STATE.cameraSlug }
              : {}),
            binning: 1,
            seeingArcsec: 2.5,
            targetId: DEFAULT_TARGET_ID,
            rotationDeg: 0,
          })}`
        : null;
      return { fovHref, rigHref: `${rigBase}?${rigQuery}` };
    }

    case "filter": {
      const rigQuery = encodeRigShareParams({
        ...DEFAULT_RIG_BUILDER_STATE,
        filterSlugs: [item.slug],
      });
      return { fovHref: null, rigHref: `${rigBase}?${rigQuery}` };
    }
  }
}

function selectBomAccessories(item: CatalogItem): readonly CatalogItem[] {
  const chosen: CatalogItem[] = [];
  const seen = new Set<string>([item.slug]);

  const tryPushSlug = (slug: string): void => {
    if (seen.has(slug) || chosen.length >= 4) {
      return;
    }
    const candidate = getItemBySlug(slug);
    if (candidate !== undefined && candidate.lifecycleStatus === "active") {
      seen.add(slug);
      chosen.push(candidate);
    }
  };

  if (item.category === "ota") {
    for (const reducerSlug of item.specs.conditionalReducerSlugs) {
      tryPushSlug(reducerSlug);
    }
    tryPushSlug("svbony-sv165-30mm-guidescope");
    tryPushSlug("svbony-sv220-dual-band-2in");
    tryPushSlug("svbony-m48-spacer-15mm");
    tryPushSlug("svbony-sv238-oag");
  } else if (item.category === "camera") {
    tryPushSlug("svbony-sv220-dual-band-2in");
    tryPushSlug("svbony-sv238-oag");
    tryPushSlug("svbony-spacer-m42-10mm");
    tryPushSlug("svbony-m48-spacer-15mm");
  } else if (item.category === "mount") {
    tryPushSlug("svbony-sv165-30mm-guidescope");
    tryPushSlug("svbony-sv165-40mm-guidescope");
    tryPushSlug("svbony-sv238-oag");
  } else if (item.category === "smart_telescope") {
    tryPushSlug("svbony-sv220-dual-band-2in");
    tryPushSlug("svbony-spacer-m42-5mm");
  } else if (item.category === "optical_accessory") {
    tryPushSlug("svbony-m48-spacer-15mm");
    tryPushSlug("svbony-spacer-m42-10mm");
    tryPushSlug("svbony-sv220-dual-band-2in");
  } else {
    tryPushSlug("svbony-m48-spacer-15mm");
    tryPushSlug("svbony-sv238-oag");
    tryPushSlug("svbony-sv165-30mm-guidescope");
  }

  return chosen;
}

function collectPortsById(item: CatalogItem): Record<string, InterfacePort> {
  const ports: Record<string, InterfacePort> = {};
  const register = (id: string | undefined): void => {
    if (id === undefined) return;
    const port = getInterfacePortById(id);
    if (port !== undefined) {
      ports[id] = port;
    }
  };
  if (item.category === "ota") {
    register(item.specs.rearPortId);
  } else if (item.category === "camera") {
    register(item.specs.frontPortId);
  } else if (item.category === "optical_accessory") {
    register(item.specs.frontPortId);
    register(item.specs.rearPortId);
  }
  return ports;
}

export function GearDetailView({ item, locale }: GearDetailViewProps) {
  const translator = getTranslator(locale);
  const { t } = translator;
  const brand = getBrandById(item.brandId);
  const brandName = brand?.name ?? item.brandId;
  const retailersConfig = getRetailersConfig();
  const editorial = getEditorial(locale);

  const isLegacy =
    isLegacyOrClosed(item.lifecycleStatus) || (brand !== undefined && isLegacyOrClosed(brand.lifecycleStatus));

  const replacementItems: CatalogItem[] = item.replacementSlugs
    .map((slug) => getItemBySlug(slug))
    .filter((entry): entry is CatalogItem => entry !== undefined);

  const replacementBrand =
    brand?.replacementBrandSlug !== undefined ? getBrandBySlug(brand.replacementBrandSlug) : undefined;

  const replacementEntries: ReplacementLinkEntry[] = replacementItems.map((rep) => ({
    slug: rep.slug,
    name: rep.name,
    href: getGearPath(rep, locale),
    brandName: getBrandById(rep.brandId)?.name ?? rep.brandId,
  }));

  const categoryPeers = getItemsByCategory(item.category, {
    includeDiscontinued: false,
    includeLegacy: false,
  });
  const percentileBars = computeItemPercentiles(item, categoryPeers, t);
  const factSentence = buildItemFactSentence(item, brandName);
  const enumLabels = buildEnumLabels(translator);
  const quickSummaryMetrics = buildQuickSummaryMetrics(item, t, enumLabels);
  const { fovHref, rigHref } = buildWorkbenchLinks(item, locale);

  const bomItems = selectBomAccessories(item);
  const bomEntries: BomAccessoryEntry[] = bomItems.map((acc) => ({
    item: acc,
    href: getGearPath(acc, locale),
    typeLabel:
      acc.category === "optical_accessory"
        ? (enumLabels[`accessoryType.${acc.specs.accessoryType}`] ?? acc.specs.accessoryType)
        : acc.category === "filter"
          ? (enumLabels[`filterType.${acc.specs.filterType}`] ?? acc.specs.filterType)
          : acc.category,
  }));

  const relatedBackfocus = editorial.curatedBackfocus
    .filter(
      (entry) =>
        entry.otaSlug === item.slug ||
        entry.cameraSlug === item.slug ||
        entry.reducerSlug === item.slug ||
        entry.filterSlug === item.slug,
    )
    .slice(0, 6);

  const relatedVs = editorial.curatedVs
    .filter((entry) => entry.leftSlug === item.slug || entry.rightSlug === item.slug)
    .slice(0, 6);

  const similarItems = getSimilarItems(item, 4);

  const segment = getGearCategorySegment(item.category);
  const categoryHref = getCategoryPath(item.category, locale);
  const categoryLabel = t(CATEGORY_NAV_KEYS[item.category]);
  const detailPathname = `/gear/${segment}/${item.slug}`;

  const provenanceLabels = buildProvenanceLabels(translator);
  const specTableLabels = buildSpecTableLabels(translator);

  const buyCardLabels: RegionalBuyCardLabels = {
    buyHeading: t("detail.buyHeading"),
    regionLabel: t("detail.regionLabel"),
    regionShort: { EU: "EU", NA: "NA", UK: "UK", JP: "JP" },
    regionFull: {
      EU: t("detail.region.EU"),
      NA: t("detail.region.NA"),
      UK: t("detail.region.UK"),
      JP: t("detail.region.JP"),
    },
    priceLabel: t("common.price"),
    primaryChannel: t("detail.primaryChannel"),
    secondaryChannel: t("detail.secondaryChannel"),
    directChannel: t("detail.directChannel"),
    affiliateButtonTemplate: t("detail.affiliateButton", { store: "{store}" }),
    hpsZeroCommissionNotice: t("detail.hpsZeroCommissionNotice"),
    ukBrexitNotice: t("detail.ukBrexitNotice"),
    legacyBannerTitle: t("detail.legacyBannerTitle"),
    discontinuedBanner: t("detail.discontinuedBanner"),
    recommendedReplacements: t("detail.recommendedReplacements"),
    browseCategoryLabel: categoryLabel,
    ftcInlineDisclosure: t("detail.ftcInlineDisclosure"),
    disclosureLinkLabel: t("nav.disclosure"),
  };

  const bomCardLabels: BomAccessoryCardLabels = {
    heading: t("detail.bomAccessoriesHeading"),
    subtitle: t("detail.bomAccessoriesSubtitle"),
    checkAtStoreTemplate: t("detail.affiliateButton", { store: "{store}" }),
    viewSpecs: t("common.viewDetails"),
    ftcInlineDisclosure: t("detail.ftcInlineDisclosure"),
    disclosureLinkLabel: t("nav.disclosure"),
  };

  const breadcrumbJsonLd = buildBreadcrumbJsonLd(
    [
      { name: t("nav.home"), pathname: "/" },
      { name: categoryLabel, pathname: getCategoryPath(item.category, "en").replace(/\/$/, "") },
      ...(brand !== undefined ? [{ name: brand.name, pathname: `/brands/${brand.slug}` }] : []),
      { name: item.name, pathname: detailPathname },
    ],
    locale,
  );

  const productJsonLd = buildProductJsonLd({
    item,
    brand,
    locale,
    pathname: detailPathname,
    description: factSentence,
  });

  const portsById = collectPortsById(item);

  return (
    <div className="container-wiki py-8">
      <JsonLd data={[breadcrumbJsonLd, productJsonLd]} />

      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="mb-5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
        <Link href={localizePath(locale, "/")} className="transition-colors hover:text-brand">
          {t("nav.home")}
        </Link>
        <span aria-hidden="true">/</span>
        <Link href={categoryHref} className="transition-colors hover:text-brand">
          {categoryLabel}
        </Link>
        {brand !== undefined ? (
          <>
            <span aria-hidden="true">/</span>
            <Link href={getBrandPath(brand.slug, locale)} className="transition-colors hover:text-brand">
              {brand.name}
            </Link>
          </>
        ) : null}
        <span aria-hidden="true">/</span>
        <span className="truncate font-medium text-foreground">{item.name}</span>
      </nav>

      {/* Main 2-column grid (Desktop 1fr + 360px sticky right rail) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* Left Column */}
        <div className="flex min-w-0 flex-col gap-6">
          {/* Header Block */}
          <header className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {brand !== undefined ? (
                <Link href={getBrandPath(brand.slug, locale)}>
                  <Badge variant="secondary" className="transition-colors hover:border-brand hover:text-brand">
                    {brand.name}
                  </Badge>
                </Link>
              ) : (
                <Badge variant="secondary">{brandName}</Badge>
              )}

              {isLegacy ? (
                <StatusPill tone="legacy" size="sm">
                  {t(`lifecycle.${item.lifecycleStatus}`)}
                </StatusPill>
              ) : item.lifecycleStatus === "discontinued" ? (
                <StatusPill tone="caution" size="sm">
                  {t("lifecycle.discontinued")}
                </StatusPill>
              ) : (
                <StatusPill tone="safe" size="sm">
                  {t("lifecycle.active")}
                </StatusPill>
              )}

              <ProvenanceBadge provenance={item.provenance} labels={provenanceLabels} />

              {!isLegacy && item.officialUrl !== undefined ? (
                <a
                  href={item.officialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline"
                >
                  <span>{t("common.openOfficialSite")}</span>
                  <ExternalLinkIcon className="size-3 shrink-0" aria-hidden="true" />
                </a>
              ) : null}
            </div>

            <h1 className="line-clamp-2 min-w-0 text-[var(--text-2xl)] leading-[var(--leading-2xl)] font-bold tracking-tight text-foreground">
              {item.name}
            </h1>
          </header>

          {/* Legacy / Discontinued Banner */}
          <LegacyBanner
            item={item}
            brand={brand}
            replacementItems={replacementItems}
            replacementBrand={replacementBrand}
            locale={locale}
            translator={translator}
          />

          {/* Blueprint Visual + Top Fact Summary + Category Percentiles */}
          <Card>
            <CardContent className="flex flex-col gap-5 p-5">
              <GearIllustration
                category={item.category}
                subType={getIllustrationSubType(item)}
                label={`${brandName} ${item.name}`}
                size="lg"
              />

              <div className="flex flex-col gap-2">
                <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  {t("detail.factSummaryHeading")}
                </h2>
                <p className="text-[var(--text-md)] leading-[var(--leading-md)] text-foreground">{factSentence}</p>
                {item.notes !== undefined && item.notes !== "" ? (
                  <p className="text-sm leading-5 text-muted-foreground">{item.notes}</p>
                ) : null}
              </div>

              {percentileBars.length > 0 ? (
                <div className="grid grid-cols-1 gap-3 border-t border-border pt-4 sm:grid-cols-3">
                  {percentileBars.map((bar) => (
                    <div key={bar.key} className="flex min-w-0 flex-col gap-1.5 rounded-md bg-secondary/45 p-3">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-xs text-muted-foreground">{bar.label}</span>
                        <span className="shrink-0 font-mono text-xs font-semibold text-foreground tabular-nums">
                          {bar.displayValue}
                        </span>
                      </div>
                      <div
                        className="h-1.5 w-full overflow-hidden rounded-full bg-border"
                        role="progressbar"
                        aria-valuenow={bar.percentile}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={`${bar.label}: ${t("detail.percentileLabel", { pct: bar.percentile })}`}
                      >
                        <div
                          className="h-full rounded-full bg-brand"
                          style={{ width: `${Math.max(4, Math.min(100, bar.percentile))}%` }}
                        />
                      </div>
                      <span className="text-[var(--text-2xs)] leading-[var(--leading-2xs)] text-muted-foreground tabular-nums">
                        {t("detail.percentileLabel", { pct: bar.percentile })}
                      </span>
                    </div>
                  ))}
                </div>
              ) : null}
            </CardContent>
          </Card>

          {/* Strongly-Typed Grouped Spec Table */}
          <SpecTable item={item} portsById={portsById} labels={specTableLabels} />

          {/* Related Backfocus Recipes */}
          {relatedBackfocus.length > 0 ? (
            <Card>
              <CardHeader className="py-3.5">
                <CardTitle className="flex items-center gap-2 text-base font-semibold">
                  <WrenchIcon className="size-4 text-brand" aria-hidden="true" />
                  <span>{t("home.curatedBackfocusHeading")}</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-2.5 p-4 sm:grid-cols-2">
                {relatedBackfocus.map((combo) => (
                  <Link
                    key={combo.slug}
                    href={getBackfocusPath(combo.slug, locale)}
                    className="flex min-w-0 flex-col justify-between gap-1.5 rounded-lg border border-border bg-secondary/35 p-3 transition-colors hover:border-brand hover:bg-secondary/70"
                  >
                    <span className="line-clamp-2 text-sm font-semibold text-foreground">{combo.title}</span>
                    <span className="line-clamp-2 text-xs leading-4 text-muted-foreground">{combo.summary}</span>
                  </Link>
                ))}
              </CardContent>
            </Card>
          ) : null}

          {/* Related Head-to-Head Comparisons & Quick Compare Links */}
          {relatedVs.length > 0 || similarItems.length > 0 ? (
            <Card>
              <CardHeader className="py-3.5">
                <CardTitle className="flex items-center gap-2 text-base font-semibold">
                  <ScaleIcon className="size-4 text-brand" aria-hidden="true" />
                  <span>{t("compare.curatedPairsHeading")}</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-4 p-4">
                {relatedVs.length > 0 ? (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {relatedVs.map((pair) => (
                      <Link
                        key={pair.slug}
                        href={getVsPath(pair.slug, locale)}
                        className="flex min-w-0 flex-col justify-between gap-1.5 rounded-lg border border-border bg-secondary/35 p-3 transition-colors hover:border-brand hover:bg-secondary/70"
                      >
                        <span className="line-clamp-2 text-sm font-semibold text-foreground">{pair.title}</span>
                        <span className="line-clamp-2 text-xs leading-4 text-muted-foreground">{pair.verdict}</span>
                      </Link>
                    ))}
                  </div>
                ) : null}

                {similarItems.length > 0 ? (
                  <div className="flex flex-col gap-2">
                    <div className="flex flex-wrap gap-2">
                      {similarItems.map((peer) => (
                        <Link
                          key={peer.slug}
                          href={getComparePath([item.slug, peer.slug], locale)}
                          className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-full border border-input bg-card px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-brand hover:text-brand"
                        >
                          <span className="truncate">
                            {t("compare.vsTitle", { left: item.name, right: peer.name })}
                          </span>
                          <ArrowRightIcon className="size-3 shrink-0 text-brand" aria-hidden="true" />
                        </Link>
                      ))}
                    </div>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ) : null}
        </div>

        {/* Right Column (360px desktop sticky sidebar) */}
        <aside className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-[88px] lg:self-start">
          {/* Core Summary + Interactive Workbench Launchers */}
          <Card>
            <CardHeader className="py-3.5">
              <CardTitle className="flex items-center gap-1.5 text-base font-semibold">
                <CompassIcon className="size-4 shrink-0 text-brand" aria-hidden="true" />
                <span>{t("detail.quickActionsHeading")}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4 p-4">
              <dl className="grid grid-cols-2 gap-2.5">
                {quickSummaryMetrics.map((metric) => (
                  <div
                    key={metric.label}
                    className="flex min-w-0 flex-col gap-0.5 rounded-md border border-border/80 bg-secondary/45 px-2.5 py-2"
                  >
                    <dt className="truncate text-[var(--text-2xs)] leading-[var(--leading-2xs)] text-muted-foreground">
                      {metric.label}
                    </dt>
                    <dd className="truncate font-mono text-xs leading-4 font-semibold text-foreground tabular-nums">
                      {metric.value}
                    </dd>
                  </div>
                ))}
              </dl>

              <div className="flex flex-col gap-2">
                {fovHref !== null ? (
                  <Button asChild variant="brand" size="lg" className="w-full justify-between">
                    <Link href={fovHref}>
                      <span className="flex items-center gap-2 truncate">
                        <CrosshairIcon className="size-4 shrink-0" aria-hidden="true" />
                        <span className="truncate">{t("common.openInFov")}</span>
                      </span>
                      <ArrowRightIcon className="size-4 shrink-0" aria-hidden="true" />
                    </Link>
                  </Button>
                ) : null}

                {rigHref !== null ? (
                  <Button
                    asChild
                    variant={fovHref === null ? "brand" : "outline"}
                    size="lg"
                    className="w-full justify-between"
                  >
                    <Link href={rigHref}>
                      <span className="flex items-center gap-2 truncate">
                        <WrenchIcon className="size-4 shrink-0" aria-hidden="true" />
                        <span className="truncate">{t("common.openInRig")}</span>
                      </span>
                      <ArrowRightIcon className="size-4 shrink-0" aria-hidden="true" />
                    </Link>
                  </Button>
                ) : null}

                <Button asChild variant="outline" size="default" className="w-full justify-between">
                  <Link href={getComparePath([item.slug], locale)}>
                    <span className="flex items-center gap-2 truncate">
                      <ScaleIcon className="size-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{t("common.compareNow")}</span>
                    </span>
                    <ArrowRightIcon className="size-4 shrink-0" aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Regional Buy Card (or Active Replacement Card for Legacy/Discontinued) */}
          <RegionalBuyCard
            item={item}
            brand={brand}
            retailersConfig={retailersConfig}
            replacementItems={replacementEntries}
            categoryHref={categoryHref}
            locale={locale}
            labels={buyCardLabels}
          />

          {/* Essential BOM Optical Accessories (SVBONY 10% + Astroshop 10%, zero sponsored on legacy) */}
          <BomAccessoryCard
            item={item}
            brand={brand}
            retailersConfig={retailersConfig}
            accessories={bomEntries}
            locale={locale}
            labels={bomCardLabels}
          />
        </aside>
      </div>
    </div>
  );
}
