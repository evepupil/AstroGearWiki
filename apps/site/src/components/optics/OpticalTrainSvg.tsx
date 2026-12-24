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

  // Compute deterministic horizontal block layout in SVG coordinate space
  const layout = React.useMemo(() => {
    const startX = 28;
    const gapW = 54;
    const centerY = 122;

    const blocks: {
      readonly node: OpticalTrainNode;
      readonly x: number;
      readonly width: number;
      readonly height: number;
      readonly y: number;
    }[] = [];

    let cursorX = startX;
    for (const node of solution.nodes) {
      let width = 104;
      let height = 74;
      if (node.role === "ota") {
        width = 132;
        height = 96;
      } else if (node.role === "reducer_flattener") {
        width = 112;
        height = 80;
      } else if (node.role === "camera") {
        width = 134;
        height = 88;
      } else if (node.role === "solved_spacer") {
        width = Math.max(76, Math.min(118, 66 + Math.round(node.opticalLengthMm * 1.1)));
        height = 66;
      } else {
        width = Math.max(96, Math.min(130, 82 + Math.round(node.opticalLengthMm * 1.1)));
        height = 76;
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

    const totalWidth = Math.max(760, cursorX - gapW + 32);
    const datumNodeIndex = solution.nodes.findIndex((n) => n.role === "reducer_flattener");
    const datumBlock = datumNodeIndex >= 0 ? blocks[datumNodeIndex] : blocks[0];
    const cameraBlock = blocks[blocks.length - 1];
    const datumX = datumBlock !== undefined ? datumBlock.x + datumBlock.width : startX + 132;
    const sensorPlaneX = cameraBlock !== undefined ? cameraBlock.x + cameraBlock.width - 22 : totalWidth - 48;

    return {
      blocks,
      gapW,
      centerY,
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

  const statusTone = mapSolverStatusToTone(solution.status);

  return (
    <Card variant="workbench" className={cn("overflow-hidden", className)}>
      <CardHeader className="flex-row flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <LayersIcon className="size-4.5 shrink-0 text-brand" aria-hidden="true" />
            <CardTitle>{labels.heading}</CardTitle>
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
            {labels.solverStatusLabels[solution.status]}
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
                <div className="font-semibold">{labels.petzvalExemptTitle}</div>
                <p className="text-xs leading-5">
                  {ota.specs.backfocusMode === "conditional_reducer"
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
              <div className="flex items-center gap-2 rounded-lg border border-status-adapter-stroke/60 bg-status-adapter-bg px-3 py-2 text-xs font-medium text-status-adapter-fg">
                <WrenchIcon className="size-3.5 shrink-0" aria-hidden="true" />
                <span>{labels.conditionalActiveTemplate.replace("{mm}", solution.target.baseTargetMm.toFixed(1))}</span>
              </div>
            ) : null}

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-lg border border-border bg-secondary/40 px-3 py-2">
                <div className="text-[var(--text-2xs)] text-muted-foreground">{labels.baseTarget}</div>
                <div className="font-mono text-sm font-semibold tabular-nums text-foreground">
                  {solution.target.baseTargetMm !== null
                    ? formatMillimetersExact(solution.target.baseTargetMm, 2)
                    : "—"}
                </div>
              </div>
              <div className="rounded-lg border border-border bg-secondary/40 px-3 py-2">
                <div className="text-[var(--text-2xs)] text-muted-foreground">{labels.filterOffset}</div>
                <div className="font-mono text-sm font-semibold tabular-nums text-brand">
                  +{solution.target.filterOffsetMm.toFixed(2)} mm
                </div>
              </div>
              <div className="rounded-lg border border-border bg-secondary/40 px-3 py-2">
                <div className="text-[var(--text-2xs)] text-muted-foreground">{labels.effectiveTarget}</div>
                <div className="font-mono text-sm font-semibold tabular-nums text-foreground">
                  {solution.target.effectiveTargetMm !== null
                    ? formatMillimetersExact(solution.target.effectiveTargetMm, 2)
                    : "—"}
                </div>
              </div>
              <div className="rounded-lg border border-border bg-secondary/40 px-3 py-2">
                <div className="text-[var(--text-2xs)] text-muted-foreground">{labels.achievedDistance}</div>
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

        {/* Horizontal SVG Optical Train Diagram */}
        <div className="overflow-x-auto rounded-lg border border-border bg-secondary/20 p-2">
          <svg
            viewBox={`0 0 ${String(layout.totalWidth)} 248`}
            className="h-auto min-w-[680px] w-full select-none"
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
            <rect x="0" y="0" width={layout.totalWidth} height="248" rx="8" fill="var(--card)" />
            <rect x="0" y="0" width={layout.totalWidth} height="248" rx="8" fill="url(#agw-train-blueprint-grid)" />

            {/* Optical axis centerline */}
            <line
              x1="14"
              y1={layout.centerY}
              x2={layout.totalWidth - 14}
              y2={layout.centerY}
              stroke="var(--brand)"
              strokeOpacity="0.28"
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

              const blockFill = isSpacer
                ? "var(--status-adapter-bg)"
                : hasIncomingError
                  ? "var(--status-danger-bg)"
                  : isCamera
                    ? "var(--secondary)"
                    : "var(--card)";

              const blockStroke = isSpacer
                ? "var(--status-adapter-stroke)"
                : hasIncomingError
                  ? "var(--status-danger-stroke)"
                  : isOta || isReducer
                    ? "var(--brand)"
                    : "var(--foreground)";

              return (
                <g key={`${node.role}-${node.slug}-${String(x)}`}>
                  {/* Role micro-label above block */}
                  <text
                    x={x + width / 2}
                    y={y - 10}
                    textAnchor="middle"
                    fill="var(--muted-foreground)"
                    fontSize="10"
                    fontWeight="600"
                  >
                    {labels.roleLabels[node.role]}
                  </text>

                  {/* Left precision 2px metal port flange (for non-OTA blocks) */}
                  {!isOta ? (
                    <rect
                      x={x - 3}
                      y={layout.centerY - 22}
                      width="3"
                      height="44"
                      rx="1"
                      fill={hasIncomingError ? "var(--status-danger-stroke)" : "var(--foreground)"}
                      fillOpacity={hasIncomingError ? "1" : "0.7"}
                    />
                  ) : null}

                  {/* Main hardware block */}
                  <rect
                    x={x}
                    y={y}
                    width={width}
                    height={height}
                    rx={isOta || isCamera ? "6" : "3"}
                    fill={blockFill}
                    stroke={blockStroke}
                    strokeWidth={isSpacer || hasIncomingError ? "1.75" : "1.4"}
                    strokeDasharray={isSpacer ? "4 2" : undefined}
                  />

                  {/* Optical tube front aperture accents */}
                  {isOta ? (
                    <line
                      x1={x + 10}
                      y1={y + 8}
                      x2={x + 10}
                      y2={y + height - 8}
                      stroke="var(--brand)"
                      strokeOpacity="0.4"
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
                        fillOpacity="0.2"
                        stroke="var(--brand)"
                        strokeWidth="1"
                      />
                    </g>
                  ) : null}

                  {/* Camera Sensor Focal Plane crosshair line */}
                  {isCamera ? (
                    <g>
                      <line
                        x1={x + width - 22}
                        y1={y + 6}
                        x2={x + width - 22}
                        y2={y + height - 6}
                        stroke="var(--brand)"
                        strokeWidth="2.5"
                      />
                      <rect
                        x={x + width - 26}
                        y={layout.centerY - 14}
                        width="8"
                        height="28"
                        rx="1"
                        fill="var(--brand)"
                        fillOpacity="0.22"
                        stroke="var(--brand)"
                        strokeWidth="1"
                      />
                      <text
                        x={x + width - 22}
                        y={y - 22}
                        textAnchor="middle"
                        fill="var(--brand)"
                        fontSize="9.5"
                        fontWeight="700"
                      >
                        {labels.sensorPlaneLabel}
                      </text>
                    </g>
                  ) : null}

                  {/* Component name */}
                  <text
                    x={isCamera ? x + (width - 24) / 2 : x + width / 2}
                    y={layout.centerY - 5}
                    textAnchor="middle"
                    fill="var(--foreground)"
                    fontSize="10.5"
                    fontWeight="600"
                  >
                    {truncateLabel(node.name, isOta || isCamera ? 16 : 13)}
                  </text>

                  {/* Optical length / flange readout */}
                  <text
                    x={isCamera ? x + (width - 24) / 2 : x + width / 2}
                    y={layout.centerY + 13}
                    textAnchor="middle"
                    fill={isSpacer ? "var(--status-adapter-fg)" : "var(--muted-foreground)"}
                    fontSize="11"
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
                      x={x + (width - 24) / 2}
                      y={layout.centerY + 29}
                      textAnchor="middle"
                      fill={solution.target.tiltPlateRemoved ? "var(--status-adapter-fg)" : "var(--muted-foreground)"}
                      fontSize="9"
                      fontWeight="600"
                    >
                      {solution.target.tiltPlateRemoved ? labels.tiltRemovedBadge : labels.tiltInstalledBadge}
                    </text>
                  ) : null}

                  {/* Right precision 2px metal port flange (for non-camera blocks) */}
                  {!isCamera ? (
                    <rect
                      x={x + width}
                      y={layout.centerY - 22}
                      width="3"
                      height="44"
                      rx="1"
                      fill="var(--foreground)"
                      fillOpacity="0.7"
                    />
                  ) : null}
                </g>
              );
            })}

            {/* Junctions between consecutive nodes */}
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
              const badgeW = Math.max(54, Math.min(118, shortText.length * 6.2 + 12));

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
                        stroke={isSelected ? "var(--brand)" : "var(--status-safe-stroke)"}
                        strokeWidth={isSelected ? "2.5" : "1.8"}
                      />
                      <circle
                        cx={midX}
                        cy={layout.centerY}
                        r="4.5"
                        fill={isSelected ? "var(--brand)" : "var(--status-safe-stroke)"}
                      />
                    </>
                  )}

                  {/* Clickable thread spec micro-pill below junction */}
                  <rect
                    x={midX - badgeW / 2}
                    y={layout.centerY + 46}
                    width={badgeW}
                    height={20}
                    rx="10"
                    fill={
                      isBlocking ? "var(--status-danger-bg)" : isSelected ? "var(--brand)" : "var(--status-safe-bg)"
                    }
                    stroke={
                      isBlocking
                        ? "var(--status-danger-stroke)"
                        : isSelected
                          ? "var(--brand)"
                          : "var(--status-safe-stroke)"
                    }
                    strokeWidth={isSelected ? "1.6" : "1"}
                  />
                  <text
                    x={midX}
                    y={layout.centerY + 59.5}
                    textAnchor="middle"
                    fill={
                      isBlocking
                        ? "var(--status-danger-fg)"
                        : isSelected
                          ? "var(--brand-foreground)"
                          : "var(--status-safe-fg)"
                    }
                    fontSize="9.2"
                    fontFamily="var(--font-mono)"
                    fontWeight="700"
                  >
                    {truncateLabel(shortText, 16)}
                  </text>
                </g>
              );
            })}

            {/* Filter +t/3 glass shift floating callout at top right if filter active */}
            {filterSummaryText !== null ? (
              <g>
                <rect
                  x={Math.max(24, layout.datumX)}
                  y={10}
                  width={236}
                  height={22}
                  rx="11"
                  fill="var(--status-adapter-bg)"
                  stroke="var(--status-adapter-stroke)"
                  strokeWidth="1"
                />
                <text
                  x={Math.max(24, layout.datumX) + 118}
                  y={24.5}
                  textAnchor="middle"
                  fill="var(--status-adapter-fg)"
                  fontSize="10"
                  fontFamily="var(--font-mono)"
                  fontWeight="600"
                >
                  {labels.filterGlassLabel}: {filterSummaryText}
                </text>
              </g>
            ) : null}

            {/* Bottom Mechanical Backfocus Dimension Ruler */}
            <g>
              <line x1={layout.datumX} y1={206} x2={layout.datumX} y2={228} stroke="var(--brand)" strokeWidth="1.5" />
              <line
                x1={layout.sensorPlaneX}
                y1={206}
                x2={layout.sensorPlaneX}
                y2={228}
                stroke="var(--brand)"
                strokeWidth="1.5"
              />
              <line
                x1={layout.datumX}
                y1={217}
                x2={layout.sensorPlaneX}
                y2={217}
                stroke={solution.target.isStrict ? "var(--brand)" : "var(--status-adapter-stroke)"}
                strokeWidth="1.5"
                strokeDasharray={solution.target.isStrict ? undefined : "5 4"}
              />
              {/* Ruler label */}
              {(() => {
                const rulerMidX = (layout.datumX + layout.sensorPlaneX) / 2;
                const rulerText =
                  solution.target.isStrict && solution.target.effectiveTargetMm !== null
                    ? `${labels.achievedDistance}: ${solution.achievedBackfocusMm.toFixed(2)} mm / ${labels.effectiveTarget}: ${solution.target.effectiveTargetMm.toFixed(2)} mm`
                    : `${labels.petzvalExemptTitle} (${labels.achievedDistance}: ${solution.achievedBackfocusMm.toFixed(2)} mm)`;
                const pillW = Math.min(layout.totalWidth - 40, Math.max(210, rulerText.length * 6.4 + 24));
                return (
                  <g>
                    <rect
                      x={rulerMidX - pillW / 2}
                      y={206}
                      width={pillW}
                      height={22}
                      rx="11"
                      fill="var(--card)"
                      stroke="var(--border)"
                      strokeWidth="1.1"
                    />
                    <text
                      x={rulerMidX}
                      y={220.5}
                      textAnchor="middle"
                      fill="var(--foreground)"
                      fontSize="10.5"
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

              <StatusPill tone={getJunctionTone(activeJunction)} size="sm">
                {activeJunction.isDedicatedReducer ||
                activeJunction.connection === null ||
                activeJunction.connection.compatible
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
                    "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[var(--text-2xs)] font-medium transition-colors",
                    isBlocking
                      ? "border-status-danger-stroke bg-status-danger-bg text-status-danger-fg"
                      : isSelected
                        ? "border-brand bg-brand text-brand-foreground"
                        : "border-input bg-card text-foreground hover:border-brand",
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
