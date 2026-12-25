import { DEFAULT_LOCALE, buildLocalePath, isSupportedLocale, normalizePathname } from "@astrogear/catalog/runtime";
import type { CatalogItem, DirectoryCategorySegment, EquipmentCategory, GearCategorySegment, Locale } from "./types";

export function withTrailingSlash(pathname: string): string {
  const normalized = normalizePathname(pathname);
  return normalized === "/" ? "/" : `${normalized}/`;
}

export function localizePath(locale: Locale, pathname: string): string {
  const localized = buildLocalePath(locale, pathname);
  return withTrailingSlash(localized);
}

export function stripLocalePrefix(pathname: string): string {
  const normalized = normalizePathname(pathname);
  if (normalized === "/") {
    return "/";
  }
  const segments = normalized.split("/").filter(Boolean);
  const first = segments[0];
  if (first && isSupportedLocale(first) && first !== DEFAULT_LOCALE) {
    const rest = segments.slice(1);
    return rest.length === 0 ? "/" : `/${rest.join("/")}`;
  }
  return normalized;
}

export function switchLocalePathname(pathname: string, targetLocale: Locale): string {
  const basePath = stripLocalePrefix(pathname);
  return localizePath(targetLocale, basePath);
}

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
