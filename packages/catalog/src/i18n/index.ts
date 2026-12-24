import { IntlMessageFormat } from "intl-messageformat";
import { z } from "zod";
import type { UnitSystem } from "../units/index.js";

export const SUPPORTED_LOCALES = ["en", "de", "fr", "es", "ja", "zh"] as const;
export type Locale = (typeof SUPPORTED_LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";

export const LocaleSchema = z.enum(SUPPORTED_LOCALES);

export const GeoRegionSchema = z.enum(["EU", "NA", "UK", "JP"]);
export type GeoRegion = z.infer<typeof GeoRegionSchema>;

export interface LocaleMeta {
  readonly code: Locale;
  readonly hreflang: string;
  readonly nativeName: string;
  readonly defaultUnitSystem: UnitSystem;
  readonly defaultRegion: GeoRegion;
}

export const LOCALE_META: Readonly<Record<Locale, LocaleMeta>> = {
  en: {
    code: "en",
    hreflang: "en",
    nativeName: "English",
    defaultUnitSystem: "metric",
    defaultRegion: "NA",
  },
  de: {
    code: "de",
    hreflang: "de",
    nativeName: "Deutsch",
    defaultUnitSystem: "metric",
    defaultRegion: "EU",
  },
  fr: {
    code: "fr",
    hreflang: "fr",
    nativeName: "Français",
    defaultUnitSystem: "metric",
    defaultRegion: "EU",
  },
  es: {
    code: "es",
    hreflang: "es",
    nativeName: "Español",
    defaultUnitSystem: "metric",
    defaultRegion: "EU",
  },
  ja: {
    code: "ja",
    hreflang: "ja",
    nativeName: "日本語",
    defaultUnitSystem: "metric",
    defaultRegion: "JP",
  },
  zh: {
    code: "zh",
    hreflang: "zh-Hans",
    nativeName: "简体中文",
    defaultUnitSystem: "metric",
    defaultRegion: "NA",
  },
};

export function isSupportedLocale(value: string): value is Locale {
  return (SUPPORTED_LOCALES as readonly string[]).includes(value);
}

export type MessageCatalog = Readonly<Record<string, string>>;
export type MessageValues = Readonly<Record<string, string | number | boolean | Date | null | undefined>>;

export interface IcuFormatter {
  readonly locale: Locale;
  format(key: string, values?: MessageValues): string;
  hasKey(key: string): boolean;
}

export function formatIcuMessage(locale: Locale, pattern: string, values?: MessageValues): string {
  const formatter = new IntlMessageFormat(pattern, LOCALE_META[locale].hreflang);
  const formatted = formatter.format(values);
  if (Array.isArray(formatted)) {
    return formatted.map(String).join("");
  }
  return String(formatted);
}

export function createIcuFormatter(locale: Locale, messages: MessageCatalog): IcuFormatter {
  const compiledCache = new Map<string, IntlMessageFormat>();
  const icuLocale = LOCALE_META[locale].hreflang;

  return {
    locale,
    hasKey(key: string): boolean {
      return Object.prototype.hasOwnProperty.call(messages, key);
    },
    format(key: string, values?: MessageValues): string {
      const pattern = messages[key];
      if (pattern === undefined) {
        throw new Error(`Missing i18n message key "${key}" for locale "${locale}"`);
      }
      let compiled = compiledCache.get(key);
      if (compiled === undefined) {
        compiled = new IntlMessageFormat(pattern, icuLocale);
        compiledCache.set(key, compiled);
      }
      const formatted = compiled.format(values);
      if (Array.isArray(formatted)) {
        return formatted.map(String).join("");
      }
      return String(formatted);
    },
  };
}

export function normalizePathname(pathname: string): string {
  const trimmed = pathname.trim();
  if (trimmed === "" || trimmed === "/") {
    return "/";
  }
  const withLeadingSlash = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return withLeadingSlash.replace(/\/+$/, "");
}

export function buildLocalePath(locale: Locale, pathname: string): string {
  const normalized = normalizePathname(pathname);
  if (locale === DEFAULT_LOCALE) {
    return normalized;
  }
  if (normalized === "/") {
    return `/${locale}`;
  }
  return `/${locale}${normalized}`;
}

export interface HreflangAlternate {
  readonly hreflang: string;
  readonly href: string;
}

export function buildHreflangAlternates(
  siteOrigin: string,
  pathname: string,
  locales: readonly Locale[] = SUPPORTED_LOCALES,
): HreflangAlternate[] {
  const cleanOrigin = siteOrigin.replace(/\/+$/, "");
  const normalizedPath = normalizePathname(pathname);
  const links: HreflangAlternate[] = locales.map((locale) => {
    const localizedPath = buildLocalePath(locale, normalizedPath);
    return {
      hreflang: LOCALE_META[locale].hreflang,
      href: `${cleanOrigin}${localizedPath === "/" ? "/" : localizedPath}`,
    };
  });

  const defaultPath = buildLocalePath(DEFAULT_LOCALE, normalizedPath);
  links.push({
    hreflang: "x-default",
    href: `${cleanOrigin}${defaultPath === "/" ? "/" : defaultPath}`,
  });

  return links;
}
