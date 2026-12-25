"use client";

import * as React from "react";
import {
  AlertTriangleIcon,
  CheckCircle2Icon,
  CompassIcon,
  GaugeIcon,
  InfoIcon,
  ScaleIcon,
  ShieldAlertIcon,
  WindIcon,
  XCircleIcon,
} from "lucide-react";
import type { MountPayloadEvaluation, PayloadSafetyStatus, PayloadWarning } from "@astrogear/astro-core";
import {
  Badge,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  StatusPill,
  cn,
} from "@/components/ui";
import type { OpticalStatusTone } from "@/components/ui";
import { formatWeightValue } from "@/lib/format";
import type { MountItem, UnitSystem } from "@/lib/types";

export interface PayloadMeterLabels {
  readonly heading: string;
  readonly modeGerman: string;
  readonly modeHarmonic: string;
  readonly modeAltAz: string;
  readonly totalPayload: string;
  readonly ratedLimit: string;
  readonly headroom: string;
  readonly headWeight: string;
  readonly noCwLimit: string;
  readonly withCwLimit: string;
  readonly counterweightStatus: string;
  readonly torqueEstimate: string;
  readonly netTorque: string;
  readonly momentArm: string;
  readonly utilizationTemplate: string;
  readonly statusLabels: Readonly<Record<PayloadSafetyStatus, string>>;
  readonly zoneSafe: string;
  readonly zoneCaution: string;
  readonly zoneTight: string;
  readonly zoneDanger: string;
  readonly longTubeBadge: string;
  readonly longFocalBadge: string;
  readonly tripodTipBadge: string;
  readonly altAzFieldRotationTitle: string;
  readonly hints: {
    readonly germanSafe: string;
    readonly germanCaution: string;
    readonly germanTight: string;
    readonly germanDanger: string;
    readonly longTubeWind: string;
    readonly harmonicNoCw: string;
    readonly harmonicWithCw: string;
    readonly harmonicCwExceeded: string;
    readonly tripodTipRisk: string;
    readonly altAzFieldRotation: string;
    readonly harmonicNearLimit: string;
    readonly harmonicOverLimit: string;
    readonly harmonicAddCwKit: string;
    readonly harmonicTorqueNear: string;
    readonly harmonicTorqueOver: string;
    readonly harmonicOverCounterweighted: string;
    readonly harmonicTorqueUnknown: string;
    readonly altAzOverLimit: string;
  };
}

export interface PayloadMeterProps {
  readonly mount: MountItem;
  readonly evaluation: MountPayloadEvaluation;
  readonly unitSystem: UnitSystem;
  readonly labels: PayloadMeterLabels;
  readonly className?: string | undefined;
}

function mapStatusToTone(status: PayloadSafetyStatus): OpticalStatusTone {
  switch (status) {
    case "safe":
      return "safe";
    case "caution":
    case "tight":
      return "caution";
    case "danger":
      return "danger";
  }
}

function mapStatusStrokeVar(status: PayloadSafetyStatus): string {
  switch (status) {
    case "safe":
      return "var(--status-safe-stroke)";
    case "caution":
    case "tight":
      return "var(--status-caution-stroke)";
    case "danger":
      return "var(--status-danger-stroke)";
  }
}

function formatUtilization(template: string, pct: number): string {
  return template.replace("{pct}", pct.toFixed(1));
}

