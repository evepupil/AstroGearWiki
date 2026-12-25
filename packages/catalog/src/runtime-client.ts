/**
 * Zero-Zod, zero-ICU browser-safe runtime helpers and pure TypeScript types.
 * Imported by client components and clean tool workbenches so neither Zod
 * schemas (including affiliate relAttribute literals) nor intl-messageformat
 * leak into browser bundles.
 */
export * from "./units/index";
export type {
  BackfocusMode,
  CameraColorType,
  CameraItem,
  CameraSpecs,
  CameraType,
  CatalogItem,
  ConfidenceLevel,
  CountryCode,
  CrawlTrack,
  EquipmentBase,
  EquipmentCategory,
  FieldProvenance,
  FilterItem,
  FilterSpecs,
  FilterType,
  InterfacePort,
  LifecycleStatus,
  MountDriveType,
  MountItem,
  MountSpecs,
  OpticalAccessoryItem,
  OpticalAccessorySpecs,
  OpticalAccessoryType,
  OpticalDesign,
  OpticalRuleOverride,
  OtaItem,
  OtaSpecs,
  PortGender,
  ProductImageMeta,
  Provenance,
  SmartTelescopeItem,
  SmartTelescopeSpecs,
  SourceType,
  ThreadStandard,
} from "./index";
export type { Brand, BrandMark } from "./schema/brand";
export type { GeoRegion, Locale, LocaleMeta, MessageCatalog, MessageValues } from "./i18n/index";
export type {
  CatalogFilterOptions,
  FieldValue,
  MissingFieldValue,
  MissingReason,
  PresentFieldValue,
} from "./provenance/index";

import type { Locale, LocaleMeta } from "./i18n/index";
import type {
  CatalogFilterOptions,
  FieldValue,
  MissingFieldValue,
  MissingReason,
  PresentFieldValue,
} from "./provenance/index";
import type { CatalogItem } from "./schema/catalog-item";
import type { LifecycleStatus } from "./schema/equipment-base";
import type { MetricThreadStandard, ThreadStandard } from "./schema/interface-port";

export const METRIC_THREAD_SPECS = {
  "M36.4x1.0": { diameterMm: 36.4, pitchMm: 1.0 },
  "M42x0.75": { diameterMm: 42, pitchMm: 0.75 },
  "M42x1.0": { diameterMm: 42, pitchMm: 1.0 },
  "M43x0.75": { diameterMm: 43, pitchMm: 0.75 },
  "M48x0.75": { diameterMm: 48, pitchMm: 0.75 },
  "M52x0.75": { diameterMm: 52, pitchMm: 0.75 },
  "M54x0.75": { diameterMm: 54, pitchMm: 0.75 },
  "M56x0.75": { diameterMm: 56, pitchMm: 0.75 },
  "M63x1.0": { diameterMm: 63, pitchMm: 1.0 },
  "M68x1.0": { diameterMm: 68, pitchMm: 1.0 },
  "M72x1.0": { diameterMm: 72, pitchMm: 1.0 },
  "M74x1.0": { diameterMm: 74, pitchMm: 1.0 },
  "M82x1.0": { diameterMm: 82, pitchMm: 1.0 },
  "M90x1.0": { diameterMm: 90, pitchMm: 1.0 },
} as const;

export function isMetricThreadStandard(standard: ThreadStandard): standard is MetricThreadStandard {
  return Object.prototype.hasOwnProperty.call(METRIC_THREAD_SPECS, standard);
}

export const SUPPORTED_LOCALES = ["en", "de", "fr", "es", "ja", "zh"] as const;
export const DEFAULT_LOCALE: Locale = "en";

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

export function presentField<T>(
  value: T,
  meta?: { readonly sourceUrl?: string; readonly verifiedAt?: string },
): PresentFieldValue<T> {
  return {
    status: "present",
    value,
    ...(meta?.sourceUrl !== undefined ? { sourceUrl: meta.sourceUrl } : {}),
    ...(meta?.verifiedAt !== undefined ? { verifiedAt: meta.verifiedAt } : {}),
  };
}

export function missingField(reason: MissingReason, note?: string): MissingFieldValue {
  return {
    status: "missing",
    reason,
    ...(note !== undefined ? { note } : {}),
  };
}

export function isFieldPresent<T>(field: FieldValue<T>): field is PresentFieldValue<T> {
  return field.status === "present";
}

export function resolveNullableField<T>(
  value: T | null | undefined,
  fallbackReason: MissingReason = "undisclosed",
  meta?: { readonly sourceUrl?: string; readonly verifiedAt?: string; readonly note?: string },
): FieldValue<T> {
  if (value !== undefined && value !== null) {
    return presentField(value, meta);
  }
  return missingField(fallbackReason, meta?.note);
}

const MS_PER_DAY = 86_400_000;

export function isVerificationStale(verifiedAt: string, referenceDate: Date = new Date(), maxAgeDays = 180): boolean {
  const parsed = Date.parse(verifiedAt);
  if (Number.isNaN(parsed)) {
    return true;
  }
  const ageDays = (referenceDate.getTime() - parsed) / MS_PER_DAY;
  return ageDays > maxAgeDays;
}

export function isLegacyOrClosed(status: LifecycleStatus): boolean {
  return status === "bankrupt_legacy" || status === "closed_acquired";
}

export function isRetiredLifecycle(status: LifecycleStatus): boolean {
  return status !== "active";
}

export function filterActiveCatalogItems<T extends Pick<CatalogItem, "lifecycleStatus">>(
  items: readonly T[],
  options: CatalogFilterOptions = {},
): T[] {
  const includeDiscontinued = options.includeDiscontinued ?? false;
  const includeLegacy = options.includeLegacy ?? false;

  return items.filter((item) => {
    if (item.lifecycleStatus === "active") {
      return true;
    }
    if (item.lifecycleStatus === "discontinued") {
      return includeDiscontinued;
    }
    return includeLegacy;
  });
}

export function shouldShowBuyButtons(itemOrStatus: Pick<CatalogItem, "lifecycleStatus"> | LifecycleStatus): boolean {
  const status = typeof itemOrStatus === "string" ? itemOrStatus : itemOrStatus.lifecycleStatus;
  if (isLegacyOrClosed(status)) {
    return false;
  }
  return status === "active";
}
