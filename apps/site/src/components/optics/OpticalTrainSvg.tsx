"use client";

import * as React from "react";
import { AlertTriangleIcon, CheckCircle2Icon, InfoIcon, LayersIcon, WrenchIcon, XCircleIcon } from "lucide-react";
import type {
  BackfocusRigSolution,
  OpticalTrainNode,
  PortConnectionCheckResult,
  SpacerSolverStatus,
} from "@astrogear/astro-core";
import type { PortGender } from "@astrogear/catalog";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle, StatusPill, cn } from "@/components/ui";
import type { OpticalStatusTone } from "@/components/ui";
import { formatMillimetersExact } from "@/lib/format";
import type { CameraItem, FilterItem, InterfacePort, OpticalAccessoryItem, OtaItem } from "@/lib/types";

export interface OpticalTrainLabels {
  readonly heading: string;
  readonly backfocusHeading: string;
  readonly baseTarget: string;
  readonly filterOffset: string;
  readonly effectiveTarget: string;
  readonly achievedDistance: string;
  readonly cameraFlange: string;
  readonly residualError: string;
  readonly petzvalExemptTitle: string;
  readonly petzvalExemptNote: string;
  readonly needsFlattenerTitle: string;
  readonly needsFlattenerNote: string;
  readonly dedicatedReducerLabel: string;
  readonly dedicatedReducerHint: string;
  readonly conditionalNativeNote: string;
  readonly conditionalActiveTemplate: string;
  readonly sensorPlaneLabel: string;
  readonly tiltRemovedBadge: string;
  readonly tiltInstalledBadge: string;
  readonly filterGlassLabel: string;
  readonly threadCheckHeading: string;
  readonly clickJunctionHint: string;
  readonly upstreamLabel: string;
  readonly downstreamLabel: string;
  readonly requiredAdapterLabel: string;
  readonly stripRiskNote: string;
  readonly roleLabels: Readonly<Record<OpticalTrainNode["role"], string>>;
  readonly solverStatusLabels: Readonly<Record<SpacerSolverStatus, string>>;
  readonly threadStatusLabels: {
    readonly ok: string;
    readonly adapterNeeded: string;
    readonly genderConflict: string;
    readonly pitchMismatch: string;
    readonly noInterface: string;
  };
}

export interface OpticalTrainSvgProps {
  readonly solution: BackfocusRigSolution;
  readonly ota: OtaItem;
  readonly reducer: OpticalAccessoryItem | null;
  readonly filters: readonly FilterItem[];
  readonly camera: CameraItem;
  readonly labels: OpticalTrainLabels;
  readonly className?: string | undefined;
}

interface JunctionInspectData {
  readonly index: number;
  readonly upstreamNodeName: string;
  readonly downstreamNodeName: string;
  readonly upstreamPort: InterfacePort | null;
  readonly downstreamPort: InterfacePort | null;
  readonly connection: PortConnectionCheckResult | null;
  readonly isDedicatedReducer: boolean;
}

function shortGender(gender: PortGender): string {
  switch (gender) {
    case "male":
      return "M";
    case "female":
      return "F";
    case "bayonet_body":
      return "Body";
    case "bayonet_lens":
      return "Lens";
    case "clamp":
      return "Clamp";
    case "none":
      return "—";
  }
}

function compactThreadStandard(standard: string): string {
  return standard.replace("x", "×");
}

function buildJunctionShortBadge(junction: JunctionInspectData): string {
  if (junction.isDedicatedReducer) {
    return "Dedicated";
  }
  const up = junction.upstreamPort;
  const down = junction.downstreamPort;
  if (up === null || down === null) {
    return "—";
  }
  const upStd = compactThreadStandard(up.threadStandard);
  const downStd = compactThreadStandard(down.threadStandard);
  if (junction.connection?.code === "THREAD_PITCH_MISMATCH") {
    return `${upStd} ≠ ${downStd}`;
  }
  if (junction.connection?.code === "GENDER_CONFLICT") {
    return `${upStd} ${shortGender(up.gender)}↔${shortGender(down.gender)}`;
  }
  if (upStd !== downStd) {
    return `${upStd}→${downStd}`;
  }
  return `${upStd} ${shortGender(up.gender)}→${shortGender(down.gender)}`;
}

function mapSolverStatusToTone(status: SpacerSolverStatus): OpticalStatusTone {
  switch (status) {
    case "solved_exact":
      return "safe";
    case "solved_within_tolerance":
      return "safe";
    case "petzval_exempt":
      return "adapter";
    case "thread_blocked":
    case "insufficient_backfocus":
    case "no_solution_within_tolerance":
      return "danger";
  }
}

