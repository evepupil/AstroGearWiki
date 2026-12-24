"use client";

import * as React from "react";
import type { BinningFactor, SamplingDiagnosis, SamplingDiagnosisTier } from "@astrogear/astro-core";
import { Button, StatusPill, cn, type OpticalStatusTone } from "@/components/ui";

export interface SamplingRulerProps {
  readonly sampling: SamplingDiagnosis;
  readonly currentBinning: BinningFactor;
  readonly onApplyBinning: (binning: BinningFactor) => void;
  readonly heading: string;
  readonly tierLabels: Readonly<Record<string, string>>;
  readonly imageScaleLabel: string;
  readonly className?: string | undefined;
}

const ORDERED_TIERS: readonly SamplingDiagnosisTier[] = [
  "severely_oversampled",
  "oversampled",
  "optimal",
  "undersampled",
  "severely_undersampled",
];

function mapSamplingTierToTone(tier: SamplingDiagnosisTier): OpticalStatusTone {
  switch (tier) {
    case "optimal":
      return "safe";
    case "oversampled":
    case "undersampled":
      return "caution";
    case "severely_oversampled":
    case "severely_undersampled":
      return "danger";
  }
}

function getTierSegmentClasses(tier: SamplingDiagnosisTier, active: boolean): string {
  switch (tier) {
    case "optimal":
      return active ? "bg-status-safe-stroke text-brand-foreground" : "bg-status-safe-bg text-status-safe-fg";
    case "oversampled":
    case "undersampled":
      return active ? "bg-status-caution-stroke text-brand-foreground" : "bg-status-caution-bg text-status-caution-fg";
    case "severely_oversampled":
    case "severely_undersampled":
      return active ? "bg-status-danger-stroke text-brand-foreground" : "bg-status-danger-bg text-status-danger-fg";
  }
}

/**
 * Maps any image scale ("/px) piecewise-linearly across the 5 equal 20%-wide ruler segments.
 */
function computeMarkerPercent(sampling: SamplingDiagnosis): number {
  const s = sampling.seeingArcsec;
  const b1 = s / 5;
  const b2 = s / 3;
  const b3 = s / 1.5;
  const b4 = s * 1.5;
  const b5 = s * 3.0;
  const val = sampling.imageScaleArcsecPerPx;

  let pct: number;
  if (val <= b1) {
    pct = (val / Math.max(b1, 0.01)) * 20;
  } else if (val <= b2) {
    pct = 20 + ((val - b1) / Math.max(b2 - b1, 0.01)) * 20;
  } else if (val <= b3) {
    pct = 40 + ((val - b2) / Math.max(b3 - b2, 0.01)) * 20;
  } else if (val <= b4) {
    pct = 60 + ((val - b3) / Math.max(b4 - b3, 0.01)) * 20;
  } else {
    pct = 80 + Math.min(1, (val - b4) / Math.max(b5 - b4, 0.01)) * 20;
  }
  return Math.max(2, Math.min(98, pct));
}

export function SamplingRuler({
  sampling,
  currentBinning,
  onApplyBinning,
  heading,
  tierLabels,
  imageScaleLabel,
  className,
}: SamplingRulerProps) {
  const markerPct = computeMarkerPercent(sampling);
  const currentTierLabel = tierLabels[sampling.tier] ?? sampling.tier;

  return (
    <div className={cn("flex flex-col gap-3 rounded-lg border border-border bg-card p-4", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h4 className="text-sm font-semibold text-foreground">{heading}</h4>
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            {sampling.seeingArcsec.toFixed(1)}&quot; FWHM
          </span>
        </div>
        <StatusPill tone={mapSamplingTierToTone(sampling.tier)} size="sm">
          {currentTierLabel}
        </StatusPill>
      </div>

      {/* Key Numeric Readout + Recommended Binning Action */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-baseline gap-2">
          <span className="text-xs text-muted-foreground">{imageScaleLabel}</span>
          <span className="font-mono text-lg font-bold text-foreground tabular-nums">
            {sampling.imageScaleArcsecPerPx.toFixed(2)}&quot;/px
          </span>
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            (Nyquist {sampling.nyquistOptimalMinArcsecPerPx.toFixed(2)}&quot;–
            {sampling.nyquistOptimalMaxArcsecPerPx.toFixed(2)}&quot;)
          </span>
        </div>

        {sampling.recommendedBinning !== currentBinning ? (
          <Button
            variant="outline"
            size="xs"
            className="rounded-full font-mono"
            onClick={() => onApplyBinning(sampling.recommendedBinning)}
          >
            Bin {sampling.recommendedBinning}×{sampling.recommendedBinning}
          </Button>
        ) : null}
      </div>

      {/* 5-Tier Horizontal Nyquist Ruler */}
      <div className="relative pt-3 pb-1">
        {/* Marker Indicator */}
        <div
          className="pointer-events-none absolute top-0 -translate-x-1/2"
          style={{ left: `${markerPct.toFixed(1)}%` }}
          aria-hidden="true"
        >
          <div className="mx-auto size-0 border-x-[6px] border-t-[7px] border-x-transparent border-t-foreground" />
        </div>

        <div
          role="meter"
          aria-label={heading}
          aria-valuemin={0}
          aria-valuemax={10}
          aria-valuenow={sampling.imageScaleArcsecPerPx}
          aria-valuetext={`${sampling.imageScaleArcsecPerPx.toFixed(2)} arcsec/px, ${currentTierLabel}`}
          className="grid grid-cols-5 gap-1 overflow-hidden rounded-md"
        >
          {ORDERED_TIERS.map((tier) => {
            const active = tier === sampling.tier;
            return (
              <div
                key={tier}
                className={cn(
                  "flex min-h-9 items-center justify-center rounded-sm px-0.5 py-1 text-center text-[9.5px] leading-[1.15] font-medium",
                  getTierSegmentClasses(tier, active),
                  active && "ring-1 ring-foreground/40 font-semibold",
                )}
              >
                <span className="line-clamp-2 [overflow-wrap:anywhere]">{tierLabels[tier] ?? tier}</span>
              </div>
            );
          })}
        </div>

        {/* Boundary Tick Labels */}
        <div className="mt-1.5 grid grid-cols-4 font-mono text-[10px] text-muted-foreground tabular-nums">
          <span className="text-right pr-1">{(sampling.seeingArcsec / 5).toFixed(2)}&quot;</span>
          <span className="text-right pr-1">{sampling.nyquistOptimalMinArcsecPerPx.toFixed(2)}&quot;</span>
          <span className="text-right pr-1">{sampling.nyquistOptimalMaxArcsecPerPx.toFixed(2)}&quot;</span>
          <span className="text-right pr-1">{(sampling.seeingArcsec * 1.5).toFixed(2)}&quot;</span>
        </div>
      </div>
    </div>
  );
}