function resolveWarningCopy(warning: PayloadWarning, labels: PayloadMeterLabels, unitSystem: UnitSystem): string {
  switch (warning.code) {
    case "WORM_PHOTO_CAUTION_ZONE":
      return labels.hints.germanCaution;
    case "WORM_PHOTO_TIGHT_ZONE":
      return labels.hints.germanTight;
    case "WORM_PHOTO_OVERLOAD":
      return labels.hints.germanDanger;
    case "LONG_TUBE_WIND_AND_MOMENT_ARM":
    case "LONG_FOCAL_GUIDING_SENSITIVITY":
      return labels.hints.longTubeWind;
    case "HARMONIC_NEAR_CAPACITY":
      return labels.hints.harmonicNearLimit;
    case "HARMONIC_OVER_CAPACITY":
      return labels.hints.harmonicOverLimit;
    case "HARMONIC_REQUIRES_COUNTERWEIGHT_KIT": {
      const withCw = typeof warning.params?.["withCwKg"] === "number" ? warning.params["withCwKg"] : null;
      return withCw !== null
        ? `${labels.hints.harmonicAddCwKit} (${formatWeightValue(withCw, unitSystem, 1)})`
        : labels.hints.harmonicAddCwKit;
    }
    case "COUNTERWEIGHT_EXCEEDS_MAX":
      return labels.hints.harmonicCwExceeded;
    case "HARMONIC_TORQUE_NEAR_LIMIT":
      return labels.hints.harmonicTorqueNear;
    case "HARMONIC_TORQUE_LIMIT_EXCEEDED":
      return labels.hints.harmonicTorqueOver;
    case "HARMONIC_OVER_COUNTERWEIGHTED":
      return labels.hints.harmonicOverCounterweighted;
    case "HARMONIC_TORQUE_LIMIT_UNKNOWN":
      return labels.hints.harmonicTorqueUnknown;
    case "HARMONIC_TRIPOD_TIP_OVER_RISK":
      return labels.hints.tripodTipRisk;
    case "ALT_AZ_FIELD_ROTATION_LIMIT":
      return labels.hints.altAzFieldRotation;
    case "ALT_AZ_OVER_CAPACITY":
      return labels.hints.altAzOverLimit;
  }
}

function WarningIcon({ severity }: { readonly severity: PayloadWarning["severity"] }) {
  if (severity === "danger") {
    return <XCircleIcon className="mt-0.5 size-4 shrink-0 text-status-danger-fg" aria-hidden="true" />;
  }
  if (severity === "caution") {
    return <AlertTriangleIcon className="mt-0.5 size-4 shrink-0 text-status-caution-fg" aria-hidden="true" />;
  }
  return <InfoIcon className="mt-0.5 size-4 shrink-0 text-status-adapter-fg" aria-hidden="true" />;
}

