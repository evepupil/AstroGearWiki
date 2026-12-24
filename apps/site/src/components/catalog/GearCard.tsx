"use client";

import Link from "next/link";
import { isLegacyOrClosed, roundTo } from "@astrogear/catalog";
import { ArrowRightIcon, CheckIcon, PlusIcon } from "lucide-react";
import { useSitePreferences } from "@/components/shell";
import { Badge, Button, Card, CardContent, StatusPill, cn } from "@/components/ui";
import {
  formatFocalRatio,
  formatFovDimensions,
  formatItemReferencePrice,
  formatLengthValue,
  formatMillimetersExact,
  formatWeightValue,
} from "@/lib/format";
import type { CatalogItem, LifecycleStatus, Locale, UnitSystem } from "@/lib/types";
import { GearIllustration } from "./GearIllustration";

export interface GearCardLabels {
  readonly viewDetails: string;
  readonly addToCompare: string;
  readonly removeFromCompare: string;
  readonly maxCompareReached: string;
  readonly lifecycleLabels: Readonly<Record<LifecycleStatus, string>>;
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
  readonly enumLabels: Readonly<Record<string, string>>;
}

export interface GearCardProps {
  readonly item: CatalogItem;
  readonly brandName: string;
  readonly href: string;
  readonly locale: Locale;
  readonly labels: GearCardLabels;
  readonly selectedForCompare?: boolean | undefined;
  readonly compareDisabled?: boolean | undefined;
  readonly onToggleCompare?: ((slug: string) => void) | undefined;
}

interface CardMetric {
  readonly label: string;
  readonly value: string;
}

function getSubType(item: CatalogItem): string | undefined {
  switch (item.category) {
    case "ota":
      return item.specs.opticalDesign;
    case "mount":
      return item.specs.driveType;
    case "camera":
      return item.specs.cameraType;
    case "optical_accessory":
      return item.specs.accessoryType;
    case "filter":
      return item.specs.filterType;
    case "smart_telescope":
      return undefined;
  }
}

function getBlueprintStamp(item: CatalogItem): string {
  switch (item.category) {
    case "smart_telescope":
      return `${String(item.specs.apertureMm)}mm · ${formatFocalRatio(item.specs.focalRatio)}`;
    case "ota":
      return `${String(item.specs.apertureMm)}mm · ${formatFocalRatio(item.specs.focalRatio)}`;
    case "mount":
      return item.specs.driveType === "harmonic"
        ? `${String(item.specs.harmonicNoCwKg ?? 0)}/${String(item.specs.harmonicWithCwKg ?? 0)} kg`
        : `${String(item.specs.ratedPayloadKg ?? 0)} kg`;
    case "camera":
      return `${item.specs.sensorName} · ${item.specs.colorType.toUpperCase()}`;
    case "optical_accessory":
      return `${roundTo(item.specs.opticalLengthMm, 1)} mm`;
    case "filter":
      return `${roundTo(item.specs.thicknessMm, 1)} mm`;
  }
}

function getThreeCoreMetrics(
  item: CatalogItem,
  unitSystem: UnitSystem,
  labels: GearCardLabels,
): readonly [CardMetric, CardMetric, CardMetric] {
  const m = labels.metricLabels;
  const el = (key: string, fallback: string): string => labels.enumLabels[key] ?? fallback;

  switch (item.category) {
    case "smart_telescope": {
      const s = item.specs;
      return [
        {
          label: m.aperture,
          value: `${formatLengthValue(s.apertureMm, unitSystem, 0)} · ${formatFocalRatio(s.focalRatio)}`,
        },
        {
          label: m.nativeFov,
          value: formatFovDimensions(s.nativeFovWdeg, s.nativeFovHdeg, 2),
        },
        {
          label: m.weight,
          value: formatWeightValue(s.totalWeightKg, unitSystem, 2),
        },
      ];
    }

    case "ota": {
      const s = item.specs;
      return [
        {
          label: m.aperture,
          value: `${formatLengthValue(s.apertureMm, unitSystem, 0)} · ${formatFocalRatio(s.focalRatio)}`,
        },
        {
          label: m.focalLength,
          value: formatLengthValue(s.focalLengthMm, unitSystem, 0),
        },
        {
          label: m.imageCircle,
          value: formatLengthValue(s.imageCircleMm, unitSystem, 0),
        },
      ];
    }

    case "mount": {
      const s = item.specs;
      const payloadKg =
        s.driveType === "harmonic" ? (s.harmonicWithCwKg ?? s.harmonicNoCwKg ?? 0) : (s.ratedPayloadKg ?? 0);
      return [
        {
          label: m.driveType,
          value: el(`driveType.${s.driveType}`, s.driveType),
        },
        {
          label: m.payload,
          value: formatWeightValue(payloadKg, unitSystem, 1),
        },
        {
          label: m.headWeight,
          value: formatWeightValue(s.mountHeadWeightKg, unitSystem, 1),
        },
      ];
    }

    case "camera": {
      const s = item.specs;
      return [
        {
          label: m.sensor,
          value: `${formatLengthValue(s.diagonalMm, unitSystem, 1)} (${s.colorType.toUpperCase()})`,
        },
        {
          label: m.pixelSize,
          value: `${roundTo(s.pixelSizeUm, 2).toFixed(2)} μm`,
        },
        {
          label: m.flange,
          value: formatLengthValue(s.flangeDistanceMm, unitSystem, 1),
        },
      ];
    }

    case "optical_accessory": {
      const s = item.specs;
      return [
        {
          label: m.type,
          value: el(`accessoryType.${s.accessoryType}`, s.accessoryType),
        },
        {
          label: m.opticalLength,
          value: formatLengthValue(s.opticalLengthMm, unitSystem, 1),
        },
        {
          label: m.factor,
          value:
            s.magnificationFactor !== undefined && s.magnificationFactor !== null
              ? `${roundTo(s.magnificationFactor, 2)}×`
              : item.weightKg !== undefined && item.weightKg !== null
                ? formatWeightValue(item.weightKg, unitSystem, 2)
                : "—",
        },
      ];
    }

    case "filter": {
      const s = item.specs;
      const shiftMm = s.thicknessMm * (1 - 1 / s.refractiveIndex);
      return [
        {
          label: m.type,
          value: el(`filterType.${s.filterType}`, s.filterType),
        },
        {
          label: m.size,
          value: el(`filterSize.${s.sizeSpec}`, s.sizeSpec),
        },
        {
          label: m.filterOffset,
          value: `+${formatMillimetersExact(shiftMm, 2)}`,
        },
      ];
    }
  }
}

