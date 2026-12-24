"use client";

import * as React from "react";
import type { VignettingDiagnosis, VignettingStatus } from "@astrogear/astro-core";
import { StatusPill, cn, type OpticalStatusTone } from "@/components/ui";

export interface ImageCircleGaugeLabels {
  readonly heading: string;
  readonly imageCircleLabel: string;
  readonly sensorDiagonalLabel: string;
  readonly coveragePctText: string;
  readonly statusLabel: string;
  readonly marginText: string;
  readonly undisclosedNote: string;
  readonly ariaLabel: string;
}

export interface ImageCircleGaugeProps {
  readonly sensorWidthMm: number;
  readonly sensorHeightMm: number;
  readonly sensorDiagonalMm: number;
  readonly vignetting: VignettingDiagnosis | null;
  readonly labels: ImageCircleGaugeLabels;
  readonly className?: string | undefined;
}

function getStatusStrokeVar(status: VignettingStatus): string {
  switch (status) {
    case "safe":
      return "var(--status-safe-stroke)";
    case "caution":
      return "var(--status-caution-stroke)";
    case "danger":
      return "var(--status-danger-stroke)";
  }
}

function getStatusFillVar(status: VignettingStatus): string {
  switch (status) {
    case "safe":
      return "var(--status-safe-bg)";
    case "caution":
      return "var(--status-caution-bg)";
    case "danger":
      return "var(--status-danger-bg)";
  }
}

function mapStatusToTone(status: VignettingStatus | null): OpticalStatusTone {
  if (status === null) {
    return "legacy";
  }
  return status;
}

export function ImageCircleGauge({
  sensorWidthMm,
  sensorHeightMm,
  sensorDiagonalMm,
  vignetting,
  labels,
  className,
}: ImageCircleGaugeProps) {
  const hatchId = React.useId();
  const svgW = 280;
  const svgH = 200;
  const cx = svgW / 2;
  const cy = svgH / 2;
  const maxDrawRadius = 76;

  const imageCircleMm = vignetting?.imageCircleMm ?? null;
  const maxRefDiameterMm = Math.max(imageCircleMm ?? 0, sensorDiagonalMm, 1);
  const pxPerMm = (maxDrawRadius * 2) / maxRefDiameterMm;

  const circleRadiusPx = imageCircleMm !== null ? (imageCircleMm / 2) * pxPerMm : null;
  const rectW = Math.max(8, sensorWidthMm * pxPerMm);
  const rectH = Math.max(8, sensorHeightMm * pxPerMm);
  const rectX = cx - rectW / 2;
  const rectY = cy - rectH / 2;

  const status = vignetting?.status ?? null;
  const circleStroke = status !== null ? getStatusStrokeVar(status) : "var(--status-legacy-stroke)";
  const circleFill = status !== null ? getStatusFillVar(status) : "var(--status-legacy-bg)";
  const isDanger = status === "danger";
  const isCaution = status === "caution";

  return (
    <div className={cn("flex flex-col gap-3 rounded-lg border border-border bg-card p-4", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-semibold text-foreground">{labels.heading}</h4>
        <StatusPill tone={mapStatusToTone(status)} size="sm">
          {labels.statusLabel}
        </StatusPill>
      </div>

      <div className="flex flex-col items-center gap-3">
        <div className="w-full max-w-[260px] shrink-0 overflow-hidden rounded-md border border-border bg-secondary/40">
          <svg
            viewBox={`0 0 ${String(svgW)} ${String(svgH)}`}
            role="img"
            aria-label={labels.ariaLabel}
            className="block h-auto w-full"
          >
            <defs>
              <pattern
                id={`${hatchId}-danger`}
                width="6"
                height="6"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(45)"
              >
                <line
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="6"
                  stroke="var(--status-danger-stroke)"
                  strokeWidth="1.5"
                  strokeOpacity="0.45"
                />
              </pattern>
            </defs>

            {/* Optical Blueprint Crosshairs */}
            <g stroke="var(--border)" strokeWidth={1}>
              <line x1={cx} y1={10} x2={cx} y2={svgH - 10} />
              <line x1={12} y1={cy} x2={svgW - 12} y2={cy} />
            </g>

            {/* OTA Illuminated Image Circle */}
            {circleRadiusPx !== null ? (
              <g>
                <circle
                  cx={cx}
                  cy={cy}
                  r={circleRadiusPx}
                  fill={circleFill}
                  fillOpacity={0.55}
                  stroke={circleStroke}
                  strokeWidth={2}
                  strokeDasharray={isCaution ? "5 4" : undefined}
                />
                {/* Diameter callout label */}
                <text
                  x={cx}
                  y={Math.max(14, cy - circleRadiusPx - 5)}
                  textAnchor="middle"
                  fill="var(--muted-foreground)"
                  fontSize="10"
                  fontFamily="var(--font-mono)"
                >
                  {`Ø ${imageCircleMm?.toFixed(1) ?? ""} mm`}
                </text>
              </g>
            ) : null}

            {/* Camera Sensor Footprint */}
            <rect
              x={rectX}
              y={rectY}
              width={rectW}
              height={rectH}
              fill={isDanger ? `url(#${hatchId}-danger)` : "var(--brand)"}
              fillOpacity={isDanger ? 0.9 : 0.14}
              stroke={isDanger ? "var(--status-danger-stroke)" : "var(--brand)"}
              strokeWidth={1.75}
            />

            {/* Diagonal Measurement Line */}
            <line
              x1={rectX}
              y1={rectY + rectH}
              x2={rectX + rectW}
              y2={rectY}
              stroke={isDanger ? "var(--status-danger-fg)" : "var(--brand)"}
              strokeWidth={1.25}
              strokeDasharray="3 3"
            />
            <circle cx={cx} cy={cy} r={2.2} fill="var(--brand)" />

            {/* Sensor Dimensions Annotation */}
            <text
              x={cx}
              y={svgH - 7}
              textAnchor="middle"
              fill="var(--foreground)"
              fontSize="10"
              fontFamily="var(--font-mono)"
            >
              {`${sensorWidthMm.toFixed(1)} × ${sensorHeightMm.toFixed(1)} mm (diag ${sensorDiagonalMm.toFixed(1)} mm)`}
            </text>
          </svg>
        </div>

        {/* Tabular Telemetry Readout */}
        <div className="flex w-full min-w-0 flex-col gap-1.5 text-xs">
          {vignetting !== null ? (
            <>
              <div className="flex items-baseline justify-between gap-3 border-b border-border pb-1.5">
                <span className="text-muted-foreground">{labels.imageCircleLabel}</span>
                <span className="shrink-0 whitespace-nowrap font-mono font-semibold text-foreground tabular-nums">
                  Ø {vignetting.imageCircleMm.toFixed(1)} mm
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-3 border-b border-border pb-1.5">
                <span className="text-muted-foreground">{labels.sensorDiagonalLabel}</span>
                <span className="shrink-0 whitespace-nowrap font-mono font-semibold text-foreground tabular-nums">
                  {vignetting.sensorDiagonalMm.toFixed(1)} mm
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-3 border-b border-border pb-1.5">
                <span className="text-muted-foreground">{labels.coveragePctText}</span>
                <span className="shrink-0 whitespace-nowrap font-mono font-semibold text-foreground tabular-nums">
                  {vignetting.coverageRatioPct.toFixed(1)}%
                </span>
              </div>
              <p className="font-mono text-xs text-muted-foreground tabular-nums">{labels.marginText}</p>
            </>
          ) : (
            <p className="text-muted-foreground">{labels.undisclosedNote}</p>
          )}
        </div>
      </div>
    </div>
  );
}