function GermanWormScaleSvg({
  mount,
  evaluation,
  unitSystem,
  labels,
}: {
  readonly mount: MountItem;
  readonly evaluation: MountPayloadEvaluation;
  readonly unitSystem: UnitSystem;
  readonly labels: PayloadMeterLabels;
}) {
  const gaugeLeft = 24;
  const gaugeWidth = 552;
  const gaugeTop = 36;
  const gaugeHeight = 28;
  const ratedKg = mount.specs.ratedPayloadKg ?? evaluation.effectiveLimitKg;

  const pctToX = (pct: number): number => {
    const clamped = Math.max(0, Math.min(100, pct));
    return gaugeLeft + (clamped / 100) * gaugeWidth;
  };

  const x50 = pctToX(50);
  const x60 = pctToX(60);
  const x65 = pctToX(65);
  const x100 = pctToX(100);
  const pointerX = pctToX(evaluation.utilizationPct);
  const isOverflow = evaluation.utilizationPct > 100;
  const pointerColor = mapStatusStrokeVar(evaluation.status);

  const ariaLabel = `${mount.name} (${labels.modeGerman}): ${formatWeightValue(evaluation.payloadKg, unitSystem, 2)} / ${formatWeightValue(ratedKg, unitSystem, 1)} (${evaluation.utilizationPct.toFixed(1)}%), ${labels.statusLabels[evaluation.status]}.`;

  return (
    <svg viewBox="0 0 600 108" className="h-auto w-full select-none" role="img" aria-label={ariaLabel}>
      <defs>
        <pattern
          id="agw-payload-tight-hatch"
          width="6"
          height="6"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect width="6" height="6" fill="var(--status-caution-bg)" />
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
        <pattern
          id="agw-payload-danger-hatch"
          width="8"
          height="8"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect width="8" height="8" fill="var(--status-danger-bg)" />
          <line x1="0" y1="0" x2="0" y2="8" stroke="var(--status-danger-stroke)" strokeWidth="2" strokeOpacity="0.35" />
        </pattern>
        <clipPath id="agw-worm-bar-clip">
          <rect x={gaugeLeft} y={gaugeTop} width={gaugeWidth} height={gaugeHeight} rx="6" />
        </clipPath>
      </defs>

      {/* Segmented bands */}
      <g clipPath="url(#agw-worm-bar-clip)">
        <rect x={gaugeLeft} y={gaugeTop} width={x50 - gaugeLeft} height={gaugeHeight} fill="var(--status-safe-bg)" />
        <rect x={x50} y={gaugeTop} width={x60 - x50} height={gaugeHeight} fill="var(--status-caution-bg)" />
        <rect x={x60} y={gaugeTop} width={x65 - x60} height={gaugeHeight} fill="url(#agw-payload-tight-hatch)" />
        <rect x={x65} y={gaugeTop} width={x100 - x65} height={gaugeHeight} fill="url(#agw-payload-danger-hatch)" />

        {/* Top zone rails for dual-coded line patterns */}
        <line
          x1={gaugeLeft}
          y1={gaugeTop + 2}
          x2={x50}
          y2={gaugeTop + 2}
          stroke="var(--status-safe-stroke)"
          strokeWidth="3.5"
        />
        <line
          x1={x50}
          y1={gaugeTop + 2}
          x2={x60}
          y2={gaugeTop + 2}
          stroke="var(--status-caution-stroke)"
          strokeWidth="3.5"
          strokeDasharray="6 3"
        />
        <line
          x1={x60}
          y1={gaugeTop + 2}
          x2={x65}
          y2={gaugeTop + 2}
          stroke="var(--status-caution-stroke)"
          strokeWidth="3.5"
          strokeDasharray="3 2"
        />
        <line
          x1={x65}
          y1={gaugeTop + 2}
          x2={x100}
          y2={gaugeTop + 2}
          stroke="var(--status-danger-stroke)"
          strokeWidth="3.5"
        />
      </g>

      {/* Outer crisp border */}
      <rect
        x={gaugeLeft}
        y={gaugeTop}
        width={gaugeWidth}
        height={gaugeHeight}
        rx="6"
        fill="none"
        stroke="var(--border)"
        strokeWidth="1.25"
      />

      {/* Zone divider ticks (non-overlapping anchor offsets keep 50% / 60% / 65% crisp in kg & lb) */}
      {[
        { pct: 0, x: gaugeLeft, textX: gaugeLeft, anchor: "start" as const, label: "0%", kg: 0 },
        { pct: 50, x: x50, textX: x50 - 3, anchor: "end" as const, label: "50%", kg: ratedKg * 0.5 },
        { pct: 60, x: x60, textX: x60 - 2, anchor: "end" as const, label: "60%", kg: ratedKg * 0.6 },
        { pct: 65, x: x65, textX: x65 + 3, anchor: "start" as const, label: "65%", kg: ratedKg * 0.65 },
        { pct: 100, x: x100, textX: x100, anchor: "end" as const, label: "100%", kg: ratedKg },
      ].map((tick) => (
        <g key={tick.pct}>
          {tick.pct > 0 && tick.pct < 100 ? (
            <line
              x1={tick.x}
              y1={gaugeTop}
              x2={tick.x}
              y2={gaugeTop + gaugeHeight + 5}
              stroke="var(--foreground)"
              strokeOpacity="0.45"
              strokeWidth="1"
              strokeDasharray={tick.pct === 50 ? undefined : "2 2"}
            />
          ) : (
            <line
              x1={tick.x}
              y1={gaugeTop + gaugeHeight}
              x2={tick.x}
              y2={gaugeTop + gaugeHeight + 5}
              stroke="var(--muted-foreground)"
              strokeWidth="1"
            />
          )}
          <text
            x={tick.textX}
            y={gaugeTop + gaugeHeight + 19}
            textAnchor={tick.anchor}
            fill="var(--foreground)"
            fontSize="10.5"
            fontFamily="var(--font-mono)"
            fontWeight="600"
          >
            {tick.label}
          </text>
          <text
            x={tick.textX}
            y={gaugeTop + gaugeHeight + 33}
            textAnchor={tick.anchor}
            fill="var(--muted-foreground)"
            fontSize="9.5"
            fontFamily="var(--font-mono)"
          >
            {formatWeightValue(tick.kg, unitSystem, 1)}
          </text>
        </g>
      ))}

      {/* Zone captions inside bar */}
      <text
        x={(gaugeLeft + x50) / 2}
        y={gaugeTop + 18}
        textAnchor="middle"
        fill="var(--status-safe-fg)"
        fontSize="10.5"
        fontWeight="600"
      >
        {labels.zoneSafe} (0–50%)
      </text>
      <text
        x={(x65 + x100) / 2}
        y={gaugeTop + 18}
        textAnchor="middle"
        fill="var(--status-danger-fg)"
        fontSize="10.5"
        fontWeight="600"
      >
        {labels.zoneDanger} (&gt;65%)
      </text>

      {/* Current payload indicator needle */}
      <g transform={`translate(${pointerX}, 0)`}>
        <line x1="0" y1={gaugeTop - 8} x2="0" y2={gaugeTop + gaugeHeight + 2} stroke={pointerColor} strokeWidth="2.5" />
        <polygon points={`0,${gaugeTop - 2} -6,${gaugeTop - 12} 6,${gaugeTop - 12}`} fill={pointerColor} />
      </g>

      {/* Pointer readout pill anchored safely inside viewport */}
      {(() => {
        const badgeW = 136;
        const badgeX = Math.max(gaugeLeft, Math.min(gaugeLeft + gaugeWidth - badgeW, pointerX - badgeW / 2));
        return (
          <g>
            <rect x={badgeX} y={4} width={badgeW} height={20} rx="10" fill={pointerColor} />
            <text
              x={badgeX + badgeW / 2}
              y={17.5}
              textAnchor="middle"
              fill="var(--card)"
              fontSize="11"
              fontFamily="var(--font-mono)"
              fontWeight="700"
            >
              {formatWeightValue(evaluation.payloadKg, unitSystem, 2)} ({evaluation.utilizationPct.toFixed(1)}%
              {isOverflow ? "+" : ""})
            </text>
          </g>
        );
      })()}
    </svg>
  );
}

