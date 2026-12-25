import type { Metadata } from "next";
import { buildEnumLabels, type GearCardLabels } from "@/components/catalog";
import { JsonLd } from "@/components/shell";
import {
  GearDirectoryClient,
  type DirectoryBrandOption,
  type DirectoryItemEntry,
  type DirectorySiblingNav,
  type GearDirectoryLabels,
} from "@/features/gear-directory";
import {
  getAllBrands,
  getGearPath,
  getInterfacePortById,
  getItemsByCategory,
  getTranslator,
  localizePath,
} from "@/lib/data";
import { buildBreadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";
import type { CatalogItem, DirectoryCategorySegment, EquipmentCategory, Locale } from "@/lib/types";

export interface DirectoryViewProps {
  readonly segment: DirectoryCategorySegment;
  readonly locale: Locale;
}

interface DirectoryMetaSpec {
  readonly titleKey: string;
  readonly descKey: string;
  readonly navKey: string;
  readonly categories: readonly EquipmentCategory[];
}

const DIRECTORY_META_SPECS: Readonly<Record<DirectoryCategorySegment, DirectoryMetaSpec>> = {
  "smart-telescopes": {
    titleKey: "catalog.smartTelescopesTitle",
    descKey: "catalog.smartTelescopesDesc",
    navKey: "nav.smartTelescopes",
    categories: ["smart_telescope"],
  },
  telescopes: {
    titleKey: "catalog.telescopesTitle",
    descKey: "catalog.telescopesDesc",
    navKey: "nav.telescopes",
    categories: ["ota"],
  },
  mounts: {
    titleKey: "catalog.mountsTitle",
    descKey: "catalog.mountsDesc",
    navKey: "nav.mounts",
    categories: ["mount"],
  },
  cameras: {
    titleKey: "catalog.camerasTitle",
    descKey: "catalog.camerasDesc",
    navKey: "nav.cameras",
    categories: ["camera"],
  },
  accessories: {
    titleKey: "catalog.accessoriesTitle",
    descKey: "catalog.accessoriesDesc",
    navKey: "nav.accessories",
    categories: ["optical_accessory", "filter"],
  },
};

const ALL_DIRECTORY_SEGMENTS: readonly DirectoryCategorySegment[] = [
  "smart-telescopes",
  "telescopes",
  "mounts",
  "cameras",
  "accessories",
];

const EXTRA_DIR_LABELS: Readonly<
  Record<
    Locale,
    {
      readonly opticalAccessories: string;
      readonly filters: string;
      readonly showItemsTemplate: string;
      readonly cardView: string;
      readonly tableView: string;
      readonly tableModel: string;
      readonly ariaViewMode: string;
      readonly focalRatioCol: string;
      readonly keySpecCol: string;
    }
  >
> = {
  en: {
    opticalAccessories: "Optical Accessories",
    filters: "Filters",
    showItemsTemplate: "Show {count} items",
    cardView: "Card view",
    tableView: "Table view",
    tableModel: "Model",
    ariaViewMode: "Display view mode",
    focalRatioCol: "Focal Ratio",
    keySpecCol: "Key Spec",
  },
  de: {
    opticalAccessories: "Optisches Zubehör",
    filters: "Filter",
    showItemsTemplate: "{count} Modelle anzeigen",
    cardView: "Kartenansicht",
    tableView: "Tabellenansicht",
    tableModel: "Modell",
    ariaViewMode: "Ansichtsmodus",
    focalRatioCol: "Öffnungsverhältnis",
    keySpecCol: "Kerndaten",
  },
  fr: {
    opticalAccessories: "Accessoires optiques",
    filters: "Filtres",
    showItemsTemplate: "Afficher {count} modèles",
    cardView: "Vue cartes",
    tableView: "Vue tableau",
    tableModel: "Modèle",
    ariaViewMode: "Mode d'affichage",
    focalRatioCol: "Rapport f/D",
    keySpecCol: "Spécification clé",
  },
  es: {
    opticalAccessories: "Accesorios ópticos",
    filters: "Filtros",
    showItemsTemplate: "Mostrar {count} modelos",
    cardView: "Vista tarjetas",
    tableView: "Vista tabla",
    tableModel: "Modelo",
    ariaViewMode: "Modo de vista",
    focalRatioCol: "Relación focal",
    keySpecCol: "Dato clave",
  },
  ja: {
    opticalAccessories: "光学アクセサリー",
    filters: "フィルター",
    showItemsTemplate: "{count}件を表示",
    cardView: "カード表示",
    tableView: "テーブル表示",
    tableModel: "モデル",
    ariaViewMode: "表示切替",
    focalRatioCol: "F値",
    keySpecCol: "主要仕様",
  },
  zh: {
    opticalAccessories: "光路配件",
    filters: "天文滤镜",
    showItemsTemplate: "显示 {count} 款",
    cardView: "卡片视图",
    tableView: "表格视图",
    tableModel: "型号",
    ariaViewMode: "切换视图模式",
    focalRatioCol: "焦比",
    keySpecCol: "核心参数",
  },
};

export function buildDirectoryMetadata(segment: DirectoryCategorySegment, locale: Locale): Metadata {
  const translator = getTranslator(locale);
  const { t } = translator;
  const spec = DIRECTORY_META_SPECS[segment];

  return buildPageMetadata({
    locale,
    pathname: `/${segment}`,
    title: t(spec.titleKey),
    description: t(spec.descKey),
  });
}

function buildSearchText(item: CatalogItem, brandName: string): string {
  const tokens: string[] = [brandName, item.name, item.slug, item.category];
  if (item.category === "smart_telescope") {
    tokens.push(item.specs.sensorName, `${String(item.specs.apertureMm)}mm`, `${String(item.specs.focalLengthMm)}mm`);
  } else if (item.category === "ota") {
    tokens.push(
      item.specs.opticalDesign,
      `${String(item.specs.apertureMm)}mm`,
      `${String(item.specs.focalLengthMm)}mm`,
    );
    const rear = getInterfacePortById(item.specs.rearPortId);
    if (rear !== undefined) {
      tokens.push(rear.threadStandard, rear.label);
    }
  } else if (item.category === "mount") {
    tokens.push(item.specs.driveType);
  } else if (item.category === "camera") {
    tokens.push(item.specs.sensorName, item.specs.cameraType, item.specs.colorType);
    const front = getInterfacePortById(item.specs.frontPortId);
    if (front !== undefined) {
      tokens.push(front.threadStandard, front.label);
    }
  } else if (item.category === "optical_accessory") {
    tokens.push(item.specs.accessoryType);
    const front = getInterfacePortById(item.specs.frontPortId);
    const rear = getInterfacePortById(item.specs.rearPortId);
    if (front !== undefined) tokens.push(front.threadStandard);
    if (rear !== undefined) tokens.push(rear.threadStandard);
  } else if (item.category === "filter") {
    tokens.push(item.specs.filterType, item.specs.sizeSpec);
  }
  return tokens.join(" ").toLowerCase();
}

export function DirectoryView({ segment, locale }: DirectoryViewProps) {
  const translator = getTranslator(locale);
  const { t } = translator;
  const spec = DIRECTORY_META_SPECS[segment];
  const allBrands = getAllBrands();
  const brandById = new Map(allBrands.map((b) => [b.id, b]));

  const items: CatalogItem[] = spec.categories.flatMap((category) => getItemsByCategory(category));

  const entries: DirectoryItemEntry[] = items.map((item) => {
    const brandName = brandById.get(item.brandId)?.name ?? item.brandId;
    return {
      item,
      brandName,
      href: getGearPath(item, locale),
      searchText: buildSearchText(item, brandName),
    };
  });

  const brandIdSet = new Set(items.map((item) => item.brandId));
  const brands: DirectoryBrandOption[] = allBrands
    .filter((brand) => brandIdSet.has(brand.id))
    .map((brand) => ({ id: brand.id, name: brand.name }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const siblings: DirectorySiblingNav[] = ALL_DIRECTORY_SEGMENTS.map((seg) => ({
    segment: seg,
    label: t(DIRECTORY_META_SPECS[seg].navKey),
    href: localizePath(locale, `/${seg}`),
  }));

  const enumLabels = buildEnumLabels(translator);
  const extraDir = EXTRA_DIR_LABELS[locale];

  const cardLabels: GearCardLabels = {
    viewDetails: t("common.viewDetails"),
    addToCompare: t("catalog.addToCompare"),
    removeFromCompare: t("catalog.removeFromCompare"),
    maxCompareReached: t("catalog.maxCompareReached"),
    lifecycleLabels: {
      active: t("lifecycle.active"),
      discontinued: t("lifecycle.discontinued"),
      bankrupt_legacy: t("lifecycle.bankrupt_legacy"),
      closed_acquired: t("lifecycle.closed_acquired"),
    },
    metricLabels: {
      aperture: t("spec.aperture"),
      focalLength: t("spec.focalLength"),
      nativeFov: t("spec.nativeFov"),
      weight: t("common.weight"),
      imageCircle: t("spec.imageCircle"),
      driveType: t("spec.driveType"),
      payload: t("catalog.sortPayload"),
      headWeight: t("spec.headWeight"),
      sensor: t("spec.sensorName"),
      pixelSize: t("spec.pixelSize"),
      flange: t("spec.flangeDistance"),
      type: t("catalog.filterAccessoryType"),
      opticalLength: t("spec.opticalLength"),
      factor: t("spec.magnification"),
      size: t("spec.sizeSpec"),
      thickness: t("spec.thickness"),
      filterOffset: t("rig.filterOffsetLabel"),
    },
    enumLabels,
  };

  const directoryLabels: GearDirectoryLabels = {
    title: t(spec.titleKey),
    description: t(spec.descKey),
    searchPlaceholder: t("nav.searchPlaceholder"),
    searchClear: t("nav.searchClear"),
    allOption: t("common.all"),
    filtersButton: t("common.filters"),
    showItemsTemplate: extraDir.showItemsTemplate,
    cardViewLabel: extraDir.cardView,
    tableViewLabel: extraDir.tableView,
    tableModelHeader: translator.has("catalog.tableModel") ? t("catalog.tableModel") : extraDir.tableModel,
    tableTypeHeader:
      segment === "smart-telescopes"
        ? translator.has("catalog.categoryTypeColumn.smart_telescope")
          ? t("catalog.categoryTypeColumn.smart_telescope")
          : extraDir.focalRatioCol
        : segment === "telescopes"
          ? translator.has("catalog.categoryTypeColumn.ota")
            ? t("catalog.categoryTypeColumn.ota")
            : t("catalog.filterOpticalDesign")
          : segment === "mounts"
            ? translator.has("catalog.categoryTypeColumn.mount")
              ? t("catalog.categoryTypeColumn.mount")
              : t("catalog.filterDriveType")
            : segment === "cameras"
              ? translator.has("catalog.categoryTypeColumn.camera")
                ? t("catalog.categoryTypeColumn.camera")
                : t("catalog.filterCameraType")
              : translator.has("catalog.categoryTypeColumn.optical_accessory")
                ? t("catalog.categoryTypeColumn.optical_accessory")
                : t("catalog.filterAccessoryType"),
    tableKeySpecHeader: extraDir.keySpecCol,
    ariaViewMode: extraDir.ariaViewMode,
    filterBrand: t("catalog.filterBrand"),
    filterOpticalDesign: t("catalog.filterOpticalDesign"),
    filterDriveType: t("catalog.filterDriveType"),
    filterCameraType: t("catalog.filterCameraType"),
    filterColorType: t("catalog.filterColorType"),
    filterAccessoryType: t("catalog.filterAccessoryType"),
    filterFilterType: t("catalog.filterFilterType"),
    filterPrice: t("common.price"),
    filterFocalLength: t("spec.focalLength"),
    filterMosaicOnly: t("fov.mosaic2x2"),
    filterEqOnly: t("spec.eqMode"),
    accessoriesKindAll: t("common.all"),
    accessoriesKindOptical: extraDir.opticalAccessories,
    accessoriesKindFilter: extraDir.filters,
    sortBy: t("common.sortBy"),
    sortName: t("catalog.sortName"),
    sortPriceAsc: t("catalog.sortPriceAsc"),
    sortPriceDesc: t("catalog.sortPriceDesc"),
    sortFocalLength: t("catalog.sortFocalLength"),
    sortAperture: t("catalog.sortAperture"),
    sortWeight: t("catalog.sortWeight"),
    sortPayload: t("catalog.sortPayload"),
    includeLegacy: t("common.includeLegacy"),
    includeDiscontinued: t("common.includeDiscontinued"),
    clearFilters: t("common.clearFilters"),
    resetFilters: t("common.relaxFilters"),
    noMatches: t("common.noMatches"),
    matchesZero: t("common.matches", { count: 0 }),
    matchesOne: t("common.matches", { count: 1 }),
    matchesOtherTemplate: t("common.matches", { count: 999 }).replace("999", "{count}"),
    compareNow: t("common.compareNow"),
    selectItemsHint: t("compare.selectItemsHint"),
    maxCompareReached: t("catalog.maxCompareReached"),
    closeLabel: t("common.close"),
    enumLabels,
    card: cardLabels,
  };

  const breadcrumbJsonLd = buildBreadcrumbJsonLd(
    [
      { name: t("nav.home"), pathname: "/" },
      { name: t(spec.titleKey), pathname: `/${segment}` },
    ],
    locale,
  );

  return (
    <>
      <JsonLd data={breadcrumbJsonLd} />
      <GearDirectoryClient
        segment={segment}
        locale={locale}
        siblings={siblings}
        entries={entries}
        brands={brands}
        labels={directoryLabels}
      />
    </>
  );
}
