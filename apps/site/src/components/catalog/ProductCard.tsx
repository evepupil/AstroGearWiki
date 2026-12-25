"use client";

import Link from "next/link";
import { isLegacyOrClosed, roundTo } from "@astrogear/catalog/runtime";
import { CheckIcon, PlusIcon } from "lucide-react";
import { useSitePreferences } from "@/components/shell/SitePreferencesProvider";
import { cn } from "@/components/ui";
import {
  formatFocalRatio,
  formatFovDimensions,
  formatLengthValue,
  formatMillimetersExact,
  formatWeightValue,
} from "@/lib/format";
import type { CatalogItem, LifecycleStatus, UnitSystem } from "@/lib/types";
import { ProductTile } from "./ProductTile";

export interface ProductCardLabels {
  readonly addToCompare: string;
  readonly removeFromCompare: string;
  readonly maxCompareReached: string;
  readonly lifecycleLabels: Readonly<Record<LifecycleStatus, string>>;
  readonly enumLabels: Readonly<Record<string, string>>;
}

export interface GearCardLabels extends ProductCardLabels {
  readonly viewDetails: string;
  readonly metricLabels: {
    readonly aperture: string;
    readonly focalLength: string;
    readonly nativeFov: string;
    readonly weight: string;
    readonly imageCircle: string;
    readonly driveType: string;
    readonly payload: string;
    readonly headWeight: string;
    readonly sensor: string;
    readonly pixelSize: string;
    readonly flange: string;
    readonly type: string;
    readonly opticalLength: string;
    readonly factor: string;
    readonly size: string;
    readonly thickness: string;
    readonly filterOffset: string;
  };
}

export interface ProductCardProps {
  readonly item: CatalogItem;
  readonly brandName: string;
  readonly href: string;
  readonly labels: ProductCardLabels;
  readonly priority?: boolean | undefined;
  readonly selectedForCompare?: boolean | undefined;
  readonly compareDisabled?: boolean | undefined;
  readonly onToggleCompare?: ((slug: string) => void) | undefined;
}

interface CardTextSummary {
  readonly headline: string;
  readonly line1: string;
  readonly line2: string;
  readonly emphasis: string | null;
}

export function getCardTextSummary(
  item: CatalogItem,
  brandName: string,
  unitSystem: UnitSystem,
  enumLabels: Readonly<Record<string, string>>,
): CardTextSummary {
  const el = (key: string, fallback: string): string => enumLabels[key] ?? fallback;

  switch (item.category) {
    case "smart_telescope": {
      const s = item.specs;
      return {
        headline: `${String(roundTo(s.apertureMm, 0))} mm`,
        line1: `${brandName} · ${formatFocalRatio(s.focalRatio)}`,
        line2: `${formatFovDimensions(s.nativeFovWdeg, s.nativeFovHdeg, 1)} · ${s.sensorName}`,
        emphasis: formatWeightValue(s.totalWeightKg, unitSystem, 2),
      };
    }

    case "ota": {
      const s = item.specs;
      const design = el(`design.${s.opticalDesign}`, s.opticalDesign);
      return {
        headline: `${String(roundTo(s.focalLengthMm, 0))} mm`,
        line1: `${brandName} · ${design}`,
        line2: `${formatLengthValue(s.apertureMm, unitSystem, 0)} · ${formatFocalRatio(s.focalRatio)} · ${String(roundTo(s.imageCircleMm, 0))} mm IC`,
        emphasis:
          item.weightKg !== undefined && item.weightKg !== null
            ? formatWeightValue(item.weightKg, unitSystem, 2)
            : formatFocalRatio(s.focalRatio),
      };
    }

    case "mount": {
      const s = item.specs;
      const drive = el(`driveType.${s.driveType}`, s.driveType);
      const payloadKg =
        s.driveType === "harmonic" ? (s.harmonicWithCwKg ?? s.harmonicNoCwKg ?? 0) : (s.ratedPayloadKg ?? 0);
      return {
        headline: formatWeightValue(payloadKg, unitSystem, 1),
        line1: `${brandName} · ${drive}`,
        line2:
          s.driveType === "harmonic" && s.harmonicNoCwKg
            ? `${formatWeightValue(s.harmonicNoCwKg, unitSystem, 1)} no-CW · GoTo`
            : s.gotoSupported
              ? "GoTo"
              : "Manual",
        emphasis: formatWeightValue(s.mountHeadWeightKg, unitSystem, 1),
      };
    }

    case "camera": {
      const s = item.specs;
      const color = el(`colorType.${s.colorType}`, s.colorType);
      const camType = el(`cameraType.${s.cameraType}`, s.cameraType);
      const formatTag =
        s.diagonalMm >= 40 ? "Full Frame" : s.diagonalMm >= 25 ? "APS-C" : `${roundTo(s.diagonalMm, 1)} mm`;
      return {
        headline: formatTag,
        line1: `${brandName} · ${camType}`,
        line2: `${s.sensorName} · ${roundTo(s.pixelSizeUm, 2).toFixed(2)} μm · ${color}`,
        emphasis:
          item.weightKg !== undefined && item.weightKg !== null
            ? formatWeightValue(item.weightKg, unitSystem, 2)
            : `${roundTo(s.flangeDistanceMm, 1)} mm flange`,
      };
    }

    case "optical_accessory": {
      const s = item.specs;
      const accType = el(`accessoryType.${s.accessoryType}`, s.accessoryType);
      return {
        headline:
          s.magnificationFactor !== undefined && s.magnificationFactor !== null
            ? `${roundTo(s.magnificationFactor, 2)}×`
            : `${roundTo(s.opticalLengthMm, 1)} mm`,
        line1: `${brandName} · ${accType}`,
        line2: `${formatLengthValue(s.opticalLengthMm, unitSystem, 1)}`,
        emphasis:
          item.weightKg !== undefined && item.weightKg !== null
            ? formatWeightValue(item.weightKg, unitSystem, 2)
            : null,
      };
    }

    case "filter": {
      const s = item.specs;
      const filterType = el(`filterType.${s.filterType}`, s.filterType);
      const sizeLabel = el(`filterSize.${s.sizeSpec}`, s.sizeSpec);
      const shiftMm = s.thicknessMm * (1 - 1 / s.refractiveIndex);
      return {
        headline: `${roundTo(s.thicknessMm, 1)} mm`,
        line1: `${brandName} · ${filterType}`,
        line2: `${sizeLabel} · +${formatMillimetersExact(shiftMm, 2)}`,
        emphasis: null,
      };
    }
  }
}

