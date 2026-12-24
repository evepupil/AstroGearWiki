import {
  DEFAULT_LOCALE,
  LOCALE_META,
  SUPPORTED_LOCALES,
  normalizePathname,
  type EquipmentCategory,
  type HreflangAlternate,
  type Locale,
} from "@astrogear/catalog";

export const CATEGORY_DIRECTORY_PATHS: Readonly<Record<EquipmentCategory, string>> = {
  smart_telescope: "/smart-telescopes/",
  ota: "/telescopes/",
  mount: "/mounts/",
  camera: "/cameras/",
  optical_accessory: "/accessories/",
  filter: "/accessories/",
};

export const GEAR_CATEGORY_SEGMENTS: Readonly<Record<EquipmentCategory, string>> = {
  smart_telescope: "smart-telescopes",
  ota: "telescopes",
  mount: "mounts",
  camera: "cameras",
  optical_accessory: "accessories",
  filter: "filters",
};

export const CORE_STATIC_ROUTES: readonly string[] = [
  "/",
  "/fov-simulator/",
  "/rig-builder/",
  "/smart-telescopes/",
  "/telescopes/",
  "/mounts/",
  "/cameras/",
  "/accessories/",
  "/compare/",
  "/brands/",
  "/countries/",
  "/backfocus/",
  "/guides/",
  "/glossary/",
  "/data/",
  "/about/",
  "/contact/",
  "/disclosure/",
  "/disclaimer/",
  "/privacy/",
];

export function ensureTrailingSlash(pathname: string): string {
  const normalized = normalizePathname(pathname);
  return normalized === "/" ? "/" : `${normalized}/`;
}

export function localizeRoutePath(locale: Locale, pathname: string): string {
  const normalized = normalizePathname(pathname);
  if (locale === DEFAULT_LOCALE) {
    return normalized === "/" ? "/" : `${normalized}/`;
  }
  if (normalized === "/") {
    return `/${locale}/`;
  }
  return `/${locale}${normalized}/`;
}

export function buildAbsoluteLocalizedUrl(siteOrigin: string, locale: Locale, pathname: string): string {
  const cleanOrigin = siteOrigin.replace(/\/+$/, "");
  return `${cleanOrigin}${localizeRoutePath(locale, pathname)}`;
}

export function buildTrailingHreflangAlternates(
  siteOrigin: string,
  pathname: string,
  locales: readonly Locale[] = SUPPORTED_LOCALES,
): HreflangAlternate[] {
  const links: HreflangAlternate[] = locales.map((locale) => ({
    hreflang: LOCALE_META[locale].hreflang,
    href: buildAbsoluteLocalizedUrl(siteOrigin, locale, pathname),
  }));
  links.push({
    hreflang: "x-default",
    href: buildAbsoluteLocalizedUrl(siteOrigin, DEFAULT_LOCALE, pathname),
  });
  return links;
}

export function getGearDetailPath(category: EquipmentCategory, slug: string): string {
  return `/gear/${GEAR_CATEGORY_SEGMENTS[category]}/${slug}/`;
}

export function getBrandPath(brandSlug: string): string {
  return `/brands/${brandSlug}/`;
}

export function getCountryPath(countryCode: string): string {
  return `/countries/${countryCode.toLowerCase()}/`;
}

export function getCuratedVsPath(pairSlug: string): string {
  return `/vs/${pairSlug}/`;
}

export function getCuratedBackfocusPath(comboSlug: string): string {
  return `/backfocus/${comboSlug}/`;
}

export function getGuidePath(guideSlug: string): string {
  return `/guides/${guideSlug}/`;
}
