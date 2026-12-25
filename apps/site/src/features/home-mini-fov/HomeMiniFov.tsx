"use client";

import * as React from "react";
import Link from "next/link";
import {
  compareSmartTelescopes,
  encodeFovShareParams,
  getDeepSkyTargetById,
  type DeepSkyTarget,
} from "@astrogear/astro-core/clean";
import { roundTo } from "@astrogear/catalog/runtime";
import { ArrowRightIcon, CheckIcon, CrosshairIcon, WrenchIcon } from "lucide-react";
import { Button, Switch, cn } from "@/components/ui";
import { formatFovDimensions } from "@/lib/format";
import type { SmartTelescopeItem } from "@/lib/types";

export interface HomeMiniFovLabels {
  readonly targetLabel: string;
  readonly scopesLabel: string;
  readonly mosaicLabel: string;
  readonly fitsNative: string;
  readonly fitsMosaic: string;
  readonly croppedTarget: string;
  readonly ctaFov: string;
  readonly ctaRig: string;
  readonly targetShortNames: Readonly<Record<string, string>>;
}

export interface HomeMiniFovProps {
  readonly smartScopes: readonly SmartTelescopeItem[];
  readonly fovBasePath: string;
  readonly rigBasePath: string;
  readonly labels: HomeMiniFovLabels;
}

const HERO_TARGET_IDS = ["m31", "m42", "m45", "ngc7000", "full-moon"] as const;

const CHANNEL_COLORS = ["var(--fov-ch-1)", "var(--fov-ch-2)", "var(--fov-ch-3)", "var(--fov-ch-4)"] as const;

const DEFAULT_SELECTED_SLUGS = ["zwo-seestar-s50", "dwarflab-dwarf-3", "vaonis-vespera-ii"] as const;

interface PlacedLabel {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly textAnchor: "start" | "end";
  readonly textX: number;
  readonly anchorX: number;
  readonly anchorY: number;
}

/**
 * Collision-free corner docking for up to 4 nested FOV frame labels in the compact homepage SVG viewport.
 */
function placeCornerLabels(
  frames: readonly {
    readonly cx: number;
    readonly cy: number;
    readonly w: number;
    readonly h: number;
    readonly label: string;
  }[],
  viewW: number,
  viewH: number,
): readonly PlacedLabel[] {
  const pillH = 20;
  const pad = 6;
  const placed: PlacedLabel[] = [];

  const overlaps = (ax: number, ay: number, aw: number, ah: number, b: PlacedLabel): boolean =>
    ax < b.x + b.width + 4 && ax + aw + 4 > b.x && ay < b.y + b.height + 3 && ay + ah + 3 > b.y;

  frames.forEach((frame, index) => {
    const estW = Math.min(156, Math.max(76, frame.label.length * 6.8 + 16));
    const left = frame.cx - frame.w / 2;
    const right = frame.cx + frame.w / 2;
    const top = frame.cy - frame.h / 2;
    const bottom = frame.cy + frame.h / 2;

    // 4 preferred outer corners: TL, TR, BL, BR
    const corners: readonly {
      readonly x: number;
      readonly y: number;
      readonly anchorX: number;
      readonly anchorY: number;
      readonly align: "start" | "end";
    }[] = [
      { x: left, y: top - pillH - 4, anchorX: left, anchorY: top, align: "start" },
      { x: right - estW, y: top - pillH - 4, anchorX: right, anchorY: top, align: "end" },
      { x: left, y: bottom + 4, anchorX: left, anchorY: bottom, align: "start" },
      { x: right - estW, y: bottom + 4, anchorX: right, anchorY: bottom, align: "end" },
    ];

    const preferred = corners[index % 4]!;
    const chosenX = Math.max(pad, Math.min(viewW - estW - pad, preferred.x));
    let chosenY = Math.max(pad, Math.min(viewH - pillH - pad, preferred.y));

    // Step vertically if colliding with an earlier label
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const hit = placed.some((p) => overlaps(chosenX, chosenY, estW, pillH, p));
      if (!hit) break;
      const dir = index % 4 < 2 ? 1 : -1;
      chosenY = Math.max(pad, Math.min(viewH - pillH - pad, chosenY + dir * (pillH + 4)));
    }

    placed.push({
      x: chosenX,
      y: chosenY,
      width: estW,
      height: pillH,
      textAnchor: "start",
      textX: chosenX + 8,
      anchorX: preferred.anchorX,
      anchorY: preferred.anchorY,
    });
  });

  return placed;
}