/**
 * Minimalist 4-element product card faithfully modeled after wiki-tpl / grinderwiki:
 * 1. Square rounded product photo tile
 * 2. Top-right circular `+` / `✓` compare button (optional)
 * 3. Title row (model name + right-aligned headline spec)
 * 4. Two muted detail lines + bold bottom emphasis line (no nested gray boxes, no colorful badges)
 */
export function ProductCard({
  item,
  brandName,
  href,
  labels,
  priority = false,
  selectedForCompare = false,
  compareDisabled = false,
  onToggleCompare,
}: ProductCardProps) {
  const { unitSystem } = useSitePreferences();
  const summary = getCardTextSummary(item, brandName, unitSystem, labels.enumLabels);
  const isLegacy = isLegacyOrClosed(item.lifecycleStatus);
  const isDiscontinued = item.lifecycleStatus === "discontinued";
  const statusBadge = isLegacy || isDiscontinued ? labels.lifecycleLabels[item.lifecycleStatus] : null;

  return (
    <article className="group relative min-w-0">
      <div className="relative">
        <ProductTile
          image={item.image}
          fallbackCategory={item.category}
          alt={`${brandName} ${item.name}`}
          priority={priority}
          fit="card"
          className={cn(
            "aspect-square rounded-xl border border-border/60",
            isLegacy && "border-dashed border-status-legacy-stroke/70",
          )}
          imageClassName="transition-transform duration-300 ease-out motion-safe:group-hover:scale-[1.04]"
        />

        {statusBadge ? (
          <span className="pointer-events-none absolute top-3 left-3 max-w-[68%] truncate rounded-full bg-card px-2.5 py-1 text-xs font-semibold text-card-foreground shadow-[0_1px_4px_rgb(0_0_0/0.18)]">
            {statusBadge}
          </span>
        ) : null}

        {onToggleCompare !== undefined ? (
          <button
            type="button"
            disabled={compareDisabled && !selectedForCompare}
            aria-pressed={selectedForCompare}
            aria-label={
              compareDisabled && !selectedForCompare
                ? labels.maxCompareReached
                : selectedForCompare
                  ? `${labels.removeFromCompare}: ${item.name}`
                  : `${labels.addToCompare}: ${item.name}`
            }
            title={
              compareDisabled && !selectedForCompare
                ? labels.maxCompareReached
                : selectedForCompare
                  ? labels.removeFromCompare
                  : labels.addToCompare
            }
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              onToggleCompare(item.slug);
            }}
            className={cn(
              "absolute top-3 right-3 z-10 grid size-8 place-items-center rounded-full shadow-[0_1px_4px_rgb(0_0_0/0.18)] transition-colors disabled:cursor-not-allowed disabled:opacity-40",
              selectedForCompare ? "bg-foreground text-background" : "bg-card/95 text-foreground hover:bg-card",
            )}
          >
            {selectedForCompare ? (
              <CheckIcon className="size-4" strokeWidth={2.5} aria-hidden="true" />
            ) : (
              <PlusIcon className="size-4" strokeWidth={2.25} aria-hidden="true" />
            )}
          </button>
        ) : null}
      </div>

      <div className="mt-3 text-[15px] leading-5">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="min-w-0 truncate font-medium text-foreground">
            <Link href={href} className="after:absolute after:inset-0 after:rounded-xl">
              {item.name}
            </Link>
          </h3>
          <span className="shrink-0 text-sm text-foreground tabular-nums">{summary.headline}</span>
        </div>

        <p className="truncate text-sm leading-5 text-muted-foreground">{summary.line1}</p>
        <p className="truncate text-sm leading-5 text-muted-foreground">{summary.line2}</p>

        {summary.emphasis ? (
          <p className="mt-1.5 truncate text-sm leading-5 font-semibold text-foreground tabular-nums">
            {summary.emphasis}
          </p>
        ) : null}
      </div>
    </article>
  );
}
