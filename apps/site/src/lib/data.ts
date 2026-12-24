import { filterActiveCatalogItems, isLegacyOrClosed } from "@astrogear/catalog";
import catalogCoreData from "@/generated/catalog-core.json";
import editorialDe from "@/generated/editorial-de.json";
import editorialEn from "@/generated/editorial-en.json";
import editorialEs from "@/generated/editorial-es.json";
import editorialFr from "@/generated/editorial-fr.json";
import editorialJa from "@/generated/editorial-ja.json";
import editorialZh from "@/generated/editorial-zh.json";
import i18nDe from "@/generated/i18n-de.json";
import i18nEn from "@/generated/i18n-en.json";
import i18nEs from "@/generated/i18n-es.json";
import i18nFr from "@/generated/i18n-fr.json";
import i18nJa from "@/generated/i18n-ja.json";
import i18nZh from "@/generated/i18n-zh.json";
import { DEFAULT_LOCALE, createTranslator, localizePath } from "./i18n";
import type { SiteTranslator } from "./i18n";
import type {
  Brand,
  CatalogCoreBundle,
  CatalogFilterOptions,
  CatalogItem,
  DirectoryCategorySegment,
  EditorialBundle,
  EquipmentCategory,
  GearCategorySegment,
  InterfacePort,
  Locale,
  MessageCatalog,
  OpenDataSummary,
  OpticalRuleOverride,
  QuickSearchBrandEntry,
  QuickSearchIndex,
  QuickSearchItemEntry,
  RetailersConfig,
  SiteConfig,
} from "./types";

const I18N_BY_LOCALE: Readonly<Record<Locale, MessageCatalog>> = {
  en: i18nEn,
  de: i18nDe,
  fr: i18nFr,
  es: i18nEs,
  ja: i18nJa,
  zh: i18nZh,
};

const EDITORIAL_BY_LOCALE: Readonly<Record<Locale, EditorialBundle>> = {
  en: editorialEn,
  de: editorialDe,
  fr: editorialFr,
  es: editorialEs,
  ja: editorialJa,
  zh: editorialZh,
};

export const GEAR_CATEGORY_SEGMENTS: Readonly<Record<EquipmentCategory, GearCategorySegment>> = {
  smart_telescope: "smart-telescopes",
  ota: "telescopes",
  mount: "mounts",
  camera: "cameras",
  optical_accessory: "accessories",
  filter: "filters",
};

export const DIRECTORY_CATEGORY_SEGMENTS: Readonly<Record<EquipmentCategory, DirectoryCategorySegment>> = {
  smart_telescope: "smart-telescopes",
  ota: "telescopes",
  mount: "mounts",
  camera: "cameras",
  optical_accessory: "accessories",
  filter: "accessories",
};

const SEGMENT_TO_CATEGORY: Readonly<Record<GearCategorySegment, EquipmentCategory>> = {
  "smart-telescopes": "smart_telescope",
  telescopes: "ota",
  mounts: "mount",
  cameras: "camera",
  accessories: "optical_accessory",
  filters: "filter",
};

const translatorCache = new Map<Locale, SiteTranslator>();
const quickSearchCache = new Map<Locale, QuickSearchIndex>();

let brandByIdMap: Map<string, Brand> | null = null;
let brandBySlugMap: Map<string, Brand> | null = null;
let itemBySlugMap: Map<string, CatalogItem> | null = null;
let itemByIdMap: Map<string, CatalogItem> | null = null;
let portByIdMap: Map<string, InterfacePort> | null = null;

function ensureMaps(): void {
  if (brandByIdMap !== null) {
    return;
  }
  brandByIdMap = new Map(catalogCoreData.brands.map((brand) => [brand.id, brand]));
  brandBySlugMap = new Map(catalogCoreData.brands.map((brand) => [brand.slug, brand]));
  itemBySlugMap = new Map(catalogCoreData.items.map((item) => [item.slug, item]));
  itemByIdMap = new Map(catalogCoreData.items.map((item) => [item.id, item]));
  portByIdMap = new Map(catalogCoreData.interfacePorts.map((port) => [port.id, port]));
}

export function getCatalogCore(): CatalogCoreBundle {
  return catalogCoreData;
}

export function getSiteConfig(): SiteConfig {
  return catalogCoreData.site;
}

export function getRetailersConfig(): RetailersConfig {
  return catalogCoreData.retailers;
}

export function getOpenDataSummary(): OpenDataSummary {
  return catalogCoreData.openDataSummary;
}

export function getMessages(locale: Locale = DEFAULT_LOCALE): MessageCatalog {
  return I18N_BY_LOCALE[locale];
}

