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

/**
 * Transparent fixed reference exchange rates used ONLY when a rig BOM contains items
 * missing a native EUR or JPY quote, preventing silent omission of high-ticket items.
 */
export const REFERENCE_FX_USD_TO_EUR = 0.92;
export const REFERENCE_FX_USD_TO_JPY = 152;

const FX_ESTIMATE_NOTE_BY_LOCALE: Readonly<Record<Locale, string>> = {
  en: "incl. ref. FX",
  de: "inkl. Ref.-Kurs",
  fr: "taux réf. inclus",
  es: "incl. cambio ref.",
  ja: "参考為替換算含む",
  zh: "含参考汇率折算",
};

export interface RigBudgetItemPrice {
  readonly totalPriceUsd: number | null;
  readonly totalPriceEur: number | null;
  readonly totalPriceJpy: number | null;
}

export interface RigBudgetDisplayResult {
  readonly amount: number;
  readonly currency: "USD" | "EUR" | "JPY";
  readonly formatted: string;
  readonly usedFxConversion: boolean;
  readonly fxNote: string | null;
}

export function computeRigBudgetDisplay(
  items: readonly RigBudgetItemPrice[],
  region: GeoRegion,
  locale: Locale = "en",
): RigBudgetDisplayResult {
  const targetCurrency: "USD" | "EUR" | "JPY" = region === "EU" ? "EUR" : region === "JP" ? "JPY" : "USD";

  let total = 0;
  let usedFxConversion = false;

  for (const item of items) {
    const usd = item.totalPriceUsd !== null && item.totalPriceUsd > 0 ? item.totalPriceUsd : null;
    const eur = item.totalPriceEur !== null && item.totalPriceEur > 0 ? item.totalPriceEur : null;
    const jpy = item.totalPriceJpy !== null && item.totalPriceJpy > 0 ? item.totalPriceJpy : null;

    if (targetCurrency === "EUR") {
      if (eur !== null) {
        total += eur;
      } else if (usd !== null) {
        total += usd * REFERENCE_FX_USD_TO_EUR;
        usedFxConversion = true;
      } else if (jpy !== null) {
        total += (jpy / REFERENCE_FX_USD_TO_JPY) * REFERENCE_FX_USD_TO_EUR;
        usedFxConversion = true;
      }
    } else if (targetCurrency === "JPY") {
      if (jpy !== null) {
        total += jpy;
      } else if (usd !== null) {
        total += usd * REFERENCE_FX_USD_TO_JPY;
        usedFxConversion = true;
      } else if (eur !== null) {
        total += (eur / REFERENCE_FX_USD_TO_EUR) * REFERENCE_FX_USD_TO_JPY;
        usedFxConversion = true;
      }
    } else {
      if (usd !== null) {
        total += usd;
      } else if (eur !== null) {
        total += eur / REFERENCE_FX_USD_TO_EUR;
        usedFxConversion = true;
      } else if (jpy !== null) {
        total += jpy / REFERENCE_FX_USD_TO_JPY;
        usedFxConversion = true;
      }
    }
  }

  const rounded = targetCurrency === "JPY" ? Math.round(total / 100) * 100 : Math.round(total);
  return {
    amount: rounded,
    currency: targetCurrency,
    formatted: formatCurrency(rounded, targetCurrency, locale),
    usedFxConversion,
    fxNote: usedFxConversion ? FX_ESTIMATE_NOTE_BY_LOCALE[locale] : null,
  };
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
