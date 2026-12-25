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
import { ArrowRightIcon, CrosshairIcon, ExternalLinkIcon, PlusIcon, ScaleIcon, WrenchIcon } from "lucide-react";
import {
  BrandAvatar,
  LegacyBanner,
  PhotoLightbox,
  ProvenanceBadge,
  ShareCopyButton,
  SpecTable,
  buildEnumLabels,
  buildProvenanceLabels,
  buildSpecTableLabels,
  type SpecPercentileMeta,
} from "@/components/catalog";
import {
  BomAccessoryCard,
  type BomAccessoryCardLabels,
  type BomAccessoryEntry,
} from "@/components/catalog/BomAccessoryCard";
import {
  RegionalBuyCard,
  type RegionalBuyCardLabels,
  type ReplacementLinkEntry,
} from "@/components/catalog/RegionalBuyCard";
import { JsonLd } from "@/components/shell";
import { Button, StatusPill } from "@/components/ui";
import {
  getBackfocusPath,
  getBrandById,
  getBrandBySlug,
  getBrandPath,
  getCategoryPath,
  getComparePath,
  getCountryPath,
  getEditorial,
  getGearCategorySegment,
  getGearPath,
  getInterfacePortById,
  getItemBySlug,
  getItemsByBrandSlug,
  getItemsByCategory,
  getRetailersConfig,
  getSimilarItems,
  getTranslator,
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

const DETAIL_EXTRA_COPY: Readonly<
  Record<Locale, { readonly viewPhoto: string; readonly madeBy: string; readonly compareShort: string }>
> = {
  en: { viewPhoto: "View photo", madeBy: "Made by", compareShort: "Compare" },
  de: { viewPhoto: "Foto ansehen", madeBy: "Hersteller", compareShort: "Vergleichen" },
  fr: { viewPhoto: "Voir la photo", madeBy: "Fabriqué par", compareShort: "Comparer" },
  es: { viewPhoto: "Ver foto", madeBy: "Fabricado por", compareShort: "Comparar" },
  ja: { viewPhoto: "写真を拡大", madeBy: "メーカー", compareShort: "比較" },
  zh: { viewPhoto: "查看大图", madeBy: "制造商", compareShort: "加入对比" },
};

export function buildGearDetailMetadata(item: CatalogItem, locale: Locale): Metadata {
  const translator = getTranslator(locale);
  const { t } = translator;
  const brand = getBrandById(item.brandId);
  const brandName = brand?.name ?? item.brandId;
  const segment = getGearCategorySegment(item.category);
  const factSentence = buildItemFactSentence(item, brandName, locale);

  return buildPageMetadata({
    locale,
    pathname: `/gear/${segment}/${item.slug}`,
    title: `${item.name} — ${t("detail.specsHeading")}`,
    description: factSentence,
  });
}

function formatHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function computePercentilesByKey(
  item: CatalogItem,
  peers: readonly CatalogItem[],
  t: (key: string, values?: Record<string, string | number>) => string,
): Readonly<Record<string, SpecPercentileMeta>> {
  const result: Record<string, SpecPercentileMeta> = {};
  if (peers.length < 5) {
    return result;
  }

  const record = (key: string, value: number, peerValues: readonly number[]) => {
    const pct = Math.round(computePercentile(value, peerValues));
    result[key] = {
      percentile: pct,
      label: t("detail.percentileLabel", { pct }),
    };
  };

  switch (item.category) {
    case "smart_telescope": {
      const smartPeers = peers.filter(
        (p): p is Extract<CatalogItem, { category: "smart_telescope" }> => p.category === "smart_telescope",
      );
      record(
        "aperture",
        item.specs.apertureMm,
        smartPeers.map((p) => p.specs.apertureMm),
      );
      record(
        "focalLength",
        item.specs.focalLengthMm,
        smartPeers.map((p) => p.specs.focalLengthMm),
      );
      record(
        "weight",
        item.specs.totalWeightKg,
        smartPeers.map((p) => p.specs.totalWeightKg),
      );
      break;
    }
    case "ota": {
      const otaPeers = peers.filter((p): p is Extract<CatalogItem, { category: "ota" }> => p.category === "ota");
      record(
        "aperture",
        item.specs.apertureMm,
        otaPeers.map((p) => p.specs.apertureMm),
      );
      record(
        "focalLength",
        item.specs.focalLengthMm,
        otaPeers.map((p) => p.specs.focalLengthMm),
      );
      record(
        "imageCircle",
        item.specs.imageCircleMm,
        otaPeers.map((p) => p.specs.imageCircleMm),
      );
      break;
    }
    case "mount": {
      const mountPeers = peers.filter((p): p is Extract<CatalogItem, { category: "mount" }> => p.category === "mount");
      const getPayload = (m: Extract<CatalogItem, { category: "mount" }>): number =>
        m.specs.driveType === "harmonic"
          ? (m.specs.harmonicWithCwKg ?? m.specs.harmonicNoCwKg ?? 0)
          : (m.specs.ratedPayloadKg ?? 0);
      const myPayload = getPayload(item);
      if (item.specs.driveType === "harmonic") {
        record("harmonicWithCw", myPayload, mountPeers.map(getPayload));
      } else {
        record("ratedPayload", myPayload, mountPeers.map(getPayload));
      }
      record(
        "headWeight",
        item.specs.mountHeadWeightKg,
        mountPeers.map((p) => p.specs.mountHeadWeightKg),
      );
      break;
    }
    case "camera": {
      const camPeers = peers.filter((p): p is Extract<CatalogItem, { category: "camera" }> => p.category === "camera");
      record(
        "diagonal",
        item.specs.diagonalMm,
        camPeers.map((p) => p.specs.diagonalMm),
      );
      record(
        "pixelSize",
        item.specs.pixelSizeUm,
        camPeers.map((p) => p.specs.pixelSizeUm),
      );
      break;
    }
    case "optical_accessory": {
      const accPeers = peers.filter(
        (p): p is Extract<CatalogItem, { category: "optical_accessory" }> => p.category === "optical_accessory",
      );
      record(
        "opticalLength",
        item.specs.opticalLengthMm,
        accPeers.map((p) => p.specs.opticalLengthMm),
      );
      break;
    }
    case "filter": {
      const filterPeers = peers.filter(
        (p): p is Extract<CatalogItem, { category: "filter" }> => p.category === "filter",
      );
      record(
        "thickness",
        item.specs.thicknessMm,
        filterPeers.map((p) => p.specs.thicknessMm),
      );
      break;
    }
  }

  return result;
}

function buildOpticalHeadline(
  item: CatalogItem,
  categoryLabel: string,
  enumLabels: Readonly<Record<string, string>>,
): {
  readonly headline: string;
  readonly subline: string;
  readonly sidebarHero: string;
  readonly sidebarHeroSub: string;
} {
  const el = (key: string, fallback: string): string => enumLabels[key] ?? fallback;

  switch (item.category) {
    case "smart_telescope": {
      const s = item.specs;
      return {
        headline: categoryLabel,
        subline: `${roundTo(s.apertureMm, 0)} mm · ${formatFocalRatio(s.focalRatio)} · ${formatFovDimensions(s.nativeFovWdeg, s.nativeFovHdeg, 1)} · ${roundTo(s.totalWeightKg, 2)} kg`,
        sidebarHero: `${roundTo(s.apertureMm, 0)} mm`,
        sidebarHeroSub: `${formatFocalRatio(s.focalRatio)} · ${s.sensorName}`,
      };
    }
    case "ota": {
      const s = item.specs;
      const design = el(`design.${s.opticalDesign}`, s.opticalDesign);
      return {
        headline: design,
        subline: `${roundTo(s.apertureMm, 0)} mm · ${roundTo(s.focalLengthMm, 0)} mm (${formatFocalRatio(s.focalRatio)}) · ${roundTo(s.imageCircleMm, 0)} mm IC`,
        sidebarHero: `${roundTo(s.apertureMm, 0)} mm`,
        sidebarHeroSub: `${roundTo(s.focalLengthMm, 0)} mm · ${formatFocalRatio(s.focalRatio)}`,
      };
    }
    case "mount": {
      const s = item.specs;
      const drive = el(`driveType.${s.driveType}`, s.driveType);
      const payload =
        s.driveType === "harmonic" ? (s.harmonicWithCwKg ?? s.harmonicNoCwKg ?? 0) : (s.ratedPayloadKg ?? 0);
      return {
        headline: drive,
        subline: `${roundTo(payload, 1)} kg max payload · ${roundTo(s.mountHeadWeightKg, 1)} kg head`,
        sidebarHero: `${roundTo(payload, 1)} kg`,
        sidebarHeroSub: drive,
      };
    }
    case "camera": {
      const s = item.specs;
      const camType = el(`cameraType.${s.cameraType}`, s.cameraType);
      const color = el(`colorType.${s.colorType}`, s.colorType);
      return {
        headline: `${camType} · ${color}`,
        subline: `${s.sensorName} · ${roundTo(s.pixelSizeUm, 2).toFixed(2)} μm · ${roundTo(s.flangeDistanceMm, 1)} mm flange`,
        sidebarHero: s.sensorName,
        sidebarHeroSub: `${roundTo(s.diagonalMm, 1)} mm · ${roundTo(s.pixelSizeUm, 2).toFixed(2)} μm`,
      };
    }
    case "optical_accessory": {
      const s = item.specs;
      const accType = el(`accessoryType.${s.accessoryType}`, s.accessoryType);
      return {
        headline: accType,
        subline:
          s.magnificationFactor !== undefined && s.magnificationFactor !== null
            ? `${roundTo(s.magnificationFactor, 2)}× · ${roundTo(s.opticalLengthMm, 1)} mm optical length`
            : `${roundTo(s.opticalLengthMm, 1)} mm optical length`,
        sidebarHero: `${roundTo(s.opticalLengthMm, 1)} mm`,
        sidebarHeroSub: accType,
      };
    }
    case "filter": {
      const s = item.specs;
      const filterType = el(`filterType.${s.filterType}`, s.filterType);
      const shiftMm = s.thicknessMm * (1 - 1 / s.refractiveIndex);
      return {
        headline: filterType,
        subline: `${el(`filterSize.${s.sizeSpec}`, s.sizeSpec)} · ${roundTo(s.thicknessMm, 2)} mm glass · +${formatMillimetersExact(shiftMm, 2)}`,
        sidebarHero: `${roundTo(s.thicknessMm, 2)} mm`,
        sidebarHeroSub: `+${formatMillimetersExact(shiftMm, 2)} shift`,
      };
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
          : [{ label: t("common.weight"), value: item.weightKg ? `${roundTo(item.weightKg, 2)} kg` : "—" }]),
        { label: t("spec.rearPort"), value: item.specs.rearPortId.replace(/_/g, " ").toUpperCase() },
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
      const rigQuery = encodeRigShareParams({ ...DEFAULT_RIG_BUILDER_STATE, otaSlug: item.slug });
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
      const rigQuery = encodeRigShareParams({ ...DEFAULT_RIG_BUILDER_STATE, cameraSlug: item.slug });
      return { fovHref: `${fovBase}?${fovQuery}`, rigHref: `${rigBase}?${rigQuery}` };
    }
    case "mount": {
      const rigQuery = encodeRigShareParams({ ...DEFAULT_RIG_BUILDER_STATE, mountSlug: item.slug });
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
      const rigQuery = encodeRigShareParams({ ...DEFAULT_RIG_BUILDER_STATE, filterSlugs: [item.slug] });
      return { fovHref: null, rigHref: `${rigBase}?${rigQuery}` };
    }
  }
}