function getJunctionTone(junction: JunctionInspectData): OpticalStatusTone {
  if (junction.isDedicatedReducer || junction.connection === null || junction.connection.compatible) {
    return "safe";
  }
  if (
    junction.connection.code === "THREAD_PITCH_MISMATCH" ||
    junction.connection.code === "GENDER_CONFLICT" ||
    junction.connection.code === "NO_THREAD_INTERFACE"
  ) {
    return "danger";
  }
  return "danger";
}

function truncateLabel(text: string, maxChars: number): string {
  if (text.length <= maxChars) {
    return text;
  }
  return `${text.slice(0, Math.max(4, maxChars - 1))}…`;
}

function wrapHardwareName(name: string, maxCharsPerLine: number): readonly [string, string | null] {
  const trimmed = name.trim();
  if (trimmed.length <= maxCharsPerLine) {
    return [trimmed, null];
  }

  const words = trimmed.split(/\s+/);
  if (words.length <= 1) {
    return [trimmed.slice(0, maxCharsPerLine), truncateLabel(trimmed.slice(maxCharsPerLine), maxCharsPerLine)];
  }

  let bestSplit = 1;
  let bestScore = Number.POSITIVE_INFINITY;

  for (let i = 1; i < words.length; i += 1) {
    const line1 = words.slice(0, i).join(" ");
    const line2 = words.slice(i).join(" ");
    const overflow1 = Math.max(0, line1.length - maxCharsPerLine);
    const overflow2 = Math.max(0, line2.length - maxCharsPerLine);
    const balance = Math.abs(line1.length - line2.length);
    const score = (overflow1 + overflow2) * 12 + balance;
    if (score < bestScore) {
      bestScore = score;
      bestSplit = i;
    }
  }

  const rawLine1 = words.slice(0, bestSplit).join(" ");
  const rawLine2 = words.slice(bestSplit).join(" ");
  return [truncateLabel(rawLine1, maxCharsPerLine), truncateLabel(rawLine2, maxCharsPerLine)];
}