function HarmonicDualTrackSvg({
  mount,
  evaluation,
  unitSystem,
  labels,
}: {
  readonly mount: MountItem;
  readonly evaluation: MountPayloadEvaluation;
  readonly unitSystem: UnitSystem;
  readonly labels: PayloadMeterLabels;
}) {
  const noCwKg = mount.specs.harmonicNoCwKg ?? evaluation.effectiveLimitKg;
  const withCwKg = mount.specs.harmonicWithCwKg ?? noCwKg;
  const useCw = evaluation.counterweightCheck?.useCounterweight === true;
  const scaleMaxKg = Math.max(withCwKg * 1.18, evaluation.payloadKg * 1.08, 1);

  const gaugeLeft = 24;
  const gaugeWidth = 552;
  const gaugeTop = 44;
  const gaugeHeight = 28;

  const kgToX = (kg: number): number => {
    const clamped = Math.max(0, Math.min(scaleMaxKg, kg));
    return gaugeLeft + (clamped / scaleMaxKg) * gaugeWidth;
  };

  const xNoCw = kgToX(noCwKg);
  const xWithCw = kgToX(withCwKg);
  const xEnd = gaugeLeft + gaugeWidth;
  const pointerX = kgToX(evaluation.payloadKg);
  const pointerColor = mapStatusStrokeVar(evaluation.status);

  const ariaLabel = `${mount.name} (${labels.modeHarmonic}): ${formatWeightValue(evaluation.payloadKg, unitSystem, 2)}, ${labels.noCwLimit} ${formatWeightValue(noCwKg, unitSystem, 1)}, ${labels.withCwLimit} ${formatWeightValue(withCwKg, unitSystem, 1)}, ${labels.statusLabels[evaluation.status]}.`;

  return (
    <svg viewBox="0 0 600 118" className="h-auto w-full select-none" role="img" aria-label={ariaLabel}>
      <defs>
        <pattern
          id="agw-harmonic-danger-hatch"
          width="8"
          height="8"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect width="8" height="8" fill="var(--status-danger-bg)" />
          <line x1="0" y1="0" x2="0" y2="8" stroke="var(--status-danger-stroke)" strokeWidth="2" strokeOpacity="0.35" />
        </pattern>
        <clipPath id="agw-harmonic-bar-clip">
          <rect x={gaugeLeft} y={gaugeTop} width={gaugeWidth} height={gaugeHeight} rx="6" />
        </clipPath>
      </defs>

      <g clipPath="url(#agw-harmonic-bar-clip)">
        {/* No-CW zone */}
        <rect x={gaugeLeft} y={gaugeTop} width={xNoCw - gaugeLeft} height={gaugeHeight} fill="var(--status-safe-bg)" />
        {/* CW-assisted band */}
        <rect
          x={xNoCw}
          y={gaugeTop}
          width={Math.max(0, xWithCw - xNoCw)}
          height={gaugeHeight}
          fill={useCw ? "var(--status-adapter-bg)" : "var(--status-caution-bg)"}
        />
        {/* Overload band */}
        <rect
          x={xWithCw}
          y={gaugeTop}
          width={Math.max(0, xEnd - xWithCw)}
          height={gaugeHeight}
          fill="url(#agw-harmonic-danger-hatch)"
        />
        {/* Live fill bar */}
        <rect
          x={gaugeLeft}
          y={gaugeTop + 17}
          width={Math.max(4, pointerX - gaugeLeft)}
          height={11}
          fill={pointerColor}
          fillOpacity="0.88"
        />
      </g>

      <rect
        x={gaugeLeft}
        y={gaugeTop}
        width={gaugeWidth}
        height={gaugeHeight}
        rx="6"
        fill="none"
        stroke="var(--border)"
        strokeWidth="1.25"
      />

      {/* Limit line 1: No Counterweight */}
      <line
        x1={xNoCw}
        y1={gaugeTop - 16}
        x2={xNoCw}
        y2={gaugeTop + gaugeHeight + 6}
        stroke={!useCw ? "var(--brand)" : "var(--status-safe-stroke)"}
        strokeWidth={!useCw ? "2.25" : "1.5"}
        strokeDasharray={!useCw ? undefined : "4 3"}
      />
      <text
        x={xNoCw}
        y={gaugeTop - 22}
        textAnchor="middle"
        fill={!useCw ? "var(--brand)" : "var(--muted-foreground)"}
        fontSize="10.5"
        fontWeight={!useCw ? "700" : "600"}
      >
        {labels.noCwLimit}
      </text>
      <text
        x={xNoCw}
        y={gaugeTop + gaugeHeight + 20}
        textAnchor="middle"
        fill="var(--foreground)"
        fontSize="11"
        fontFamily="var(--font-mono)"
        fontWeight="600"
      >
        {formatWeightValue(noCwKg, unitSystem, 1)}
      </text>

      {/* Limit line 2: With Counterweight */}
      <line
        x1={xWithCw}
        y1={gaugeTop - 16}
        x2={xWithCw}
        y2={gaugeTop + gaugeHeight + 6}
        stroke={useCw ? "var(--brand)" : "var(--status-adapter-stroke)"}
        strokeWidth={useCw ? "2.25" : "1.5"}
        strokeDasharray={useCw ? undefined : "4 3"}
      />
      <text
        x={xWithCw}
        y={gaugeTop - 22}
        textAnchor="middle"
        fill={useCw ? "var(--brand)" : "var(--muted-foreground)"}
        fontSize="10.5"
        fontWeight={useCw ? "700" : "600"}
      >
        {labels.withCwLimit}
      </text>
      <text
        x={xWithCw}
        y={gaugeTop + gaugeHeight + 20}
        textAnchor="middle"
        fill="var(--foreground)"
        fontSize="11"
        fontFamily="var(--font-mono)"
        fontWeight="600"
      >
        {formatWeightValue(withCwKg, unitSystem, 1)}
      </text>

      {/* Zero tick */}
      <text
        x={gaugeLeft}
        y={gaugeTop + gaugeHeight + 20}
        textAnchor="start"
        fill="var(--muted-foreground)"
        fontSize="10.5"
        fontFamily="var(--font-mono)"
      >
        {formatWeightValue(0, unitSystem, 0)}
      </text>

      {/* Payload marker */}
      <g transform={`translate(${pointerX}, 0)`}>
        <line x1="0" y1={gaugeTop - 4} x2="0" y2={gaugeTop + gaugeHeight + 4} stroke={pointerColor} strokeWidth="2.5" />
        <circle
          cx="0"
          cy={gaugeTop + gaugeHeight / 2}
          r="5"
          fill="var(--card)"
          stroke={pointerColor}
          strokeWidth="2.5"
        />
      </g>

      {/* Bottom payload badge */}
      {(() => {
        const badgeW = 148;
        const badgeX = Math.max(gaugeLeft, Math.min(gaugeLeft + gaugeWidth - badgeW, pointerX - badgeW / 2));
        return (
          <g>
            <rect x={badgeX} y={gaugeTop + gaugeHeight + 28} width={badgeW} height={19} rx="9.5" fill={pointerColor} />
            <text
              x={badgeX + badgeW / 2}
              y={gaugeTop + gaugeHeight + 41}
              textAnchor="middle"
              fill="var(--card)"
              fontSize="10.5"
              fontFamily="var(--font-mono)"
              fontWeight="700"
            >
              {formatWeightValue(evaluation.payloadKg, unitSystem, 2)} ({evaluation.utilizationPct.toFixed(1)}%)
            </text>
          </g>
        );
      })()}
    </svg>
  );
}