export function getTranslator(locale: Locale = DEFAULT_LOCALE): SiteTranslator {
  const cached = translatorCache.get(locale);
  if (cached !== undefined) {
    return cached;
  }
  const translator = createTranslator(locale, getMessages(locale));
  translatorCache.set(locale, translator);
  return translator;
}

export function getEditorial(locale: Locale = DEFAULT_LOCALE): EditorialBundle {
  return EDITORIAL_BY_LOCALE[locale];
}

export function getAllBrands(): readonly Brand[] {
  return catalogCoreData.brands;
}

export function getBrandById(id: string): Brand | undefined {
  ensureMaps();
  return brandByIdMap?.get(id);
}

export function getBrandBySlug(slug: string): Brand | undefined {
  ensureMaps();
  return brandBySlugMap?.get(slug);
}

export function getBrandsByCountry(countryCode: string): Brand[] {
  const upper = countryCode.toUpperCase();
  return catalogCoreData.brands.filter((brand) => brand.countryCode.toUpperCase() === upper);
}

export function getAvailableCountryCodes(): string[] {
  const seen = new Set<string>();
  for (const brand of catalogCoreData.brands) {
    seen.add(brand.countryCode.toUpperCase());
  }
  return Array.from(seen).sort();
}

export function getAllItems(options?: CatalogFilterOptions): readonly CatalogItem[] {
  if (options === undefined) {
    return catalogCoreData.items;
  }
  return filterActiveCatalogItems(catalogCoreData.items, options);
}

export function getActiveItems(): CatalogItem[] {
  return filterActiveCatalogItems(catalogCoreData.items, {
    includeDiscontinued: false,
    includeLegacy: false,
  });
}

export function getItemBySlug(slug: string): CatalogItem | undefined {
  ensureMaps();
  return itemBySlugMap?.get(slug);
}

export function getItemById(id: string): CatalogItem | undefined {
  ensureMaps();
  return itemByIdMap?.get(id);
}

export function getItemsByCategory(category: EquipmentCategory, options?: CatalogFilterOptions): CatalogItem[] {
  const filtered = catalogCoreData.items.filter((item) => item.category === category);
  if (options === undefined) {
    return filtered;
  }
  return filterActiveCatalogItems(filtered, options);
}

export function getItemsByBrandSlug(brandSlug: string, options?: CatalogFilterOptions): CatalogItem[] {
  const brand = getBrandBySlug(brandSlug);
  if (brand === undefined) {
    return [];
  }
  const filtered = catalogCoreData.items.filter((item) => item.brandId === brand.id);
  if (options === undefined) {
    return filtered;
  }
  return filterActiveCatalogItems(filtered, options);
}

export function getSimilarItems(item: CatalogItem, limit = 4): CatalogItem[] {
  const candidates = getItemsByCategory(item.category, {
    includeDiscontinued: false,
    includeLegacy: false,
  }).filter((candidate) => candidate.slug !== item.slug);

  const targetPrice = item.priceUsd ?? null;
  const sorted = [...candidates].sort((a, b) => {
    const aSameBrand = a.brandId === item.brandId ? 1 : 0;
    const bSameBrand = b.brandId === item.brandId ? 1 : 0;
    if (aSameBrand !== bSameBrand) {
      return aSameBrand - bSameBrand;
    }
    if (targetPrice !== null) {
      const aDiff =
        a.priceUsd !== undefined && a.priceUsd !== null ? Math.abs(a.priceUsd - targetPrice) : Number.MAX_SAFE_INTEGER;
      const bDiff =
        b.priceUsd !== undefined && b.priceUsd !== null ? Math.abs(b.priceUsd - targetPrice) : Number.MAX_SAFE_INTEGER;
      if (aDiff !== bDiff) {
        return aDiff - bDiff;
      }
    }
    return a.name.localeCompare(b.name);
  });

  return sorted.slice(0, limit);
}

export function getAllInterfacePorts(): readonly InterfacePort[] {
  return catalogCoreData.interfacePorts;
}

export function getInterfacePortById(id: string): InterfacePort | undefined {
  ensureMaps();
  return portByIdMap?.get(id);
}

export function getAllRuleOverrides(): readonly OpticalRuleOverride[] {
  return catalogCoreData.ruleOverrides;
}

export function getGearCategorySegment(category: EquipmentCategory): GearCategorySegment {
  return GEAR_CATEGORY_SEGMENTS[category];
}

export function parseGearCategorySegment(segment: string): EquipmentCategory | undefined {
  if (Object.prototype.hasOwnProperty.call(SEGMENT_TO_CATEGORY, segment)) {
    return SEGMENT_TO_CATEGORY[segment as GearCategorySegment];
  }
  return undefined;
}

