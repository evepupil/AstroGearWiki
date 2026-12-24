import { z } from "zod";
import type { CatalogItem } from "../schema/catalog-item.js";
import type { LifecycleStatus } from "../schema/equipment-base.js";

export const MissingReasonSchema = z.enum(["undisclosed", "conflicting", "not_applicable"]);
export type MissingReason = z.infer<typeof MissingReasonSchema>;

export interface PresentFieldValue<T> {
  readonly status: "present";
  readonly value: T;
  readonly sourceUrl?: string;
  readonly verifiedAt?: string;
}

export interface MissingFieldValue {
  readonly status: "missing";
  readonly reason: MissingReason;
  readonly note?: string;
}

export type FieldValue<T> = PresentFieldValue<T> | MissingFieldValue;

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

export interface CatalogFilterOptions {
  readonly includeDiscontinued?: boolean;
  readonly includeLegacy?: boolean;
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