function AltAzScaleSvg({
  mount,
  evaluation,
  unitSystem,
  labels,
}: {
  readonly mount: MountItem;
  readonly evaluation: MountPayloadEvaluation;
  readonly unitSystem: UnitSystem;
  readonly labels: PayloadMeterLabels;
}) {
  const gaugeLeft = 24;
  const gaugeWidth = 552;
  const gaugeTop = 32;
  const gaugeHeight = 24;
  const ratedKg = mount.specs.ratedPayloadKg ?? evaluation.effectiveLimitKg;

  const pctToX = (pct: number): number => gaugeLeft + (Math.max(0, Math.min(100, pct)) / 100) * gaugeWidth;
  const x85 = pctToX(85);
  const pointerX = pctToX(evaluation.utilizationPct);
  const pointerColor = mapStatusStrokeVar(evaluation.status);

  const ariaLabel = `${mount.name} (${labels.modeAltAz}): ${formatWeightValue(evaluation.payloadKg, unitSystem, 2)} / ${formatWeightValue(ratedKg, unitSystem, 1)} (${evaluation.utilizationPct.toFixed(1)}%), ${labels.hints.altAzFieldRotation}`;

  return (
    <svg viewBox="0 0 600 84" className="h-auto w-full select-none" role="img" aria-label={ariaLabel}>
      <defs>
        <clipPath id="agw-altaz-bar-clip">
          <rect x={gaugeLeft} y={gaugeTop} width={gaugeWidth} height={gaugeHeight} rx="6" />
        </clipPath>
      </defs>

      <g clipPath="url(#agw-altaz-bar-clip)">
        <rect x={gaugeLeft} y={gaugeTop} width={x85 - gaugeLeft} height={gaugeHeight} fill="var(--status-caution-bg)" />
        <rect
          x={x85}
          y={gaugeTop}
          width={gaugeLeft + gaugeWidth - x85}
          height={gaugeHeight}
          fill="var(--status-danger-bg)"
        />
        <rect
          x={gaugeLeft}
          y={gaugeTop + 14}
          width={Math.max(4, pointerX - gaugeLeft)}
          height={10}
          fill={pointerColor}
        />
      </g>

      <rect
        x={gaugeLeft}
        y={gaugeTop}
        width={gaugeWidth}
        height={gaugeHeight}
        rx="6"
        fill="none"
        stroke="var(--border)"
        strokeWidth="1.25"
      />

      <line
        x1={x85}
        y1={gaugeTop}
        x2={x85}
        y2={gaugeTop + gaugeHeight + 5}
        stroke="var(--status-danger-stroke)"
        strokeWidth="1.5"
        strokeDasharray="3 2"
      />
      <text
        x={gaugeLeft}
        y={gaugeTop + gaugeHeight + 19}
        fill="var(--muted-foreground)"
        fontSize="10.5"
        fontFamily="var(--font-mono)"
      >
        0%
      </text>
      <text
        x={x85}
        y={gaugeTop + gaugeHeight + 19}
        textAnchor="middle"
        fill="var(--status-danger-fg)"
        fontSize="10.5"
        fontFamily="var(--font-mono)"
        fontWeight="600"
      >
        85% ({formatWeightValue(ratedKg * 0.85, unitSystem, 1)})
      </text>
      <text
        x={gaugeLeft + gaugeWidth}
        y={gaugeTop + gaugeHeight + 19}
        textAnchor="end"
        fill="var(--muted-foreground)"
        fontSize="10.5"
        fontFamily="var(--font-mono)"
      >
        100% ({formatWeightValue(ratedKg, unitSystem, 1)})
      </text>

      <g transform={`translate(${pointerX}, 0)`}>
        <line x1="0" y1={gaugeTop - 6} x2="0" y2={gaugeTop + gaugeHeight + 2} stroke={pointerColor} strokeWidth="2.5" />
        <polygon points={`0,${gaugeTop - 1} -5,${gaugeTop - 10} 5,${gaugeTop - 10}`} fill={pointerColor} />
      </g>
    </svg>
  );
}

