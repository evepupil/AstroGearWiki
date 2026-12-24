import {
  DEFAULT_LOCALE,
  LOCALE_META,
  SUPPORTED_LOCALES,
  buildLocalePath,
  createIcuFormatter,
  isSupportedLocale,
  normalizePathname,
} from "@astrogear/catalog";
import type { Locale, LocaleMeta, MessageCatalog, MessageValues } from "./types";

export { DEFAULT_LOCALE, LOCALE_META, SUPPORTED_LOCALES, isSupportedLocale };

export const PREFIXED_LOCALES: readonly Exclude<Locale, "en">[] = ["de", "fr", "es", "ja", "zh"];

export interface SiteTranslator {
  readonly locale: Locale;
  readonly meta: LocaleMeta;
  readonly messages: MessageCatalog;
  t(key: string, values?: MessageValues): string;
  has(key: string): boolean;
}

export function createTranslator(locale: Locale, messages: MessageCatalog): SiteTranslator {
  const icu = createIcuFormatter(locale, messages);
  const meta = LOCALE_META[locale];

  return {
    locale,
    meta,
    messages,
    has(key: string): boolean {
      return icu.hasKey(key);
    },
    t(key: string, values?: MessageValues): string {
      if (!icu.hasKey(key)) {
        return key;
      }
      try {
        return icu.format(key, values);
      } catch {
        return messages[key] ?? key;
      }
    },
  };
}

export function resolveLocale(input?: string | null): Locale {
  if (input && isSupportedLocale(input)) {
    return input;
  }
  return DEFAULT_LOCALE;
}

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
