import { formatAngleDeg, formatLength, formatWeight, isFieldPresent, roundTo } from "@astrogear/catalog";
import type { SiteTranslator } from "./i18n";
import type { CatalogItem, FieldValue, GeoRegion, Locale, MissingReason, UnitSystem } from "./types";

const CURRENCY_LOCALE_MAP: Record<Locale, string> = {
  en: "en-US",
  de: "de-DE",
  fr: "fr-FR",
  es: "es-ES",
  ja: "ja-JP",
  zh: "zh-CN",
};

export function formatLengthValue(mm: number, unitSystem: UnitSystem = "metric", decimals = 1): string {
  return formatLength(mm, unitSystem, decimals);
}

export function formatWeightValue(kg: number, unitSystem: UnitSystem = "metric", decimals = 2): string {
  return formatWeight(kg, unitSystem, decimals);
}

export function formatAngleValue(deg: number, decimals = 2): string {
  return formatAngleDeg(deg, decimals);
}

export function formatFovDimensions(widthDeg: number, heightDeg: number, decimals = 2): string {
  return `${formatAngleDeg(widthDeg, decimals)} × ${formatAngleDeg(heightDeg, decimals)}`;
}

export function formatFocalRatio(focalRatio: number): string {
  return `f/${roundTo(focalRatio, 1).toFixed(1)}`;
}

export function formatMillimetersExact(mm: number, decimals = 2): string {
  return `${roundTo(mm, decimals).toFixed(decimals)} mm`;
}

export function formatCurrency(amount: number, currency: "USD" | "EUR" | "JPY", locale: Locale = "en"): string {
  const formatter = new Intl.NumberFormat(CURRENCY_LOCALE_MAP[locale], {
    style: "currency",
    currency,
    maximumFractionDigits: currency === "JPY" ? 0 : 0,
  });
  return formatter.format(amount);
}

export function formatItemReferencePrice(
  item: Pick<CatalogItem, "priceUsd" | "priceEur" | "priceJpy">,
  region: GeoRegion = "NA",
  locale: Locale = "en",
): string | null {
  if (region === "EU" && item.priceEur !== undefined && item.priceEur !== null) {
    return formatCurrency(item.priceEur, "EUR", locale);
  }
  if (region === "JP" && item.priceJpy !== undefined && item.priceJpy !== null) {
    return formatCurrency(item.priceJpy, "JPY", locale);
  }
  if (item.priceUsd !== undefined && item.priceUsd !== null) {
    return formatCurrency(item.priceUsd, "USD", locale);
  }
  if (item.priceEur !== undefined && item.priceEur !== null) {
    return formatCurrency(item.priceEur, "EUR", locale);
  }
  if (item.priceJpy !== undefined && item.priceJpy !== null) {
    return formatCurrency(item.priceJpy, "JPY", locale);
  }
  return null;
}

export function formatMissingReason(reason: MissingReason, t: SiteTranslator["t"]): string {
  switch (reason) {
    case "undisclosed":
      return t("missing.undisclosed");
    case "conflicting":
      return t("missing.conflicting");
    case "not_applicable":
      return t("missing.not_applicable");
  }
}

export function formatFieldValue<T>(
  field: FieldValue<T>,
  presentFormatter: (value: T) => string,
  t: SiteTranslator["t"],
): string {
  if (isFieldPresent(field)) {
    return presentFormatter(field.value);
  }
  return formatMissingReason(field.reason, t);
}