export function PayloadMeter({ mount, evaluation, unitSystem, labels, className }: PayloadMeterProps) {
  const tone = mapStatusToTone(evaluation.status);
  const driveLabel =
    evaluation.driveType === "german_worm"
      ? labels.modeGerman
      : evaluation.driveType === "harmonic"
        ? labels.modeHarmonic
        : labels.modeAltAz;

  const hasLongTubeWarning = evaluation.warnings.some((w) => w.code === "LONG_TUBE_WIND_AND_MOMENT_ARM");
  const hasLongFocalWarning = evaluation.warnings.some((w) => w.code === "LONG_FOCAL_GUIDING_SENSITIVITY");
  const hasTipOverWarning = evaluation.warnings.some((w) => w.code === "HARMONIC_TRIPOD_TIP_OVER_RISK");

  const primaryGuidance = React.useMemo(() => {
    if (evaluation.driveType === "german_worm") {
      switch (evaluation.status) {
        case "safe":
          return labels.hints.germanSafe;
        case "caution":
          return labels.hints.germanCaution;
        case "tight":
          return labels.hints.germanTight;
        case "danger":
          return labels.hints.germanDanger;
      }
    }
    if (evaluation.driveType === "harmonic") {
      return evaluation.counterweightCheck?.useCounterweight ? labels.hints.harmonicWithCw : labels.hints.harmonicNoCw;
    }
    return labels.hints.altAzFieldRotation;
  }, [evaluation.counterweightCheck?.useCounterweight, evaluation.driveType, evaluation.status, labels.hints]);

  const headroomToneClass = evaluation.remainingCapacityKg >= 0 ? "text-status-safe-fg" : "text-status-danger-fg";

  return (
    <Card variant="workbench" className={cn("overflow-hidden", className)}>
      <CardHeader className="flex-row flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <GaugeIcon className="size-4.5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <CardTitle className="text-base leading-snug font-semibold">{labels.heading}</CardTitle>
            <Badge variant="outline">{driveLabel}</Badge>
          </div>
          <CardDescription className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-medium text-foreground">{mount.name}</span>
            <span className="font-mono text-xs tabular-nums">
              {labels.headWeight}: {formatWeightValue(mount.specs.mountHeadWeightKg, unitSystem, 2)}
            </span>
          </CardDescription>
        </div>

        <CardAction className="flex-wrap">
          <StatusPill tone={tone}>
            {labels.statusLabels[evaluation.status]} ·{" "}
            <span className="font-mono tabular-nums">
              {formatUtilization(labels.utilizationTemplate, evaluation.utilizationPct)}
            </span>
          </StatusPill>
        </CardAction>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Top numeric telemetry */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-border bg-secondary/40 px-3.5 py-2.5">
            <div className="text-xs text-muted-foreground">{labels.totalPayload}</div>
            <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-foreground">
              {formatWeightValue(evaluation.payloadKg, unitSystem, 2)}
            </div>
          </div>

          <div className="rounded-lg border border-border bg-secondary/40 px-3.5 py-2.5">
            <div className="text-xs text-muted-foreground">{labels.ratedLimit}</div>
            <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-foreground">
              {formatWeightValue(evaluation.effectiveLimitKg, unitSystem, 1)}
            </div>
          </div>

          <div className="rounded-lg border border-border bg-secondary/40 px-3.5 py-2.5">
            <div className="text-xs text-muted-foreground">{labels.headroom}</div>
            <div className={cn("mt-0.5 font-mono text-lg font-semibold tabular-nums", headroomToneClass)}>
              {evaluation.remainingCapacityKg >= 0 ? "+" : ""}
              {formatWeightValue(evaluation.remainingCapacityKg, unitSystem, 2)}
            </div>
          </div>
        </div>

        {/* SVG Safety Ruler */}
        <div className="rounded-lg border border-border bg-card px-2 py-3">
          {evaluation.driveType === "german_worm" ? (
            <GermanWormScaleSvg mount={mount} evaluation={evaluation} unitSystem={unitSystem} labels={labels} />
          ) : evaluation.driveType === "harmonic" ? (
            <HarmonicDualTrackSvg mount={mount} evaluation={evaluation} unitSystem={unitSystem} labels={labels} />
          ) : (
            <AltAzScaleSvg mount={mount} evaluation={evaluation} unitSystem={unitSystem} labels={labels} />
          )}
        </div>

        {/* Harmonic Torque & Counterweight Detail Strip */}
        {evaluation.driveType === "harmonic" &&
        evaluation.torqueEstimate !== null &&
        evaluation.counterweightCheck !== null ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div
              className={cn(
                "flex items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-sm",
                evaluation.counterweightCheck.exceedsMaxCounterweight
                  ? "border-status-danger-stroke bg-status-danger-bg text-status-danger-fg"
                  : "border-border bg-secondary/35 text-foreground",
              )}
            >
              <div className="flex items-center gap-2">
                <ScaleIcon className="size-4 shrink-0" aria-hidden="true" />
                <div>
                  <div className="text-xs opacity-80">{labels.counterweightStatus}</div>
                  <div className="font-mono text-sm font-semibold tabular-nums">
                    {evaluation.counterweightCheck.useCounterweight
                      ? formatWeightValue(evaluation.counterweightCheck.counterweightKg, unitSystem, 1)
                      : labels.noCwLimit}
                    {evaluation.counterweightCheck.maxCounterweightKg !== null
                      ? ` / ${formatWeightValue(evaluation.counterweightCheck.maxCounterweightKg, unitSystem, 1)}`
                      : ""}
                  </div>
                </div>
              </div>
              {evaluation.counterweightCheck.exceedsMaxCounterweight ? (
                <XCircleIcon className="size-4 shrink-0" aria-hidden="true" />
              ) : (
                <CheckCircle2Icon className="size-4 shrink-0 text-status-safe-fg" aria-hidden="true" />
              )}
            </div>

            <div
              className={cn(
                "flex items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-sm",
                evaluation.torqueEstimate.exceedsTorqueLimit
                  ? "border-status-danger-stroke bg-status-danger-bg text-status-danger-fg"
                  : "border-border bg-secondary/35 text-foreground",
              )}
            >
              <div>
                <div className="text-xs opacity-80">
                  {labels.torqueEstimate} ({labels.momentArm} {evaluation.torqueEstimate.momentArmM.toFixed(2)} m)
                </div>
                <div className="font-mono text-sm font-semibold tabular-nums">
                  {labels.netTorque}: {evaluation.torqueEstimate.netTorqueNm.toFixed(2)} N·m /{" "}
                  {(evaluation.torqueEstimate.maxTorqueNm ?? evaluation.torqueEstimate.referenceSafeTorqueNm).toFixed(
                    1,
                  )}{" "}
                  N·m
                </div>
              </div>
              {evaluation.torqueEstimate.exceedsTorqueLimit ? (
                <ShieldAlertIcon className="size-4 shrink-0" aria-hidden="true" />
              ) : (
                <InfoIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              )}
            </div>
          </div>
        ) : null}

        {/* Alt-Az Field Rotation Banner */}
        {evaluation.driveType === "alt_az" ? (
          <div className="flex items-start gap-2.5 rounded-lg border border-dashed border-status-caution-stroke bg-status-caution-bg px-3.5 py-2.5 text-sm text-status-caution-fg">
            <CompassIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <div>
              <div className="font-semibold">{labels.altAzFieldRotationTitle}</div>
              <p className="text-xs leading-5">{labels.hints.altAzFieldRotation}</p>
            </div>
          </div>
        ) : null}

        {/* Micro-badges for wind/moment-arm and tripod tip-over */}
        {hasLongTubeWarning || hasLongFocalWarning || hasTipOverWarning ? (
          <div className="flex flex-wrap items-center gap-2">
            {hasLongTubeWarning ? (
              <Badge variant="caution">
                <WindIcon className="size-3" aria-hidden="true" />
                <span>{labels.longTubeBadge}</span>
              </Badge>
            ) : null}
            {hasLongFocalWarning ? (
              <Badge variant="caution">
                <AlertTriangleIcon className="size-3" aria-hidden="true" />
                <span>{labels.longFocalBadge}</span>
              </Badge>
            ) : null}
            {hasTipOverWarning ? (
              <Badge
                variant={
                  evaluation.warnings.some(
                    (w) => w.code === "HARMONIC_TRIPOD_TIP_OVER_RISK" && w.severity === "caution",
                  )
                    ? "caution"
                    : "secondary"
                }
              >
                <ShieldAlertIcon className="size-3" aria-hidden="true" />
                <span>{labels.tripodTipBadge}</span>
              </Badge>
            ) : null}
          </div>
        ) : null}

        {/* Primary conclusion & detailed warnings */}
        <div className="space-y-1.5 border-t border-border pt-3 text-sm">
          <p className="text-muted-foreground">{primaryGuidance}</p>
          {evaluation.warnings.length > 0 ? (
            <ul className="space-y-1.5 pt-1">
              {evaluation.warnings.map((warning, idx) => (
                <li
                  key={`${warning.code}-${String(idx)}`}
                  className="flex items-start gap-2 text-xs leading-5 text-foreground"
                >
                  <WarningIcon severity={warning.severity} />
                  <span>{resolveWarningCopy(warning, labels, unitSystem)}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