function selectBomAccessories(item: CatalogItem): readonly CatalogItem[] {
  const chosen: CatalogItem[] = [];
  const seen = new Set<string>([item.slug]);

  const tryPushSlug = (slug: string): void => {
    if (seen.has(slug) || chosen.length >= 4) return;
    const candidate = getItemBySlug(slug);
    if (candidate !== undefined && candidate.lifecycleStatus === "active") {
      seen.add(slug);
      chosen.push(candidate);
    }
  };

  if (item.category === "ota") {
    for (const reducerSlug of item.specs.conditionalReducerSlugs) tryPushSlug(reducerSlug);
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
    if (port !== undefined) ports[id] = port;
  };
  if (item.category === "ota") register(item.specs.rearPortId);
  else if (item.category === "camera") register(item.specs.frontPortId);
  else if (item.category === "optical_accessory") {
    register(item.specs.frontPortId);
    register(item.specs.rearPortId);
  }
  return ports;
}

export function GearDetailView({ item, locale }: GearDetailViewProps) {
  const translator = getTranslator(locale);
  const { t } = translator;
  const extra = DETAIL_EXTRA_COPY[locale];

  const brand = getBrandById(item.brandId);
  const brandName = brand?.name ?? item.brandId;
  const brandItemsCount = brand ? getItemsByBrandSlug(brand.slug).length : 0;
  const retailersConfig = getRetailersConfig();
  const editorial = getEditorial(locale);

  const isLegacy =
    isLegacyOrClosed(item.lifecycleStatus) || (brand !== undefined && isLegacyOrClosed(brand.lifecycleStatus));
  const isCommercialBlocked = isLegacy || item.lifecycleStatus === "discontinued";
  const clientRetailersConfig = isCommercialBlocked ? undefined : retailersConfig;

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
  const percentilesByKey = computePercentilesByKey(item, categoryPeers, t);
  const factSentence = buildItemFactSentence(item, brandName, locale);
  const enumLabels = buildEnumLabels(translator);
  const segment = getGearCategorySegment(item.category);
  const categoryHref = getCategoryPath(item.category, locale);
  const categoryLabel = t(CATEGORY_NAV_KEYS[item.category]);
  const detailPathname = `/gear/${segment}/${item.slug}`;

  const opticalHeadline = buildOpticalHeadline(item, categoryLabel, enumLabels);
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
  const verifiedDate = item.provenance.verifiedAt.slice(0, 10);

  return (
    <div className="container-wiki py-6 md:py-8">
      <JsonLd data={[breadcrumbJsonLd, productJsonLd]} />

      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="mb-3 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
        <Link href={localizePath(locale, "/")} className="transition-colors hover:text-foreground">
          {t("nav.home")}
        </Link>
        <span aria-hidden="true">/</span>
        <Link href={categoryHref} className="transition-colors hover:text-foreground">
          {categoryLabel}
        </Link>
        {brand !== undefined ? (
          <>
            <span aria-hidden="true">/</span>
            <Link href={getBrandPath(brand.slug, locale)} className="transition-colors hover:text-foreground">
              {brand.name}
            </Link>
          </>
        ) : null}
        <span aria-hidden="true">/</span>
        <span className="truncate font-medium text-foreground">{item.name}</span>
      </nav>

      {/* Title Row (grinderwiki product-desktop.png: 28px H1 + subtle non-active status + Share & Compare right) */}
      <header className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <h1 className="min-w-0 text-2xl leading-tight font-semibold tracking-[-0.015em] text-foreground sm:text-[28px]">
            {item.name}
          </h1>
          {isLegacy ? (
            <StatusPill tone="legacy" size="sm">
              {t(`lifecycle.${item.lifecycleStatus}`)}
            </StatusPill>
          ) : item.lifecycleStatus === "discontinued" ? (
            <StatusPill tone="caution" size="sm">
              {t("lifecycle.discontinued")}
            </StatusPill>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <ShareCopyButton shareLabel={t("common.share")} copiedLabel={t("common.copied")} />
          <Link
            href={getComparePath([item.slug], locale)}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-muted"
          >
            <PlusIcon className="size-4" aria-hidden="true" />
            <span className="underline underline-offset-2">{extra.compareShort}</span>
          </Link>
        </div>
      </header>

      {/* Full-Width Hero Product Photo Stage + "View photo" Lightbox */}
      <div className="mb-8">
        <PhotoLightbox
          image={item.image}
          alt={`${brandName} ${item.name}`}
          fallbackCategory={item.category}
          viewPhotoLabel={extra.viewPhoto}
          closeLabel={t("common.close")}
        />
      </div>

      {/* Legacy / Discontinued Dashed Banner (preserves main section.border-dashed for screenshot.mjs) */}
      {isLegacy || item.lifecycleStatus === "discontinued" ? (
        <div className="mb-8">
          <LegacyBanner
            item={item}
            brand={brand}
            replacementItems={replacementItems}
            replacementBrand={replacementBrand}
            locale={locale}
            translator={translator}
          />
        </div>
      ) : null}

      {/* Main 2-Column Layout: Left Encyclopedia Content + Right 360px Sticky Card */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* Left Column */}
        <div className="flex min-w-0 flex-col gap-7">
          {/* Optical Summary Line */}
          <div className="border-b border-border pb-6">
            <h2 className="text-xl leading-7 font-semibold tracking-tight text-foreground sm:text-[22px]">
              {opticalHeadline.headline}
            </h2>
            <p className="mt-1 text-[15px] leading-6 text-muted-foreground tabular-nums">{opticalHeadline.subline}</p>
          </div>

          {/* Made by <Brand> Row (grinderwiki host-row pattern with 40px BrandAvatar) */}
          {brand !== undefined ? (
            <div className="flex items-center gap-4 border-b border-border pb-6">
              <BrandAvatar name={brand.name} icon={brand.icon} className="size-10" />
              <div className="min-w-0 flex-1">
                <p className="text-[15px] leading-5 font-medium text-foreground">
                  {extra.madeBy}{" "}
                  <Link
                    href={getBrandPath(brand.slug, locale)}
                    className="underline decoration-foreground/40 underline-offset-2 hover:decoration-foreground"
                  >
                    {brand.name}
                  </Link>
                </p>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-sm text-muted-foreground">
                  <Link
                    href={getCountryPath(brand.countryCode, locale)}
                    className="hover:text-foreground hover:underline"
                  >
                    {t(`country.${brand.countryCode}`)}
                  </Link>
                  <span aria-hidden="true">·</span>
                  <span>{t("summary.itemCount", { count: brandItemsCount })}</span>
                  {!isLegacy && (item.officialUrl ?? brand.websiteUrl) ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <a
                        href={item.officialUrl ?? brand.websiteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 underline underline-offset-2 hover:text-foreground"
                      >
                        <span>{formatHost(item.officialUrl ?? brand.websiteUrl ?? "")}</span>
                        <ExternalLinkIcon className="size-3 shrink-0" aria-hidden="true" />
                      </a>
                    </>
                  ) : null}
                </p>
              </div>
            </div>
          ) : null}

          {/* Fact Sentence + Verification Date */}
          <div className="flex flex-col gap-3 border-b border-border pb-6">
            <p className="text-base leading-7 text-foreground">{factSentence}</p>
            {item.notes !== undefined && item.notes !== "" ? (
              <p className="text-sm leading-6 text-muted-foreground">{item.notes}</p>
            ) : null}
            <div className="flex flex-wrap items-center gap-2 pt-1 text-sm text-muted-foreground">
              <span>{t("common.verifiedAt", { date: verifiedDate })}</span>
              <ProvenanceBadge provenance={item.provenance} labels={provenanceLabels} />
            </div>
          </div>

          {/* Grouped 2-Column Spec Table with inline 40x4px Percentile Tracks */}
          <SpecTable item={item} portsById={portsById} labels={specTableLabels} percentilesByKey={percentilesByKey} />

          {/* Related Backfocus Recipes */}
          {relatedBackfocus.length > 0 ? (
            <section className="flex flex-col gap-3 border-t border-border pt-6">
              <h2 className="text-xl leading-7 font-semibold tracking-tight text-foreground">
                {t("home.curatedBackfocusHeading")}
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {relatedBackfocus.map((combo) => (
                  <Link
                    key={combo.slug}
                    href={getBackfocusPath(combo.slug, locale)}
                    className="group flex min-w-0 flex-col justify-between gap-1.5 rounded-xl border border-border bg-card p-4 transition-colors hover:border-foreground/50"
                  >
                    <span className="line-clamp-2 text-sm font-medium text-foreground group-hover:underline">
                      {combo.title}
                    </span>
                    <span className="line-clamp-2 text-xs leading-5 text-muted-foreground">{combo.summary}</span>
                  </Link>
                ))}
              </div>
            </section>
          ) : null}

          {/* Related Comparisons & Similar Models */}
          {relatedVs.length > 0 || similarItems.length > 0 ? (
            <section className="flex flex-col gap-4 border-t border-border pt-6">
              <h2 className="text-xl leading-7 font-semibold tracking-tight text-foreground">
                {t("compare.curatedPairsHeading")}
              </h2>

              {relatedVs.length > 0 ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {relatedVs.map((pair) => (
                    <Link
                      key={pair.slug}
                      href={getVsPath(pair.slug, locale)}
                      className="group flex min-w-0 flex-col justify-between gap-1.5 rounded-xl border border-border bg-card p-4 transition-colors hover:border-foreground/50"
                    >
                      <span className="line-clamp-2 text-sm font-medium text-foreground group-hover:underline">
                        {pair.title}
                      </span>
                      <span className="line-clamp-2 text-xs leading-5 text-muted-foreground">{pair.verdict}</span>
                    </Link>
                  ))}
                </div>
              ) : null}

              {similarItems.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {similarItems.map((peer) => (
                    <Link
                      key={peer.slug}
                      href={getComparePath([item.slug, peer.slug], locale)}
                      className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-full border border-input bg-card px-3.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-foreground"
                    >
                      <span className="truncate">{t("compare.vsTitle", { left: item.name, right: peer.name })}</span>
                      <ArrowRightIcon className="size-3 shrink-0 text-muted-foreground" aria-hidden="true" />
                    </Link>
                  ))}
                </div>
              ) : null}
            </section>
          ) : null}
        </div>

        {/* Right Column (360px sticky Airbnb/grinderwiki spec & action rail) */}
        <aside className="flex min-w-0 flex-col gap-5 lg:sticky lg:top-[96px] lg:self-start">
          {/* Floating Core Specs + Workbench Launcher Card */}
          <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 shadow-float">
            <div className="flex items-baseline gap-2">
              <span className="text-[22px] leading-7 font-semibold text-foreground tabular-nums">
                {opticalHeadline.sidebarHero}
              </span>
              <span className="truncate text-sm text-muted-foreground">{opticalHeadline.sidebarHeroSub}</span>
            </div>

            {/* 2x2 Fine-Bordered Spec Grid (grinderwiki product-desktop.png exact pattern) */}
            <dl className="grid grid-cols-2 overflow-hidden rounded-xl border border-input">
              {quickSummaryMetrics.slice(0, 4).map((metric, idx) => (
                <div
                  key={metric.label}
                  className={
                    idx === 0
                      ? "flex min-w-0 flex-col gap-0.5 border-r border-b border-input px-3 py-2.5"
                      : idx === 1
                        ? "flex min-w-0 flex-col gap-0.5 border-b border-input px-3 py-2.5"
                        : idx === 2
                          ? "flex min-w-0 flex-col gap-0.5 border-r border-input px-3 py-2.5"
                          : "flex min-w-0 flex-col gap-0.5 px-3 py-2.5"
                  }
                >
                  <dt className="truncate text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                    {metric.label}
                  </dt>
                  <dd className="truncate text-sm leading-5 font-medium text-foreground tabular-nums">
                    {metric.value}
                  </dd>
                </div>
              ))}
            </dl>

            <div className="flex flex-col gap-2">
              {fovHref !== null ? (
                <Button
                  asChild
                  variant="brand"
                  size="lg"
                  className="h-11 w-full justify-between rounded-xl font-semibold"
                >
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
                  className="h-11 w-full justify-between rounded-xl font-semibold"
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

              <Button asChild variant="outline" size="default" className="h-10 w-full justify-between rounded-xl">
                <Link href={getComparePath([item.slug], locale)}>
                  <span className="flex items-center gap-2 truncate">
                    <ScaleIcon className="size-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{t("common.compareNow")}</span>
                  </span>
                  <ArrowRightIcon className="size-4 shrink-0" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </div>

          {/* Regional Buy Card (full store names, zero truncation; zero sponsored or retailersConfig on legacy/discontinued) */}
          <RegionalBuyCard
            item={item}
            brand={brand}
            retailersConfig={clientRetailersConfig}
            replacementItems={replacementEntries}
            categoryHref={categoryHref}
            locale={locale}
            labels={buyCardLabels}
          />

          {/* Essential BOM Optical Accessories */}
          <BomAccessoryCard
            item={item}
            brand={brand}
            retailersConfig={clientRetailersConfig}
            accessories={bomEntries}
            locale={locale}
            labels={bomCardLabels}
          />
        </aside>
      </div>
    </div>
  );
}