export function GearCard({
  item,
  brandName,
  href,
  locale,
  labels,
  selectedForCompare = false,
  compareDisabled = false,
  onToggleCompare,
}: GearCardProps) {
  const { unitSystem, region } = useSitePreferences();
  const isLegacy = isLegacyOrClosed(item.lifecycleStatus);
  const isDiscontinued = item.lifecycleStatus === "discontinued";
  const metrics = getThreeCoreMetrics(item, unitSystem, labels);
  const referencePrice = !isLegacy ? formatItemReferencePrice(item, region, locale) : null;

  return (
    <Card
      className={cn(
        "group relative flex h-full min-w-0 flex-col overflow-hidden transition-colors hover:border-brand/60",
        selectedForCompare && "border-brand ring-1 ring-brand/40",
        isLegacy && "border-dashed border-status-legacy-stroke/80",
      )}
    >
      <div className="relative p-3 pb-0">
        <Link href={href} className="block focus-visible:outline-none">
          <GearIllustration
            category={item.category}
            subType={getSubType(item)}
            label={`${brandName} ${item.name}`}
            badgeText={getBlueprintStamp(item)}
            size="md"
            interactive
          />
        </Link>

        {onToggleCompare !== undefined ? (
          <Button
            type="button"
            variant={selectedForCompare ? "brand" : "outline"}
            size="xs"
            disabled={compareDisabled && !selectedForCompare}
            title={
              compareDisabled && !selectedForCompare
                ? labels.maxCompareReached
                : selectedForCompare
                  ? labels.removeFromCompare
                  : labels.addToCompare
            }
            aria-pressed={selectedForCompare}
            onClick={() => onToggleCompare(item.slug)}
            className="absolute top-5 right-5 rounded-full shadow-pill"
          >
            {selectedForCompare ? (
              <CheckIcon className="size-3" aria-hidden="true" />
            ) : (
              <PlusIcon className="size-3" aria-hidden="true" />
            )}
            <span className="max-w-[96px] truncate">
              {selectedForCompare ? labels.removeFromCompare : labels.addToCompare}
            </span>
          </Button>
        ) : null}
      </div>

      <CardContent className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="secondary" className="max-w-full truncate">
            {brandName}
          </Badge>
          {isLegacy ? (
            <StatusPill tone="legacy" size="sm">
              {labels.lifecycleLabels[item.lifecycleStatus]}
            </StatusPill>
          ) : isDiscontinued ? (
            <StatusPill tone="caution" size="sm">
              {labels.lifecycleLabels[item.lifecycleStatus]}
            </StatusPill>
          ) : null}
        </div>

        <h3 className="min-w-0 text-[var(--text-base)] leading-[var(--leading-base)] font-semibold text-foreground">
          <Link href={href} className="line-clamp-2 transition-colors hover:text-brand">
            {item.name}
          </Link>
        </h3>

        <dl className="mt-auto grid grid-cols-3 gap-2 rounded-md border border-border/80 bg-secondary/40 p-2.5">
          {metrics.map((metric) => (
            <div key={metric.label} className="flex min-w-0 flex-col gap-0.5">
              <dt className="truncate text-[var(--text-2xs)] leading-[var(--leading-2xs)] text-muted-foreground">
                {metric.label}
              </dt>
              <dd className="truncate font-mono text-xs leading-4 font-semibold text-foreground tabular-nums">
                {metric.value}
              </dd>
            </div>
          ))}
        </dl>

        <div className="flex items-center justify-between gap-2 border-t border-border/70 pt-2.5">
          <span className="font-mono text-sm font-semibold text-foreground tabular-nums">{referencePrice ?? "—"}</span>
          <Link
            href={href}
            className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-brand transition-colors hover:underline"
          >
            <span>{labels.viewDetails}</span>
            <ArrowRightIcon className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