export function HomeMiniFov({ smartScopes, fovBasePath, rigBasePath, labels }: HomeMiniFovProps) {
  const defaultSlugs = React.useMemo(() => {
    const available = new Set(smartScopes.map((s) => s.slug));
    const picked = DEFAULT_SELECTED_SLUGS.filter((slug) => available.has(slug));
    if (picked.length > 0) return picked;
    return smartScopes.slice(0, 3).map((s) => s.slug);
  }, [smartScopes]);

  const [targetId, setTargetId] = React.useState<string>("m31");
  const [selectedSlugs, setSelectedSlugs] = React.useState<readonly string[]>(defaultSlugs);
  const [mosaic, setMosaic] = React.useState(false);

  const target: DeepSkyTarget = React.useMemo(
    () => getDeepSkyTargetById(targetId) ?? getDeepSkyTargetById("m31")!,
    [targetId],
  );

  const selectedItems = React.useMemo(() => {
    const bySlug = new Map(smartScopes.map((s) => [s.slug, s]));
    const resolved = selectedSlugs
      .map((slug) => bySlug.get(slug))
      .filter((item): item is SmartTelescopeItem => item !== undefined);
    return resolved.length > 0 ? resolved : smartScopes.slice(0, 1);
  }, [smartScopes, selectedSlugs]);

  const comparison = React.useMemo(
    () =>
      compareSmartTelescopes(selectedItems, target, {
        mode: mosaic ? "mosaic_2x2" : "native",
      }),
    [selectedItems, target, mosaic],
  );

  const toggleScope = (slug: string) => {
    setSelectedSlugs((prev) => {
      if (prev.includes(slug)) {
        return prev.length > 1 ? prev.filter((s) => s !== slug) : prev;
      }
      if (prev.length >= 4) {
        return [...prev.slice(1), slug];
      }
      return [...prev, slug];
    });
  };

  // Compute SVG scale so both the target and all selected FOV rectangles sit comfortably inside 640x380
  const viewW = 640;
  const viewH = 380;
  const cx = viewW / 2;
  const cy = viewH / 2;

  const maxSpanW = Math.max(
    target.angularWidthDeg * 1.15,
    ...comparison.entries.map((e) => e.activeFrame.widthDeg),
    0.8,
  );
  const maxSpanH = Math.max(
    target.angularHeightDeg * 1.15,
    ...comparison.entries.map((e) => e.activeFrame.heightDeg),
    0.8,
  );

  const pxPerDeg = Math.min((viewW * 0.72) / maxSpanW, (viewH * 0.68) / maxSpanH);
  const targetPxW = Math.max(28, target.angularWidthDeg * pxPerDeg);
  const targetPxH = Math.max(28, target.angularHeightDeg * pxPerDeg);
  const targetImgBox = Math.max(targetPxW, targetPxH) * 1.25;

  const frameGeoms = comparison.entries.map((entry, idx) => ({
    slug: entry.item.slug,
    name: entry.item.name,
    color: CHANNEL_COLORS[idx % CHANNEL_COLORS.length]!,
    cx,
    cy,
    w: Math.max(18, entry.activeFrame.widthDeg * pxPerDeg),
    h: Math.max(14, entry.activeFrame.heightDeg * pxPerDeg),
    label: entry.item.name,
    entry,
  }));

  const labelBoxes = placeCornerLabels(frameGeoms, viewW, viewH);

  // Build live deep link to /fov-simulator carrying current hero selections
  const fullFovHref = `${fovBasePath}?${encodeFovShareParams({
    mode: "smart",
    smartSlugs: selectedItems.map((i) => i.slug),
    targetId: target.id,
    mosaic: mosaic ? "2x2" : "native",
    rotationDeg: 0,
  })}`;

  return (
    <div className="rounded-2xl border border-border bg-card p-4 shadow-pill sm:p-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[310px_minmax(0,1fr)]">
        {/* Left Control Column */}
        <div className="flex flex-col justify-between gap-5">
          <div className="flex flex-col gap-4">
            {/* Target selector */}
            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                {labels.targetLabel}
              </span>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label={labels.targetLabel}>
                {HERO_TARGET_IDS.map((id) => {
                  const active = id === target.id;
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setTargetId(id)}
                      className={cn(
                        "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                        active
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-input bg-card text-foreground hover:border-foreground",
                      )}
                    >
                      {labels.targetShortNames[id] ?? id.toUpperCase()}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Smart Scope selector (up to 4) */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  {labels.scopesLabel}
                </span>
                <span className="font-mono text-xs text-muted-foreground tabular-nums">{selectedItems.length}/4</span>
              </div>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-1">
                {smartScopes.map((scope) => {
                  const activeIndex = selectedItems.findIndex((item) => item.slug === scope.slug);
                  const isSelected = activeIndex >= 0;
                  const channelColor = isSelected ? CHANNEL_COLORS[activeIndex % CHANNEL_COLORS.length] : undefined;
                  return (
                    <button
                      key={scope.slug}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => toggleScope(scope.slug)}
                      className={cn(
                        "flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors",
                        isSelected
                          ? "border-foreground bg-secondary/70 text-foreground"
                          : "border-input bg-card text-muted-foreground hover:border-foreground/50 hover:text-foreground",
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span
                          className="grid size-4 shrink-0 place-items-center rounded-full border border-input"
                          style={
                            isSelected
                              ? { backgroundColor: channelColor, borderColor: channelColor, color: "var(--card)" }
                              : undefined
                          }
                        >
                          {isSelected ? <CheckIcon className="size-2.5" strokeWidth={3} aria-hidden="true" /> : null}
                        </span>
                        <span className="truncate text-sm font-medium text-foreground">{scope.name}</span>
                      </span>
                      <span className="shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
                        {roundTo(scope.specs.apertureMm, 0)}mm
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2x2 Mosaic Toggle */}
            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-input bg-background/60 px-3.5 py-2.5 select-none">
              <span className="text-sm font-medium text-foreground">{labels.mosaicLabel}</span>
              <Switch checked={mosaic} onCheckedChange={setMosaic} aria-label={labels.mosaicLabel} />
            </label>
          </div>
        </div>

        {/* Right Live Sky Viewport + Readouts + Dual CTAs */}
        <div className="flex min-w-0 flex-col justify-between gap-4">
          <div className="relative overflow-hidden rounded-xl border border-border bg-sky-canvas">
            <svg
              viewBox={`0 0 ${String(viewW)} ${String(viewH)}`}
              role="img"
              aria-label={`${target.defaultName} FOV comparison`}
              className="block aspect-[16/9.5] w-full select-none"
            >
              <defs>
                <radialGradient id="agw-mini-vignette" cx="50%" cy="50%" r="50%">
                  <stop offset="55%" stopColor="#ffffff" stopOpacity="1" />
                  <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
                </radialGradient>
                <mask id="agw-mini-target-mask">
                  <rect
                    x={cx - targetImgBox / 2}
                    y={cy - targetImgBox / 2}
                    width={targetImgBox}
                    height={targetImgBox}
                    fill="url(#agw-mini-vignette)"
                  />
                </mask>
              </defs>

              {/* Subtle center axis */}
              <g stroke="var(--sky-hud-fg)" strokeOpacity="0.12" strokeWidth="0.75">
                <line x1={cx} y1={16} x2={cx} y2={viewH - 16} strokeDasharray="4 4" />
                <line x1={16} y1={cy} x2={viewW - 16} y2={cy} strokeDasharray="4 4" />
              </g>

              {/* High-resolution real deep-sky target photo preserving aspect ratio */}
              <image
                data-slot="sky-target-image"
                href={`/images/targets/${target.id}.webp`}
                x={cx - targetImgBox / 2}
                y={cy - targetImgBox / 2}
                width={targetImgBox}
                height={targetImgBox}
                preserveAspectRatio="xMidYMid meet"
                mask="url(#agw-mini-target-mask)"
                opacity="0.94"
              />

              {/* Overlaid Smart Telescope Frames */}
              {frameGeoms.map((frame) => (
                <g key={frame.slug}>
                  <rect
                    x={frame.cx - frame.w / 2}
                    y={frame.cy - frame.h / 2}
                    width={frame.w}
                    height={frame.h}
                    fill={frame.color}
                    fillOpacity="0.07"
                    stroke={frame.color}
                    strokeWidth="2"
                    strokeDasharray={mosaic && frame.entry.activeModeApplied !== "native" ? "6 3" : undefined}
                    rx="2"
                  />
                </g>
              ))}

              {/* Collision-free corner labels */}
              {frameGeoms.map((frame, index) => {
                const box = labelBoxes[index]!;
                return (
                  <g key={`lbl-${frame.slug}`}>
                    <rect
                      x={box.x}
                      y={box.y}
                      width={box.width}
                      height={box.height}
                      rx="10"
                      fill="var(--sky-canvas)"
                      fillOpacity="0.88"
                      stroke={frame.color}
                      strokeWidth="1.25"
                    />
                    <circle cx={box.x + 9} cy={box.y + box.height / 2} r="3.2" fill={frame.color} />
                    <text
                      x={box.x + 17}
                      y={box.y + 13.5}
                      fill="var(--sky-hud-fg)"
                      fontSize="11"
                      fontWeight="600"
                      fontFamily="var(--font-sans)"
                    >
                      {frame.name}
                    </text>
                  </g>
                );
              })}

              {/* Top-left target readout */}
              <text
                x={14}
                y={22}
                fill="var(--sky-hud-fg)"
                fillOpacity="0.82"
                fontSize="11"
                fontWeight="600"
                fontFamily="var(--font-mono)"
              >
                {target.catalogCode} · {roundTo(target.angularWidthDeg, 2)}° × {roundTo(target.angularHeightDeg, 2)}°
              </text>
            </svg>
          </div>

          {/* Concise Coverage Verdict Row */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {comparison.entries.slice(0, 3).map((entry, idx) => {
              const color = CHANNEL_COLORS[idx % CHANNEL_COLORS.length]!;
              const verdictText = !entry.activeFrame.isCropped
                ? mosaic && entry.activeModeApplied === "mosaic_2x2"
                  ? labels.fitsMosaic
                  : labels.fitsNative
                : labels.croppedTarget;
              return (
                <div
                  key={entry.item.slug}
                  className="flex min-w-0 flex-col gap-0.5 rounded-xl border border-border bg-background/60 px-3 py-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
                      <span className="truncate text-xs font-semibold text-foreground">{entry.item.name}</span>
                    </span>
                    <span className="shrink-0 font-mono text-[11px] font-medium text-foreground tabular-nums">
                      {Math.round(entry.activeFrame.targetCapturedPct)}%
                    </span>
                  </div>
                  <span className="truncate font-mono text-[11px] text-muted-foreground tabular-nums">
                    {formatFovDimensions(entry.activeFrame.widthDeg, entry.activeFrame.heightDeg, 2)} · {verdictText}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Dual Workbench Action Buttons */}
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <Button asChild variant="brand" size="lg" className="h-11 flex-1 rounded-xl font-semibold">
              <Link href={fullFovHref}>
                <CrosshairIcon className="size-4" aria-hidden="true" />
                <span>{labels.ctaFov}</span>
                <ArrowRightIcon className="size-4" aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg" className="h-11 flex-1 rounded-xl font-semibold">
              <Link href={rigBasePath}>
                <WrenchIcon className="size-4" aria-hidden="true" />
                <span>{labels.ctaRig}</span>
                <ArrowRightIcon className="size-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