export function getCategoryPath(category: EquipmentCategory, locale: Locale = DEFAULT_LOCALE): string {
  const segment = DIRECTORY_CATEGORY_SEGMENTS[category];
  return localizePath(locale, `/${segment}`);
}

export function getGearPath(item: Pick<CatalogItem, "category" | "slug">, locale?: Locale): string;
export function getGearPath(category: EquipmentCategory, slug: string, locale?: Locale): string;
export function getGearPath(
  itemOrCategory: Pick<CatalogItem, "category" | "slug"> | EquipmentCategory,
  slugOrLocale?: string,
  maybeLocale?: Locale,
): string {
  if (typeof itemOrCategory === "string") {
    const segment = GEAR_CATEGORY_SEGMENTS[itemOrCategory];
    const slug = slugOrLocale ?? "";
    const locale = maybeLocale ?? DEFAULT_LOCALE;
    return localizePath(locale, `/gear/${segment}/${slug}`);
  }
  const segment = GEAR_CATEGORY_SEGMENTS[itemOrCategory.category];
  const locale = (slugOrLocale as Locale | undefined) ?? DEFAULT_LOCALE;
  return localizePath(locale, `/gear/${segment}/${itemOrCategory.slug}`);
}

export function getBrandPath(slug: string, locale: Locale = DEFAULT_LOCALE): string {
  return localizePath(locale, `/brands/${slug}`);
}

export function getCountryPath(countryCode: string, locale: Locale = DEFAULT_LOCALE): string {
  return localizePath(locale, `/countries/${countryCode.toLowerCase()}`);
}

export function getComparePath(slugs: readonly string[] = [], locale: Locale = DEFAULT_LOCALE): string {
  const base = localizePath(locale, "/compare");
  if (slugs.length === 0) {
    return base;
  }
  const params = new URLSearchParams({ items: slugs.join(",") });
  return `${base}?${params.toString()}`;
}

export function getVsPath(slug: string, locale: Locale = DEFAULT_LOCALE): string {
  return localizePath(locale, `/vs/${slug}`);
}

export function getBackfocusPath(slug: string, locale: Locale = DEFAULT_LOCALE): string {
  return localizePath(locale, `/backfocus/${slug}`);
}

export function getGuidePath(slug: string, locale: Locale = DEFAULT_LOCALE): string {
  return localizePath(locale, `/guides/${slug}`);
}

export function getQuickSearchIndex(locale: Locale = DEFAULT_LOCALE): QuickSearchIndex {
  const cached = quickSearchCache.get(locale);
  if (cached !== undefined) {
    return cached;
  }

  ensureMaps();
  const items: QuickSearchItemEntry[] = catalogCoreData.items.map((item) => {
    const brandName = brandByIdMap?.get(item.brandId)?.name ?? "";
    const portTokens: string[] = [];
    if (item.category === "ota") {
      const port = portByIdMap?.get(item.specs.rearPortId);
      if (port) {
        portTokens.push(port.threadStandard, port.label);
      }
    } else if (item.category === "camera") {
      const port = portByIdMap?.get(item.specs.frontPortId);
      if (port) {
        portTokens.push(port.threadStandard, port.label);
      }
    } else if (item.category === "optical_accessory") {
      const front = portByIdMap?.get(item.specs.frontPortId);
      const rear = portByIdMap?.get(item.specs.rearPortId);
      if (front) {
        portTokens.push(front.threadStandard);
      }
      if (rear) {
        portTokens.push(rear.threadStandard);
      }
    }

    return {
      kind: "item",
      slug: item.slug,
      name: item.name,
      brandName,
      category: item.category,
      href: getGearPath(item, locale),
      isLegacy: isLegacyOrClosed(item.lifecycleStatus),
      searchText: `${brandName} ${item.name} ${item.slug} ${item.category} ${portTokens.join(" ")}`.toLowerCase(),
      ...(item.image !== undefined ? { image: item.image } : {}),
    };
  });

  const brands: QuickSearchBrandEntry[] = catalogCoreData.brands.map((brand) => ({
    kind: "brand",
    slug: brand.slug,
    name: brand.name,
    countryCode: brand.countryCode,
    href: getBrandPath(brand.slug, locale),
    isLegacy: isLegacyOrClosed(brand.lifecycleStatus),
    searchText: `${brand.name} ${brand.slug} ${brand.countryCode}`.toLowerCase(),
    ...(brand.icon !== undefined ? { icon: brand.icon } : {}),
  }));

  const index: QuickSearchIndex = { items, brands };
  quickSearchCache.set(locale, index);
  return index;
}

export { localizePath };