export function OpticalTrainSvg({ solution, ota, reducer, filters, camera, labels, className }: OpticalTrainSvgProps) {
  const junctions = React.useMemo<JunctionInspectData[]>(() => {
    const list: JunctionInspectData[] = [];
    for (let i = 1; i < solution.nodes.length; i += 1) {
      const prev = solution.nodes[i - 1];
      const curr = solution.nodes[i];
      if (prev === undefined || curr === undefined) {
        continue;
      }
      const isDedicatedReducer = curr.role === "reducer_flattener" && curr.incomingConnection === null;
      list.push({
        index: i - 1,
        upstreamNodeName: prev.name,
        downstreamNodeName: curr.name,
        upstreamPort: prev.rearPort,
        downstreamPort: curr.frontPort,
        connection: curr.incomingConnection,
        isDedicatedReducer,
      });
    }
    return list;
  }, [solution.nodes]);

  const firstBlockingIndex = React.useMemo(
    () => junctions.findIndex((j) => j.connection?.blocking === true),
    [junctions],
  );

  const [selectedJunctionIndex, setSelectedJunctionIndex] = React.useState<number | null>(null);
  const [hoveredJunctionIndex, setHoveredJunctionIndex] = React.useState<number | null>(null);

  const activeJunctionIndex =
    hoveredJunctionIndex ??
    (selectedJunctionIndex !== null && selectedJunctionIndex < junctions.length ? selectedJunctionIndex : null) ??
    (firstBlockingIndex >= 0 ? firstBlockingIndex : junctions.length > 0 ? 0 : null);

  const activeJunction = activeJunctionIndex !== null ? (junctions[activeJunctionIndex] ?? null) : null;

  // Compute spacious horizontal block layout in SVG coordinate space
  const layout = React.useMemo(() => {
    const startX = 28;
    const gapW = 84;
    const centerY = 128;
    const svgHeight = 310;

    const blocks: {
      readonly node: OpticalTrainNode;
      readonly x: number;
      readonly width: number;
      readonly height: number;
      readonly y: number;
    }[] = [];

    let cursorX = startX;
    for (const node of solution.nodes) {
      let width = 166;
      let height = 90;
      if (node.role === "ota") {
        width = 182;
        height = 108;
      } else if (node.role === "reducer_flattener") {
        width = 170;
        height = 94;
      } else if (node.role === "camera") {
        width = 190;
        height = 104;
      } else if (node.role === "solved_spacer") {
        width = Math.max(156, Math.min(176, 150 + Math.round(node.opticalLengthMm * 0.6)));
        height = 84;
      } else {
        width = Math.max(164, Math.min(184, 156 + Math.round(node.opticalLengthMm * 0.6)));
        height = 90;
      }

      blocks.push({
        node,
        x: cursorX,
        width,
        height,
        y: centerY - height / 2,
      });
      cursorX += width + gapW;
    }

    const totalWidth = Math.max(840, cursorX - gapW + 48);
    const datumNodeIndex = solution.nodes.findIndex((n) => n.role === "reducer_flattener");
    const datumBlock = datumNodeIndex >= 0 ? blocks[datumNodeIndex] : blocks[0];
    const cameraBlock = blocks[blocks.length - 1];
    const datumX = datumBlock !== undefined ? datumBlock.x + datumBlock.width : startX + 182;
    const sensorPlaneX = cameraBlock !== undefined ? cameraBlock.x + cameraBlock.width - 24 : totalWidth - 64;

    return {
      blocks,
      gapW,
      centerY,
      svgHeight,
      totalWidth,
      datumX,
      sensorPlaneX,
    };
  }, [solution.nodes]);

  const dynamicAriaSummary = React.useMemo(() => {
    const parts: string[] = [
      `${ota.name}${reducer !== null ? ` + ${reducer.name}` : ""} → ${camera.name}`,
      `${labels.solverStatusLabels[solution.status]}`,
    ];
    if (solution.target.isStrict && solution.target.effectiveTargetMm !== null) {
      parts.push(
        `${labels.effectiveTarget} ${solution.target.effectiveTargetMm.toFixed(2)} mm`,
        `${labels.achievedDistance} ${solution.achievedBackfocusMm.toFixed(2)} mm`,
      );
      if (solution.residualMm !== null) {
        parts.push(`${labels.residualError} ${solution.residualMm > 0 ? "+" : ""}${solution.residualMm.toFixed(2)} mm`);
      }
    } else {
      parts.push(labels.petzvalExemptTitle);
    }
    if (solution.threadIssues.length > 0) {
      parts.push(`Thread issues: ${solution.threadIssues.map((issue) => issue.code).join(", ")}`);
    }
    return parts.join("; ");
  }, [
    camera.name,
    labels.achievedDistance,
    labels.effectiveTarget,
    labels.petzvalExemptTitle,
    labels.residualError,
    labels.solverStatusLabels,
    ota.name,
    reducer,
    solution.achievedBackfocusMm,
    solution.residualMm,
    solution.status,
    solution.target.effectiveTargetMm,
    solution.target.isStrict,
    solution.threadIssues,
  ]);

  const isConditionalActive =
    solution.target.isStrict &&
    reducer !== null &&
    (solution.target.resolutionReason === "conditional_reducer_active" ||
      (ota.specs.backfocusMode === "conditional_reducer" && solution.target.resolutionReason === "rule_override"));

  const filterSummaryText =
    filters.length > 0 && solution.target.filterOffsetMm > 0
      ? `${filters.map((f) => `${f.specs.thicknessMm}mm`).join(" + ")} → +${solution.target.filterOffsetMm.toFixed(2)} mm`
      : null;

  const needsFlattener =
    solution.target.resolutionReason === "needs_flattener_or_reducer" ||
    (ota.specs.backfocusMode === "requires_corrector" && reducer === null) ||
    (!solution.target.isStrict &&
      ota.specs.opticalDesign !== "refractor_petzval" &&
      ota.specs.backfocusMode !== "none_petzval");

  const statusTone = mapSolverStatusToTone(solution.status);
  const resolvedStatusPillText = React.useMemo(() => {
    if (needsFlattener && solution.status === "petzval_exempt") {
      return labels.needsFlattenerTitle;
    }
    if (solution.status === "thread_blocked") {
      const blockReason = solution.blockReason;
      const firstCode = solution.threadIssues[0]?.code;
      if (blockReason === "pitch_mismatch" || firstCode === "THREAD_PITCH_MISMATCH") {
        return labels.threadStatusLabels.pitchMismatch;
      }
      if (blockReason === "gender_conflict" || firstCode === "GENDER_CONFLICT") {
        return labels.threadStatusLabels.genderConflict;
      }
      if (blockReason === "diameter_mismatch" || firstCode === "DIAMETER_MISMATCH_NEEDS_ADAPTER") {
        return labels.threadStatusLabels.adapterNeeded;
      }
    }
    return labels.solverStatusLabels[solution.status];
  }, [labels, needsFlattener, solution]);

  return (
    <Card variant="workbench" className={cn("overflow-hidden", className)}>
      <CardHeader className="flex-row flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <LayersIcon className="size-4.5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <CardTitle className="text-base leading-snug font-semibold">{labels.heading}</CardTitle>
          </div>
          <CardDescription className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>{ota.name}</span>
            {reducer !== null ? (
              <>
                <span aria-hidden="true">→</span>
                <span className="font-medium text-foreground">{reducer.name}</span>
              </>
            ) : null}
            <span aria-hidden="true">→</span>
            <span>{camera.name}</span>
          </CardDescription>
        </div>

        <CardAction>
          <StatusPill tone={statusTone} iconVariant={solution.status === "petzval_exempt" ? "info" : "default"}>
            {resolvedStatusPillText}
          </StatusPill>
        </CardAction>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Mode / Target Banner */}
        {!solution.target.isStrict ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-status-adapter-stroke bg-status-adapter-bg px-3.5 py-2.5 text-sm text-status-adapter-fg">
            <div className="flex items-start gap-2.5">
              <InfoIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <div>
                <div className="font-semibold">
                  {needsFlattener ? labels.needsFlattenerTitle : labels.petzvalExemptTitle}
                </div>
                <p className="text-xs leading-5">
                  {needsFlattener
                    ? labels.needsFlattenerNote
                    : ota.specs.backfocusMode === "conditional_reducer"
                      ? labels.conditionalNativeNote
                      : labels.petzvalExemptNote}
                </p>
              </div>
            </div>
            <div className="font-mono text-xs font-semibold tabular-nums">
              {labels.cameraFlange}: {formatMillimetersExact(solution.target.cameraFlangeMm, 1)}
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            {isConditionalActive && solution.target.baseTargetMm !== null ? (
              <div className="flex items-center gap-2 rounded-lg border border-border bg-secondary/50 px-3 py-2 text-xs font-medium text-foreground">
                <WrenchIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span>{labels.conditionalActiveTemplate.replace("{mm}", solution.target.baseTargetMm.toFixed(1))}</span>
              </div>
            ) : null}

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-lg border border-border bg-secondary/40 px-3 py-2">
                <div className="text-[11px] leading-4 text-muted-foreground">{labels.baseTarget}</div>
                <div className="font-mono text-sm font-semibold tabular-nums text-foreground">
                  {solution.target.baseTargetMm !== null
                    ? formatMillimetersExact(solution.target.baseTargetMm, 2)
                    : "—"}
                </div>
              </div>
              <div className="rounded-lg border border-border bg-secondary/40 px-3 py-2">
                <div className="text-[11px] leading-4 text-muted-foreground">{labels.filterOffset}</div>
                <div className="font-mono text-sm font-semibold tabular-nums text-foreground">
                  +{solution.target.filterOffsetMm.toFixed(2)} mm
                </div>
              </div>
              <div className="rounded-lg border border-border bg-secondary/40 px-3 py-2">
                <div className="text-[11px] leading-4 text-muted-foreground">{labels.effectiveTarget}</div>
                <div className="font-mono text-sm font-semibold tabular-nums text-foreground">
                  {solution.target.effectiveTargetMm !== null
                    ? formatMillimetersExact(solution.target.effectiveTargetMm, 2)
                    : "—"}
                </div>
              </div>
              <div className="rounded-lg border border-border bg-secondary/40 px-3 py-2">
                <div className="text-[11px] leading-4 text-muted-foreground">{labels.achievedDistance}</div>
                <div
                  className={cn(
                    "font-mono text-sm font-semibold tabular-nums",
                    solution.status === "solved_exact" || solution.status === "solved_within_tolerance"
                      ? "text-status-safe-fg"
                      : "text-status-danger-fg",
                  )}
                >
                  {formatMillimetersExact(solution.achievedBackfocusMm, 2)}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Horizontal SVG Optical Train Diagram (fits desktop card cleanly with zero right-node clipping) */}
        <div className="overflow-x-auto rounded-lg border border-border bg-secondary/20 p-2">
          <svg
            viewBox={`0 0 ${String(layout.totalWidth)} ${String(layout.svgHeight)}`}
            className="h-auto w-full min-w-[560px] select-none sm:min-w-0"
            role="img"
            aria-label={dynamicAriaSummary}
          >
            <defs>
              <pattern
                id="agw-train-danger-hatch"
                width="8"
                height="8"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(45)"
              >
                <rect width="8" height="8" fill="var(--status-danger-bg)" />
                <line
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="8"
                  stroke="var(--status-danger-stroke)"
                  strokeWidth="2.2"
                  strokeOpacity="0.55"
                />
              </pattern>
              <pattern id="agw-train-blueprint-grid" width="20" height="20" patternUnits="userSpaceOnUse">
                <path d="M 20 0 L 0 0 0 20" fill="none" stroke="var(--border)" strokeWidth="0.6" strokeOpacity="0.55" />
              </pattern>
            </defs>

            {/* Subtle optical blueprint background grid */}
            <rect x="0" y="0" width={layout.totalWidth} height={layout.svgHeight} rx="8" fill="var(--card)" />
            <rect
              x="0"
              y="0"
              width={layout.totalWidth}
              height={layout.svgHeight}
              rx="8"
              fill="url(#agw-train-blueprint-grid)"
            />

            {/* Optical axis centerline */}
            <line
              x1="14"
              y1={layout.centerY}
              x2={layout.totalWidth - 14}
              y2={layout.centerY}
              stroke="var(--muted-foreground)"
              strokeOpacity="0.34"
              strokeWidth="1"
              strokeDasharray="6 4"
            />

            {/* Blocks */}
            {layout.blocks.map((block) => {
              const { node, x, y, width, height } = block;
              const isSpacer = node.role === "solved_spacer";
              const isCamera = node.role === "camera";
              const isOta = node.role === "ota";
              const isReducer = node.role === "reducer_flattener";
              const hasIncomingError = node.incomingConnection?.blocking === true;
              const hasFilterGlass = filters.length > 0 && (node.slug.includes("filter") || node.slug.includes("efw"));

              const blockFill = hasIncomingError
                ? "var(--status-danger-bg)"
                : isSpacer
                  ? "var(--secondary)"
                  : isCamera
                    ? "var(--secondary)"
                    : "var(--card)";

              const blockStroke = hasIncomingError
                ? "var(--status-danger-stroke)"
                : isSpacer
                  ? "var(--muted-foreground)"
                  : isOta || isReducer
                    ? "var(--foreground)"
                    : "var(--foreground)";

              const textCenterX = isCamera ? x + (width - 26) / 2 : x + width / 2;
              const maxChars = isCamera ? 20 : isOta ? 22 : isSpacer ? 20 : 21;
              const [nameLine1, nameLine2] = wrapHardwareName(node.name, maxChars);

              return (
                <g key={`${node.role}-${node.slug}-${String(x)}`}>
                  {/* Role micro-label above block */}
                  <text
                    x={x + width / 2}
                    y={y - 10}
                    textAnchor="middle"
                    fill="var(--muted-foreground)"
                    fontSize="11.5"
                    fontWeight="600"
                  >
                    {labels.roleLabels[node.role]}
                  </text>

                  {/* Left precision 3px metal port flange (for non-OTA blocks) */}
                  {!isOta ? (
                    <rect
                      x={x - 3}
                      y={layout.centerY - 22}
                      width="3"
                      height="44"
                      rx="1"
                      fill={hasIncomingError ? "var(--status-danger-stroke)" : "var(--foreground)"}
                      fillOpacity={hasIncomingError ? "1" : "0.65"}
                    />
                  ) : null}

                  {/* Main hardware block */}
                  <rect
                    x={x}
                    y={y}
                    width={width}
                    height={height}
                    rx={isOta || isCamera ? "7" : "4"}
                    fill={blockFill}
                    stroke={blockStroke}
                    strokeWidth={hasIncomingError ? "1.8" : isOta || isReducer ? "1.5" : "1.35"}
                    strokeDasharray={isSpacer ? "4 3" : undefined}
                  />

                  {/* Optical tube front aperture accents */}
                  {isOta ? (
                    <line
                      x1={x + 10}
                      y1={y + 8}
                      x2={x + 10}
                      y2={y + height - 8}
                      stroke="var(--muted-foreground)"
                      strokeOpacity="0.45"
                      strokeWidth="2"
                    />
                  ) : null}

                  {/* Filter glass plate indicator inside filter wheel/drawer */}
                  {hasFilterGlass ? (
                    <g>
                      <rect
                        x={x + width / 2 - 4}
                        y={y + 6}
                        width="8"
                        height={height - 12}
                        rx="1.5"
                        fill="var(--brand)"
                        fillOpacity="0.16"
                        stroke="var(--brand)"
                        strokeOpacity="0.65"
                        strokeWidth="1"
                      />
                    </g>
                  ) : null}

                  {/* Camera Sensor Focal Plane crosshair line */}
                  {isCamera ? (
                    <g>
                      <line
                        x1={x + width - 24}
                        y1={y + 6}
                        x2={x + width - 24}
                        y2={y + height - 6}
                        stroke="var(--brand)"
                        strokeWidth="2.5"
                      />
                      <rect
                        x={x + width - 28}
                        y={layout.centerY - 14}
                        width="8"
                        height="28"
                        rx="1"
                        fill="var(--brand)"
                        fillOpacity="0.2"
                        stroke="var(--brand)"
                        strokeWidth="1"
                      />
                      <text
                        x={x + width - 24}
                        y={y - 24}
                        textAnchor="middle"
                        fill="var(--brand)"
                        fontSize="10"
                        fontWeight="700"
                      >
                        {labels.sensorPlaneLabel}
                      </text>
                    </g>
                  ) : null}

                  {/* Component name (2-line wrapped, crisp & readable >= 12px) */}
                  {nameLine2 !== null ? (
                    <>
                      <text
                        x={textCenterX}
                        y={layout.centerY - 14}
                        textAnchor="middle"
                        fill="var(--foreground)"
                        fontSize="12"
                        fontWeight="600"
                      >
                        {nameLine1}
                      </text>
                      <text
                        x={textCenterX}
                        y={layout.centerY + 1}
                        textAnchor="middle"
                        fill="var(--foreground)"
                        fontSize="12"
                        fontWeight="600"
                      >
                        {nameLine2}
                      </text>
                    </>
                  ) : (
                    <text
                      x={textCenterX}
                      y={layout.centerY - 6}
                      textAnchor="middle"
                      fill="var(--foreground)"
                      fontSize="12.5"
                      fontWeight="600"
                    >
                      {nameLine1}
                    </text>
                  )}

                  {/* Optical length / flange readout */}
                  <text
                    x={textCenterX}
                    y={nameLine2 !== null ? layout.centerY + 20 : layout.centerY + 14}
                    textAnchor="middle"
                    fill={hasIncomingError ? "var(--status-danger-fg)" : "var(--muted-foreground)"}
                    fontSize="12"
                    fontFamily="var(--font-mono)"
                    fontWeight="700"
                  >
                    {isOta
                      ? "0.0 mm"
                      : isReducer && node.opticalLengthMm === 0
                        ? reducer?.specs.magnificationFactor != null
                          ? `${reducer.specs.magnificationFactor}× datum`
                          : "Datum"
                        : `${node.opticalLengthMm.toFixed(1)} mm`}
                  </text>

                  {/* Camera tilt plate micro-tag */}
                  {isCamera ? (
                    <text
                      x={textCenterX}
                      y={nameLine2 !== null ? layout.centerY + 36 : layout.centerY + 30}
                      textAnchor="middle"
                      fill={solution.target.tiltPlateRemoved ? "var(--brand)" : "var(--muted-foreground)"}
                      fontSize="11"
                      fontWeight="600"
                    >
                      {solution.target.tiltPlateRemoved ? labels.tiltRemovedBadge : labels.tiltInstalledBadge}
                    </text>
                  ) : null}

                  {/* Right precision 3px metal port flange (for non-camera blocks) */}
                  {!isCamera ? (
                    <rect
                      x={x + width}
                      y={layout.centerY - 22}
                      width="3"
                      height="44"
                      rx="1"
                      fill="var(--foreground)"
                      fillOpacity="0.65"
                    />
                  ) : null}
                </g>
              );
            })}

            {/* Junctions between consecutive nodes (staggered 2-track thread pills prevent collisions) */}
            {junctions.map((junction, idx) => {
              const leftBlock = layout.blocks[idx];
              const rightBlock = layout.blocks[idx + 1];
              if (leftBlock === undefined || rightBlock === undefined) {
                return null;
              }
              const gapStartX = leftBlock.x + leftBlock.width + 3;
              const gapEndX = rightBlock.x - 3;
              const midX = (gapStartX + gapEndX) / 2;
              const isBlocking = junction.connection?.blocking === true;
              const isSelected = activeJunctionIndex === idx;
              const shortText = buildJunctionShortBadge(junction);
              const badgeW = Math.max(82, Math.min(176, Math.ceil(shortText.length * 7.4 + 22)));
              const pillY = idx % 2 === 0 ? layout.centerY + 64 : layout.centerY + 93;
              const pillX = Math.max(12, Math.min(layout.totalWidth - badgeW - 12, midX - badgeW / 2));
              const stemStartY = isBlocking ? layout.centerY + 38 : layout.centerY + 5;

              return (
                <g
                  key={`junction-${String(idx)}`}
                  role="button"
                  tabIndex={0}
                  aria-label={`${junction.upstreamNodeName} to ${junction.downstreamNodeName}: ${shortText}`}
                  onClick={() => setSelectedJunctionIndex(idx)}
                  onMouseEnter={() => setHoveredJunctionIndex(idx)}
                  onMouseLeave={() => setHoveredJunctionIndex(null)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      setSelectedJunctionIndex(idx);
                    }
                  }}
                  className="cursor-pointer outline-none"
                >
                  {isBlocking ? (
                    <>
                      {/* Blocking striped hazard box across the mismatched seam */}
                      <rect
                        x={gapStartX - 2}
                        y={layout.centerY - 38}
                        width={gapEndX - gapStartX + 4}
                        height={76}
                        rx="3"
                        fill="url(#agw-train-danger-hatch)"
                        stroke="var(--status-danger-stroke)"
                        strokeWidth={isSelected ? "2.5" : "1.8"}
                      />
                      {/* Red X badge centered on the axis */}
                      <circle cx={midX} cy={layout.centerY} r="11" fill="var(--status-danger-stroke)" />
                      <path
                        d={`M ${String(midX - 4)} ${String(layout.centerY - 4)} L ${String(midX + 4)} ${String(layout.centerY + 4)} M ${String(midX + 4)} ${String(layout.centerY - 4)} L ${String(midX - 4)} ${String(layout.centerY + 4)}`}
                        stroke="var(--card)"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                      />
                    </>
                  ) : (
                    <>
                      {/* Clean mating thread coupler lines */}
                      <line
                        x1={gapStartX}
                        y1={layout.centerY}
                        x2={gapEndX}
                        y2={layout.centerY}
                        stroke={isSelected ? "var(--foreground)" : "var(--status-safe-stroke)"}
                        strokeWidth={isSelected ? "2.4" : "1.8"}
                      />
                      <circle
                        cx={midX}
                        cy={layout.centerY}
                        r="4.5"
                        fill={isSelected ? "var(--foreground)" : "var(--status-safe-stroke)"}
                      />
                    </>
                  )}

                  {/* Vertical stem from junction axis down to staggered thread pill */}
                  <line
                    x1={midX}
                    y1={stemStartY}
                    x2={midX}
                    y2={pillY}
                    stroke={
                      isBlocking ? "var(--status-danger-stroke)" : isSelected ? "var(--foreground)" : "var(--border)"
                    }
                    strokeWidth={isSelected || isBlocking ? "1.3" : "1"}
                    strokeDasharray={isSelected || isBlocking ? undefined : "2 2"}
                  />

                  {/* Clickable thread spec micro-pill below junction */}
                  <rect
                    x={pillX}
                    y={pillY}
                    width={badgeW}
                    height={24}
                    rx="12"
                    fill={isBlocking ? "var(--status-danger-bg)" : isSelected ? "var(--primary)" : "var(--card)"}
                    stroke={
                      isBlocking
                        ? "var(--status-danger-stroke)"
                        : isSelected
                          ? "var(--primary)"
                          : "var(--status-safe-stroke)"
                    }
                    strokeWidth={isSelected ? "1.6" : "1.15"}
                  />
                  <text
                    x={pillX + badgeW / 2}
                    y={pillY + 15.5}
                    textAnchor="middle"
                    fill={
                      isBlocking
                        ? "var(--status-danger-fg)"
                        : isSelected
                          ? "var(--primary-foreground)"
                          : "var(--foreground)"
                    }
                    fontSize="11"
                    fontFamily="var(--font-mono)"
                    fontWeight="600"
                  >
                    {truncateLabel(shortText, 22)}
                  </text>
                </g>
              );
            })}

            {/* Filter +t/3 glass shift floating callout at top if filter active */}
            {filterSummaryText !== null ? (
              <g>
                {(() => {
                  const calloutText = `${labels.filterGlassLabel}: ${filterSummaryText}`;
                  const calloutW = Math.max(220, Math.min(320, Math.ceil(calloutText.length * 6.4 + 26)));
                  const calloutX = Math.min(layout.totalWidth - calloutW - 16, Math.max(24, layout.datumX));
                  return (
                    <>
                      <rect
                        x={calloutX}
                        y={12}
                        width={calloutW}
                        height={24}
                        rx="12"
                        fill="var(--secondary)"
                        stroke="var(--border)"
                        strokeWidth="1"
                      />
                      <text
                        x={calloutX + calloutW / 2}
                        y={27.5}
                        textAnchor="middle"
                        fill="var(--foreground)"
                        fontSize="10.5"
                        fontFamily="var(--font-mono)"
                        fontWeight="600"
                      >
                        {calloutText}
                      </text>
                    </>
                  );
                })()}
              </g>
            ) : null}

            {/* Bottom Mechanical Backfocus Dimension Ruler */}
            <g>
              <line x1={layout.datumX} y1={264} x2={layout.datumX} y2={288} stroke="var(--brand)" strokeWidth="1.5" />
              <line
                x1={layout.sensorPlaneX}
                y1={264}
                x2={layout.sensorPlaneX}
                y2={288}
                stroke="var(--brand)"
                strokeWidth="1.5"
              />
              <line
                x1={layout.datumX}
                y1={276}
                x2={layout.sensorPlaneX}
                y2={276}
                stroke={solution.target.isStrict ? "var(--foreground)" : "var(--muted-foreground)"}
                strokeOpacity={0.7}
                strokeWidth="1.4"
                strokeDasharray={solution.target.isStrict ? undefined : "5 4"}
              />
              {/* Ruler label */}
              {(() => {
                const rulerMidX = (layout.datumX + layout.sensorPlaneX) / 2;
                const rulerText =
                  solution.target.isStrict && solution.target.effectiveTargetMm !== null
                    ? `${labels.achievedDistance}: ${solution.achievedBackfocusMm.toFixed(2)} mm / ${labels.effectiveTarget}: ${solution.target.effectiveTargetMm.toFixed(2)} mm`
                    : `${needsFlattener ? labels.needsFlattenerTitle : labels.petzvalExemptTitle} (${labels.achievedDistance}: ${solution.achievedBackfocusMm.toFixed(2)} mm)`;
                const pillW = Math.min(layout.totalWidth - 40, Math.max(250, Math.ceil(rulerText.length * 7.2 + 30)));
                const clampedPillX = Math.max(20, Math.min(layout.totalWidth - pillW - 20, rulerMidX - pillW / 2));
                return (
                  <g>
                    <rect
                      x={clampedPillX}
                      y={264}
                      width={pillW}
                      height={26}
                      rx="13"
                      fill="var(--card)"
                      stroke="var(--border)"
                      strokeWidth="1.15"
                    />
                    <text
                      x={clampedPillX + pillW / 2}
                      y={281}
                      textAnchor="middle"
                      fill="var(--foreground)"
                      fontSize="11.5"
                      fontFamily="var(--font-mono)"
                      fontWeight="600"
                    >
                      {rulerText}
                    </text>
                  </g>
                );
              })()}
            </g>
          </svg>
        </div>

        {/* Interactive Thread Junction Inspector Panel */}
        {activeJunction !== null ? (
          <div
            className={cn(
              "rounded-lg border px-3.5 py-3 text-sm",
              activeJunction.connection?.blocking
                ? "border-status-danger-stroke bg-status-danger-bg text-status-danger-fg"
                : "border-border bg-secondary/35 text-foreground",
            )}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-semibold">
                {activeJunction.connection?.blocking ? (
                  <XCircleIcon className="size-4 shrink-0" aria-hidden="true" />
                ) : (
                  <CheckCircle2Icon className="size-4 shrink-0 text-status-safe-fg" aria-hidden="true" />
                )}
                <span>
                  {labels.threadCheckHeading}: {activeJunction.upstreamNodeName} → {activeJunction.downstreamNodeName}
                </span>
              </div>

              <StatusPill
                tone={activeJunction.isDedicatedReducer ? "adapter" : getJunctionTone(activeJunction)}
                size="sm"
                iconVariant={activeJunction.isDedicatedReducer ? "info" : "default"}
              >
                {activeJunction.isDedicatedReducer
                  ? labels.dedicatedReducerLabel
                  : activeJunction.connection === null || activeJunction.connection.compatible
                    ? labels.threadStatusLabels.ok
                    : activeJunction.connection.code === "THREAD_PITCH_MISMATCH"
                      ? labels.threadStatusLabels.pitchMismatch
                      : activeJunction.connection.code === "GENDER_CONFLICT"
                        ? labels.threadStatusLabels.genderConflict
                        : activeJunction.connection.code === "DIAMETER_MISMATCH_NEEDS_ADAPTER"
                          ? labels.threadStatusLabels.adapterNeeded
                          : labels.threadStatusLabels.noInterface}
              </StatusPill>
            </div>

            <div className="mt-2 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
              <div className="rounded border border-border/60 bg-card/70 px-2.5 py-1.5 text-foreground">
                <span className="text-muted-foreground">{labels.upstreamLabel}: </span>
                <span className="font-mono font-semibold tabular-nums">
                  {activeJunction.upstreamPort?.label ?? "—"}
                </span>
              </div>
              <div className="rounded border border-border/60 bg-card/70 px-2.5 py-1.5 text-foreground">
                <span className="text-muted-foreground">{labels.downstreamLabel}: </span>
                <span className="font-mono font-semibold tabular-nums">
                  {activeJunction.downstreamPort?.label ?? "—"}
                </span>
              </div>
            </div>

            {activeJunction.connection?.blocking ? (
              <div className="mt-2 space-y-1 text-xs leading-5">
                <p className="font-medium">{activeJunction.connection.message}</p>
                {activeJunction.connection.code === "THREAD_PITCH_MISMATCH" ? (
                  <p className="flex items-center gap-1.5 font-semibold">
                    <AlertTriangleIcon className="size-3.5 shrink-0" aria-hidden="true" />
                    <span>{labels.stripRiskNote}</span>
                  </p>
                ) : null}
                {activeJunction.connection.requiredAdapter !== null ? (
                  <p className="opacity-90">
                    {labels.requiredAdapterLabel}:{" "}
                    <span className="font-mono">{activeJunction.connection.requiredAdapter.description}</span>
                  </p>
                ) : null}
              </div>
            ) : activeJunction.isDedicatedReducer ? (
              <p className="mt-2 text-xs text-muted-foreground">{labels.dedicatedReducerHint}</p>
            ) : (
              <p className="mt-2 text-xs text-muted-foreground">{labels.clickJunctionHint}</p>
            )}
          </div>
        ) : null}

        {/* Quick-select thread junction pills for keyboard/touch convenience */}
        {junctions.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {junctions.map((junction, idx) => {
              const isBlocking = junction.connection?.blocking === true;
              const isSelected = activeJunctionIndex === idx;
              return (
                <button
                  key={`pill-${String(idx)}`}
                  type="button"
                  onClick={() => setSelectedJunctionIndex(idx)}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[11px] leading-4 font-medium transition-colors",
                    isBlocking
                      ? "border-status-danger-stroke bg-status-danger-bg text-status-danger-fg"
                      : isSelected
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-input bg-card text-foreground hover:border-foreground/50 hover:bg-secondary/60",
                  )}
                >
                  <span>#{idx + 1}</span>
                  <span>{buildJunctionShortBadge(junction)}</span>
                </button>
              );
            })}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
