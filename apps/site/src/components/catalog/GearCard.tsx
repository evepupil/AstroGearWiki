"use client";

import type { CatalogItem, LifecycleStatus, Locale } from "@/lib/types";
import { ProductCard } from "./ProductCard";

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
  readonly priority?: boolean | undefined;
  readonly selectedForCompare?: boolean | undefined;
  readonly compareDisabled?: boolean | undefined;
  readonly onToggleCompare?: ((slug: string) => void) | undefined;
}

export function GearCard({
  item,
  brandName,
  href,
  labels,
  priority = false,
  selectedForCompare = false,
  compareDisabled = false,
  onToggleCompare,
}: GearCardProps) {
  return (
    <ProductCard
      item={item}
      brandName={brandName}
      href={href}
      priority={priority}
      selectedForCompare={selectedForCompare}
      compareDisabled={compareDisabled}
      onToggleCompare={onToggleCompare}
      labels={{
        addToCompare: labels.addToCompare,
        removeFromCompare: labels.removeFromCompare,
        maxCompareReached: labels.maxCompareReached,
        lifecycleLabels: labels.lifecycleLabels,
        enumLabels: labels.enumLabels,
      }}
    />
  );
}
