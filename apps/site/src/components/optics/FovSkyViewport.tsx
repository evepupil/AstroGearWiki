"use client";

import * as React from "react";
import { CompassIcon, Grid3X3Icon, ImageIcon, Maximize2Icon, MinusIcon, PlusIcon, RotateCcwIcon } from "lucide-react";
import type { DeepSkyTarget } from "@astrogear/astro-core";
import { Button, Slider, cn } from "@/components/ui";

export type FovChannelIndex = 0 | 1 | 2 | 3;

export interface FovOverlayFrame {
  readonly id: string;
  readonly label: string;
  readonly shortLabel: string;
  readonly channelIndex: FovChannelIndex;
  readonly widthDeg: number;
  readonly heightDeg: number;
  readonly mosaicWidthDeg?: number | undefined;
  readonly mosaicHeightDeg?: number | undefined;
  readonly showMosaic?: boolean | undefined;
  readonly pixelScaleArcsecPerPx?: number | undefined;
  readonly subtitle?: string | undefined;
}

export interface FovViewportLabels {
  readonly gridToggle: string;
  readonly skyBgToggle: string;
  readonly rotationLabel: string;
  readonly resetRotation: string;
  readonly zoomLabel: string;
  readonly fitView: string;
  readonly mosaicShort: string;
  readonly dragToRotate: string;
}

export interface FovSkyViewportProps {
  readonly target: DeepSkyTarget;
  readonly targetName: string;
  readonly frames: readonly FovOverlayFrame[];
  readonly rotationDeg: number;
  readonly onRotationChange?: ((nextDeg: number) => void) | undefined;
  readonly showGrid: boolean;
  readonly onShowGridChange?: ((next: boolean) => void) | undefined;
  readonly showSkyBackground: boolean;
  readonly onShowSkyBackgroundChange?: ((next: boolean) => void) | undefined;
  readonly ariaSummary: string;
  readonly labels: FovViewportLabels;
  readonly className?: string | undefined;
}

/**
 * Exact body-to-canvas fill fraction inside each generated 800x800 target WebP
 * (derived from packages/build/src/exporter/image-pipeline.ts) so overlay rectangles
 * match true angular dimensions on every celestial target.
 */
export const TARGET_IMAGE_FILL_FRACTION: Readonly<Record<string, number>> = {
  m31: 0.74,
  m42: 0.68,
  m45: 0.68,
  ngc7000: 0.64,
  ngc2244: 0.7,
  "full-moon": 0.59,
  ic1805: 0.62,
  m51: 0.56,
};

/**
 * Native width/height aspect ratios of the public-domain / CC real deep-sky target
 * photographs so the elliptical radial feather mask hugs all 4 borders seamlessly
 * while `preserveAspectRatio="xMidYMid meet"` guarantees zero stretching.
 */
export const TARGET_IMAGE_ASPECT_RATIO: Readonly<Record<string, number>> = {
  m31: 1920 / 1261,
  m42: 1920 / 1920,
  m45: 1920 / 1384,
  ngc7000: 1920 / 1316,
  ngc2244: 1920 / 1634,
  "full-moon": 1920 / 1825,
  ic1805: 1920 / 1447,
  m51: 1920 / 1332,
};

export const FOV_CHANNEL_CSS_VARS: readonly [string, string, string, string] = [
  "var(--fov-ch-1)",
  "var(--fov-ch-2)",
  "var(--fov-ch-3)",
  "var(--fov-ch-4)",
];

const SVG_WIDTH = 960;
const SVG_HEIGHT = 600;
const CENTER_X = SVG_WIDTH / 2;
const CENTER_Y = SVG_HEIGHT / 2;
const VIEWPORT_ASPECT = SVG_WIDTH / SVG_HEIGHT;

const GRID_STEPS_DEG: readonly number[] = [
  1 / 60, // 1'
  2 / 60, // 2'
  5 / 60, // 5'
  10 / 60, // 10'
  15 / 60, // 15'
  30 / 60, // 30'
  1,
  2,
  5,
  10,
  15,
];

interface BackgroundStar {
  readonly x: number;
  readonly y: number;
  readonly r: number;
  readonly opacity: number;
}

const BACKGROUND_STARS: readonly BackgroundStar[] = (() => {
  const stars: BackgroundStar[] = [];
  let state = 0x9e3779b9;
  const nextRand = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = 0; i < 140; i += 1) {
    const x = nextRand() * SVG_WIDTH;
    const y = nextRand() * SVG_HEIGHT;
    const bright = nextRand();
    const r = bright > 0.94 ? 1.45 : bright > 0.72 ? 0.95 : 0.55;
    const opacity = bright > 0.94 ? 0.62 : bright > 0.72 ? 0.36 : 0.18;
    stars.push({
      x: Math.round(x * 10) / 10,
      y: Math.round(y * 10) / 10,
      r,
      opacity,
    });
  }
  return stars;
})();

export function getTargetImageAngularDeg(target: DeepSkyTarget): number {
  const fillFraction = TARGET_IMAGE_FILL_FRACTION[target.id] ?? 0.68;
  const majorDeg = Math.max(target.angularWidthDeg, target.angularHeightDeg, 0.05);
  return majorDeg / fillFraction;
}

export interface PositionedFrameLabel {
  readonly frameId: string;
  readonly channelIndex: FovChannelIndex;
  readonly tagText: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly anchorX: number;
  readonly anchorY: number;
  readonly leaderEndX: number;
  readonly leaderEndY: number;
  readonly needsLeader: boolean;
}

export interface FrameLabelLayoutInput {
  readonly id: string;
  readonly channelIndex: FovChannelIndex;
  readonly tagText: string;
  readonly outerWidthPx: number;
  readonly outerHeightPx: number;
  readonly tagWidth: number;
  readonly tagHeight: number;
}

type CornerSlot = "tl" | "tr" | "bl" | "br";

const CORNER_PREFERENCE_BY_RANK: readonly (readonly CornerSlot[])[] = [
  ["tl", "tr", "bl", "br"],
  ["tr", "tl", "br", "bl"],
  ["bl", "br", "tl", "tr"],
  ["br", "bl", "tr", "tl"],
];

interface RectBox {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

function rectsOverlap(a: RectBox, b: RectBox, pad: number): boolean {
  return (
    a.x < b.x + b.width + pad && a.x + a.width + pad > b.x && a.y < b.y + b.height + pad && a.y + a.height + pad > b.y
  );
}

function clampNum(value: number, min: number, max: number): number {
  if (max < min) {
    return min;
  }
  return Math.max(min, Math.min(max, value));
}

export function estimateMonospaceTagWidth(text: string, charPx = 6.7, paddingPx = 28, maxWidth = 340): number {
  let textWidth = 0;
  for (const ch of text) {
    textWidth += ch.charCodeAt(0) > 0x2e7f ? charPx * 1.75 : charPx;
  }
  return Math.min(maxWidth, Math.max(118, Math.ceil(textWidth + paddingPx)));
}

/**
 * Deterministic 4-corner docking + vertical stagger collision solver for up to 4
 * concentric FOV overlay frames. Works in upright viewport coordinates so labels
 * stay readable at any framing rotation and never overlap each other or HUD elements.
 */
export function computeAntiCollisionFrameLabels(params: {
  readonly items: readonly FrameLabelLayoutInput[];
  readonly centerX: number;
  readonly centerY: number;
  readonly rotationDeg: number;
  readonly canvasWidth: number;
  readonly canvasHeight: number;
  readonly handleExclusion?: { readonly x: number; readonly y: number; readonly radius: number } | undefined;
  readonly margin?:
    { readonly top: number; readonly bottom: number; readonly left: number; readonly right: number } | undefined;
  readonly stepY?: number | undefined;
}): readonly PositionedFrameLabel[] {
  const margin = params.margin ?? { top: 24, bottom: 48, left: 12, right: 12 };
  const stepY = params.stepY ?? 26;
  const pad = 5;
  const rad = (params.rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  const rotatePt = (dx: number, dy: number): { readonly x: number; readonly y: number } => ({
    x: params.centerX + dx * cos - dy * sin,
    y: params.centerY + dx * sin + dy * cos,
  });

  // Sort by outer frame area descending so outermost frames claim outer corners first.
  const ranked = params.items
    .map((item, originalIndex) => ({
      item,
      originalIndex,
      area: item.outerWidthPx * item.outerHeightPx,
    }))
    .sort((a, b) => {
      if (Math.abs(b.area - a.area) > 1) {
        return b.area - a.area;
      }
      return a.originalIndex - b.originalIndex;
    });

  const placedBoxes: RectBox[] = [];
  if (params.handleExclusion !== undefined) {
    const r = params.handleExclusion.radius;
    placedBoxes.push({
      x: params.handleExclusion.x - r,
      y: params.handleExclusion.y - r,
      width: r * 2,
      height: r * 2,
    });
  }

  const staggerMultipliers = [0, 1, 2, 3, -1, -2, -3, 4, -4, 5, -5, 6, -6];
  const resultsByIndex = new Array<PositionedFrameLabel>(params.items.length);

  ranked.forEach((entry, rankIdx) => {
    const { item, originalIndex } = entry;
    const halfW = item.outerWidthPx / 2;
    const halfH = item.outerHeightPx / 2;

    const rawCorners = [
      rotatePt(-halfW, -halfH),
      rotatePt(halfW, -halfH),
      rotatePt(-halfW, halfH),
      rotatePt(halfW, halfH),
    ];

    // Map rotated corners to visual viewport quadrants (TL, TR, BL, BR).
    const sortedByY = [...rawCorners].sort((a, b) => a.y - b.y);
    const topPair = sortedByY.slice(0, 2).sort((a, b) => a.x - b.x);
    const botPair = sortedByY.slice(2, 4).sort((a, b) => a.x - b.x);
    const corners: Record<CornerSlot, { readonly x: number; readonly y: number }> = {
      tl: topPair[0]!,
      tr: topPair[1]!,
      bl: botPair[0]!,
      br: botPair[1]!,
    };

    const preferredCorners = CORNER_PREFERENCE_BY_RANK[rankIdx % CORNER_PREFERENCE_BY_RANK.length]!;
    const minX = margin.left;
    const maxX = Math.max(minX, params.canvasWidth - margin.right - item.tagWidth);
    const minY = margin.top;
    const maxY = Math.max(minY, params.canvasHeight - margin.bottom - item.tagHeight);

    let chosenBox: RectBox | null = null;
    let chosenCorner: { readonly x: number; readonly y: number } = corners[preferredCorners[0]!];

    const buildXCandidates = (slot: CornerSlot, cornerX: number): readonly number[] => {
      const isLeft = slot === "tl" || slot === "bl";
      const primaryX = clampNum(isLeft ? cornerX : cornerX - item.tagWidth, minX, maxX);
      const list = [primaryX];
      if (params.handleExclusion !== undefined) {
        const hx = params.handleExclusion.x;
        const hr = params.handleExclusion.radius + pad + 2;
        const nudged = isLeft ? clampNum(hx - hr - item.tagWidth, minX, maxX) : clampNum(hx + hr, minX, maxX);
        if (Math.abs(nudged - primaryX) > 2 && Math.abs(nudged - primaryX) < 96) {
          list.push(nudged);
        }
      }
      return list;
    };

    // Pass 1: try direct zero-offset docking across preferred corners (with optional slight handle-clearing X nudge).
    pass1: for (const slot of preferredCorners) {
      const corner = corners[slot];
      const isTop = slot === "tl" || slot === "tr";
      const candY = clampNum(isTop ? corner.y - item.tagHeight - 6 : corner.y + 6, minY, maxY);
      for (const candX of buildXCandidates(slot, corner.x)) {
        const cand: RectBox = { x: candX, y: candY, width: item.tagWidth, height: item.tagHeight };
        if (!placedBoxes.some((existing) => rectsOverlap(cand, existing, pad))) {
          chosenBox = cand;
          chosenCorner = corner;
          break pass1;
        }
      }
    }

    // Pass 2: vertical stagger along outward direction if all direct corners collided.
    if (chosenBox === null) {
      pass2: for (const slot of preferredCorners) {
        const corner = corners[slot];
        const isTop = slot === "tl" || slot === "tr";
        const baseY = isTop ? corner.y - item.tagHeight - 6 : corner.y + 6;
        const outDirY = isTop ? -1 : 1;
        const xCandidates = buildXCandidates(slot, corner.x);

        for (const mult of staggerMultipliers) {
          if (mult === 0) {
            continue;
          }
          const candY = clampNum(baseY + mult * outDirY * stepY, minY, maxY);
          for (const candX of xCandidates) {
            const cand: RectBox = { x: candX, y: candY, width: item.tagWidth, height: item.tagHeight };
            if (!placedBoxes.some((existing) => rectsOverlap(cand, existing, pad))) {
              chosenBox = cand;
              chosenCorner = corner;
              break pass2;
            }
          }
        }
      }
    }

    // Guaranteed fallback scan if every preferred slot was saturated.
    if (chosenBox === null) {
      const fallbackCorner = corners[preferredCorners[0]!];
      const isLeft = preferredCorners[0] === "tl" || preferredCorners[0] === "bl";
      const baseX = clampNum(isLeft ? fallbackCorner.x : fallbackCorner.x - item.tagWidth, minX, maxX);
      let fallbackY = minY;
      for (let y = minY; y <= maxY; y += stepY) {
        const cand: RectBox = { x: baseX, y, width: item.tagWidth, height: item.tagHeight };
        if (!placedBoxes.some((existing) => rectsOverlap(cand, existing, pad))) {
          fallbackY = y;
          break;
        }
      }
      chosenBox = { x: baseX, y: fallbackY, width: item.tagWidth, height: item.tagHeight };
      chosenCorner = fallbackCorner;
    }

    placedBoxes.push(chosenBox);

    const anchorX = clampNum(chosenCorner.x, 4, params.canvasWidth - 4);
    const anchorY = clampNum(chosenCorner.y, 4, params.canvasHeight - 4);
    const edgeGapX = Math.max(0, chosenBox.x - anchorX, anchorX - (chosenBox.x + chosenBox.width));
    const edgeGapY = Math.max(0, chosenBox.y - anchorY, anchorY - (chosenBox.y + chosenBox.height));
    const edgeDist = Math.hypot(edgeGapX, edgeGapY);
    const leaderEndX = clampNum(anchorX, chosenBox.x + 6, chosenBox.x + chosenBox.width - 6);
    const leaderEndY = clampNum(anchorY, chosenBox.y, chosenBox.y + chosenBox.height);

    resultsByIndex[originalIndex] = {
      frameId: item.id,
      channelIndex: item.channelIndex,
      tagText: item.tagText,
      x: Math.round(chosenBox.x * 10) / 10,
      y: Math.round(chosenBox.y * 10) / 10,
      width: item.tagWidth,
      height: item.tagHeight,
      anchorX: Math.round(anchorX * 10) / 10,
      anchorY: Math.round(anchorY * 10) / 10,
      leaderEndX: Math.round(leaderEndX * 10) / 10,
      leaderEndY: Math.round(leaderEndY * 10) / 10,
      needsLeader: edgeDist > 12,
    };
  });

  return resultsByIndex;
}

export function computeViewportSpanDeg(
  target: DeepSkyTarget,
  frames: readonly FovOverlayFrame[],
  zoomMultiplier = 1,
): { readonly spanWidthDeg: number; readonly spanHeightDeg: number } {
  const targetMaxDeg = Math.max(target.angularWidthDeg, target.angularHeightDeg, 0.1);
  let maxNeededHeightDeg = targetMaxDeg * 1.5;
  let maxNeededWidthDeg = targetMaxDeg * 1.5 * VIEWPORT_ASPECT;

  for (const frame of frames) {
    const activeW = frame.showMosaic && frame.mosaicWidthDeg !== undefined ? frame.mosaicWidthDeg : frame.widthDeg;
    const activeH = frame.showMosaic && frame.mosaicHeightDeg !== undefined ? frame.mosaicHeightDeg : frame.heightDeg;
    const diag = Math.hypot(activeW, activeH);
    maxNeededHeightDeg = Math.max(maxNeededHeightDeg, diag * 1.22, activeH * 1.52);
    maxNeededWidthDeg = Math.max(maxNeededWidthDeg, diag * 1.22, activeW * 1.38);
  }

  const baseHeightDeg = Math.max(maxNeededHeightDeg, maxNeededWidthDeg / VIEWPORT_ASPECT, 0.12);
  const clampedZoom = Math.min(3, Math.max(0.45, zoomMultiplier));
  const spanHeightDeg = baseHeightDeg / clampedZoom;
  const spanWidthDeg = spanHeightDeg * VIEWPORT_ASPECT;
  return { spanWidthDeg, spanHeightDeg };
}

export function computeGridStepDeg(spanHeightDeg: number): number {
  const idealStep = spanHeightDeg / 5.5;
  for (const candidate of GRID_STEPS_DEG) {
    if (candidate >= idealStep) {
      return candidate;
    }
  }
  return 15;
}

export function formatAngularTick(deg: number): string {
  const abs = Math.abs(deg);
  const sign = deg > 0 ? "+" : deg < 0 ? "−" : "";
  if (abs === 0) {
    return "0°";
  }
  if (abs < 1) {
    const arcmin = Math.round(abs * 60 * 10) / 10;
    return `${sign}${arcmin % 1 === 0 ? String(Math.round(arcmin)) : arcmin.toFixed(1)}'`;
  }
  const rounded = Math.round(abs * 100) / 100;
  return `${sign}${rounded % 1 === 0 ? String(Math.round(rounded)) : rounded.toFixed(1)}°`;
}

export function formatFovCompact(widthDeg: number, heightDeg: number): string {
  if (widthDeg < 0.75 && heightDeg < 0.75) {
    return `${(widthDeg * 60).toFixed(1)}' × ${(heightDeg * 60).toFixed(1)}'`;
  }
  return `${widthDeg.toFixed(2)}° × ${heightDeg.toFixed(2)}°`;
}

function normalizeAngleDeg(deg: number): number {
  const mod = ((Math.round(deg) % 360) + 360) % 360;
  return mod;
}

export function FovSkyViewport({
  target,
  targetName,
  frames,
  rotationDeg,
  onRotationChange,
  showGrid,
  onShowGridChange,
  showSkyBackground,
  onShowSkyBackgroundChange,
  ariaSummary,
  labels,
  className,
}: FovSkyViewportProps) {
  const [zoomState, setZoomState] = React.useState<{ readonly targetId: string; readonly value: number }>({
    targetId: target.id,
    value: 1,
  });
  const zoom = zoomState.targetId === target.id ? zoomState.value : 1;
  const setZoom = React.useCallback(
    (updater: number | ((prev: number) => number)) => {
      setZoomState((prev) => {
        const current = prev.targetId === target.id ? prev.value : 1;
        const next = typeof updater === "function" ? updater(current) : updater;
        return { targetId: target.id, value: next };
      });
    },
    [target.id],
  );
  const [isDraggingRotate, setIsDraggingRotate] = React.useState(false);
  const svgRef = React.useRef<SVGSVGElement | null>(null);
  const maskId = React.useId();

  const { spanWidthDeg, spanHeightDeg } = React.useMemo(
    () => computeViewportSpanDeg(target, frames, zoom),
    [target, frames, zoom],
  );

  const pxPerDeg = SVG_HEIGHT / spanHeightDeg;
  const gridStepDeg = React.useMemo(() => computeGridStepDeg(spanHeightDeg), [spanHeightDeg]);

  const targetImgDeg = getTargetImageAngularDeg(target);
  const targetImgSizePx = targetImgDeg * pxPerDeg;
  const targetAspect = TARGET_IMAGE_ASPECT_RATIO[target.id] ?? 1;
  const targetImgW = targetAspect >= 1 ? targetImgSizePx : targetImgSizePx * targetAspect;
  const targetImgH = targetAspect >= 1 ? targetImgSizePx / targetAspect : targetImgSizePx;

  const visibleFrames = frames.slice(0, 4);

  // Determine the outermost active height for placing the interactive rotation grip handle.
  const handleRadiusPx = React.useMemo(() => {
    let maxHalfH = 72;
    for (const frame of visibleFrames) {
      const hDeg = frame.showMosaic && frame.mosaicHeightDeg !== undefined ? frame.mosaicHeightDeg : frame.heightDeg;
      maxHalfH = Math.max(maxHalfH, (hDeg * pxPerDeg) / 2);
    }
    return Math.min(CENTER_Y - 26, Math.max(54, maxHalfH + 22));
  }, [visibleFrames, pxPerDeg]);

  const updateAngleFromPointer = React.useCallback(
    (clientX: number, clientY: number) => {
      if (!onRotationChange || !svgRef.current) {
        return;
      }
      const rect = svgRef.current.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) {
        return;
      }
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      // 0 deg points straight up (-Y); clockwise increases angle.
      const rad = Math.atan2(clientX - cx, -(clientY - cy));
      const deg = normalizeAngleDeg((rad * 180) / Math.PI);
      onRotationChange(deg);
    },
    [onRotationChange],
  );

  const handleRotatePointerDown = (event: React.PointerEvent<SVGGElement>) => {
    if (!onRotationChange) {
      return;
    }
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    setIsDraggingRotate(true);
    updateAngleFromPointer(event.clientX, event.clientY);
  };

  const handleRotatePointerMove = (event: React.PointerEvent<SVGGElement>) => {
    if (!isDraggingRotate) {
      return;
    }
    updateAngleFromPointer(event.clientX, event.clientY);
  };

  const handleRotatePointerUp = (event: React.PointerEvent<SVGGElement>) => {
    if (!isDraggingRotate) {
      return;
    }
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    setIsDraggingRotate(false);
  };

  // Compute grid lines centered on (0, 0).
  const gridTicks = React.useMemo(() => {
    const xTicks: number[] = [];
    const yTicks: number[] = [];
    const maxHalfX = spanWidthDeg / 2;
    const maxHalfY = spanHeightDeg / 2;

    for (let k = 1; k * gridStepDeg < maxHalfX; k += 1) {
      xTicks.push(-k * gridStepDeg, k * gridStepDeg);
    }
    for (let k = 1; k * gridStepDeg < maxHalfY; k += 1) {
      yTicks.push(-k * gridStepDeg, k * gridStepDeg);
    }
    return { xTicks, yTicks };
  }, [spanWidthDeg, spanHeightDeg, gridStepDeg]);

  // Scale bar length equal to 1 gridStepDeg (clamped between 60px and 180px).
  const scaleBar = React.useMemo(() => {
    let barDeg = gridStepDeg;
    if (barDeg * pxPerDeg < 58) {
      barDeg *= 2;
    } else if (barDeg * pxPerDeg > 190) {
      barDeg /= 2;
    }
    const barPx = Math.max(44, Math.min(200, barDeg * pxPerDeg));
    const label = formatAngularTick(barDeg).replace(/^\+/, "");
    return { barPx, label };
  }, [gridStepDeg, pxPerDeg]);

  const targetEllipseRx = (target.angularWidthDeg * pxPerDeg) / 2;
  const targetEllipseRy = (target.angularHeightDeg * pxPerDeg) / 2;

  const positionedLabels = React.useMemo(() => {
    const rotRad = (rotationDeg * Math.PI) / 180;
    const handleExclusion =
      onRotationChange && visibleFrames.length > 0
        ? {
            x: CENTER_X + Math.sin(rotRad) * handleRadiusPx,
            y: CENTER_Y - Math.cos(rotRad) * handleRadiusPx,
            radius: 17,
          }
        : undefined;

    const layoutItems: FrameLabelLayoutInput[] = visibleFrames.map((frame) => {
      const hasMosaic =
        Boolean(frame.showMosaic) && frame.mosaicWidthDeg !== undefined && frame.mosaicHeightDeg !== undefined;
      const activeW = hasMosaic ? (frame.mosaicWidthDeg ?? frame.widthDeg) : frame.widthDeg;
      const activeH = hasMosaic ? (frame.mosaicHeightDeg ?? frame.heightDeg) : frame.heightDeg;
      const tagPrefix = hasMosaic ? `${labels.mosaicShort} · ` : "";
      const tagText = `${frame.shortLabel} · ${tagPrefix}${formatFovCompact(activeW, activeH)}`;
      return {
        id: frame.id,
        channelIndex: frame.channelIndex,
        tagText,
        outerWidthPx: Math.max(8, activeW * pxPerDeg),
        outerHeightPx: Math.max(8, activeH * pxPerDeg),
        tagWidth: estimateMonospaceTagWidth(tagText, 6.7, 28, 340),
        tagHeight: 22,
      };
    });

    return computeAntiCollisionFrameLabels({
      items: layoutItems,
      centerX: CENTER_X,
      centerY: CENTER_Y,
      rotationDeg,
      canvasWidth: SVG_WIDTH,
      canvasHeight: SVG_HEIGHT,
      handleExclusion,
      margin: { top: 24, bottom: 48, left: 14, right: 14 },
      stepY: 26,
    });
  }, [visibleFrames, pxPerDeg, rotationDeg, handleRadiusPx, onRotationChange, labels.mosaicShort]);

  return (
    <div className={cn("flex flex-col overflow-hidden rounded-xl border border-border bg-card", className)}>
      {/* Top Viewport HUD Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-card px-3.5 py-2.5">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
          <span className="inline-flex items-center rounded-full border border-border bg-secondary px-2.5 py-0.5 font-mono text-xs font-semibold text-foreground">
            {target.catalogCode}
          </span>
          <span className="truncate text-sm font-semibold text-foreground">{targetName}</span>
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            {target.angularWidthArcmin}&prime; × {target.angularHeightArcmin}&prime;
          </span>
          {target.raDisplay !== "Ephemeris" ? (
            <span className="hidden font-mono text-xs text-muted-foreground tabular-nums sm:inline">
              · {target.raDisplay} {target.decDisplay}
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-1.5">
          {onShowGridChange ? (
            <Button
              variant={showGrid ? "secondary" : "ghost"}
              size="xs"
              aria-pressed={showGrid}
              onClick={() => onShowGridChange(!showGrid)}
              className="rounded-full"
            >
              <Grid3X3Icon className="size-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{labels.gridToggle}</span>
            </Button>
          ) : null}
          {onShowSkyBackgroundChange ? (
            <Button
              variant={showSkyBackground ? "secondary" : "ghost"}
              size="xs"
              aria-pressed={showSkyBackground}
              onClick={() => onShowSkyBackgroundChange(!showSkyBackground)}
              className="rounded-full"
            >
              <ImageIcon className="size-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{labels.skyBgToggle}</span>
            </Button>
          ) : null}
        </div>
      </div>

      {/* Deep-Space Constant Dark Sky Canvas */}
      <div className="relative w-full overflow-hidden bg-[var(--sky-canvas)]">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${String(SVG_WIDTH)} ${String(SVG_HEIGHT)}`}
          role="img"
          aria-label={ariaSummary}
          className={cn(
            "block aspect-[16/10] w-full touch-none select-none",
            isDraggingRotate ? "cursor-grabbing" : "cursor-default",
          )}
        >
          <defs>
            <radialGradient id={`${maskId}-feather`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="white" stopOpacity="1" />
              <stop offset="72%" stopColor="white" stopOpacity="1" />
              <stop offset="88%" stopColor="white" stopOpacity="0.62" />
              <stop offset="96%" stopColor="white" stopOpacity="0.18" />
              <stop offset="100%" stopColor="white" stopOpacity="0" />
            </radialGradient>
            <mask id={`${maskId}-mask`}>
              <rect
                x={CENTER_X - targetImgW / 2}
                y={CENTER_Y - targetImgH / 2}
                width={targetImgW}
                height={targetImgH}
                fill={`url(#${maskId}-feather)`}
              />
            </mask>
          </defs>

          {/* Deep-space base fill */}
          <rect x="0" y="0" width={SVG_WIDTH} height={SVG_HEIGHT} fill="var(--sky-canvas)" />

          {/* Subtle ambient starfield outside target tile */}
          <g aria-hidden="true" style={{ color: "var(--muted-foreground)" }}>
            {BACKGROUND_STARS.map((star, index) => (
              <circle key={index} cx={star.x} cy={star.y} r={star.r} fill="currentColor" fillOpacity={star.opacity} />
            ))}
          </g>

          {/* Real angular-scaled static WebP celestial target */}
          {showSkyBackground ? (
            <g mask={`url(#${maskId}-mask)`}>
              <image
                href={`/images/targets/${target.id}.webp`}
                x={CENTER_X - targetImgW / 2}
                y={CENTER_Y - targetImgH / 2}
                width={targetImgW}
                height={targetImgH}
                preserveAspectRatio="xMidYMid meet"
                data-slot="sky-target-image"
              />
            </g>
          ) : null}

          {/* Coordinate Reticle Grid */}
          {showGrid ? (
            <g aria-hidden="true" style={{ color: "var(--muted-foreground)" }}>
              {/* Center axes */}
              <line
                x1={CENTER_X}
                y1={0}
                x2={CENTER_X}
                y2={SVG_HEIGHT}
                stroke="currentColor"
                strokeOpacity={0.28}
                strokeWidth={1}
              />
              <line
                x1={0}
                y1={CENTER_Y}
                x2={SVG_WIDTH}
                y2={CENTER_Y}
                stroke="currentColor"
                strokeOpacity={0.28}
                strokeWidth={1}
              />

              {/* Stepped angular vertical lines */}
              {gridTicks.xTicks.map((deg) => {
                const x = CENTER_X + deg * pxPerDeg;
                return (
                  <g key={`x-${deg.toFixed(4)}`}>
                    <line
                      x1={x}
                      y1={0}
                      x2={x}
                      y2={SVG_HEIGHT}
                      stroke="currentColor"
                      strokeOpacity={0.14}
                      strokeWidth={1}
                    />
                    <text
                      x={x + 4}
                      y={16}
                      fill="currentColor"
                      fillOpacity={0.68}
                      fontSize="10"
                      fontFamily="var(--font-mono)"
                    >
                      {formatAngularTick(deg)}
                    </text>
                  </g>
                );
              })}

              {/* Stepped angular horizontal lines */}
              {gridTicks.yTicks.map((deg) => {
                const y = CENTER_Y - deg * pxPerDeg;
                return (
                  <g key={`y-${deg.toFixed(4)}`}>
                    <line
                      x1={0}
                      y1={y}
                      x2={SVG_WIDTH}
                      y2={y}
                      stroke="currentColor"
                      strokeOpacity={0.14}
                      strokeWidth={1}
                    />
                    <text
                      x={8}
                      y={y - 4}
                      fill="currentColor"
                      fillOpacity={0.68}
                      fontSize="10"
                      fontFamily="var(--font-mono)"
                    >
                      {formatAngularTick(deg)}
                    </text>
                  </g>
                );
              })}

              {/* Subtle target angular envelope reference */}
              <ellipse
                cx={CENTER_X}
                cy={CENTER_Y}
                rx={Math.max(4, targetEllipseRx)}
                ry={Math.max(4, targetEllipseRy)}
                fill="none"
                stroke="currentColor"
                strokeOpacity={showSkyBackground ? 0.22 : 0.45}
                strokeWidth={1}
                strokeDasharray="3 4"
              />
            </g>
          ) : null}

          {/* Center Optical Crosshair */}
          <g aria-hidden="true" style={{ color: "var(--muted-foreground)" }}>
            <line
              x1={CENTER_X - 9}
              y1={CENTER_Y}
              x2={CENTER_X + 9}
              y2={CENTER_Y}
              stroke="currentColor"
              strokeOpacity={0.55}
              strokeWidth={1}
            />
            <line
              x1={CENTER_X}
              y1={CENTER_Y - 9}
              x2={CENTER_X}
              y2={CENTER_Y + 9}
              stroke="currentColor"
              strokeOpacity={0.55}
              strokeWidth={1}
            />
          </g>

          {/* Up to 4 Channel FOV Vector Frames (0ms Instant Rotation) */}
          <g transform={`rotate(${String(rotationDeg)} ${String(CENTER_X)} ${String(CENTER_Y)})`}>
            {visibleFrames.map((frame) => {
              const colorVar = FOV_CHANNEL_CSS_VARS[frame.channelIndex] ?? FOV_CHANNEL_CSS_VARS[0];
              const nativeW = Math.max(6, frame.widthDeg * pxPerDeg);
              const nativeH = Math.max(6, frame.heightDeg * pxPerDeg);
              const nativeX = CENTER_X - nativeW / 2;
              const nativeY = CENTER_Y - nativeH / 2;

              const hasMosaic =
                Boolean(frame.showMosaic) && frame.mosaicWidthDeg !== undefined && frame.mosaicHeightDeg !== undefined;
              const mosaicW = hasMosaic ? Math.max(8, (frame.mosaicWidthDeg ?? frame.widthDeg) * pxPerDeg) : nativeW;
              const mosaicH = hasMosaic ? Math.max(8, (frame.mosaicHeightDeg ?? frame.heightDeg) * pxPerDeg) : nativeH;
              const mosaicX = CENTER_X - mosaicW / 2;
              const mosaicY = CENTER_Y - mosaicH / 2;

              return (
                <g key={frame.id}>
                  {/* Outer 2x2 Mosaic Dashed Box */}
                  {hasMosaic ? (
                    <g>
                      <rect
                        x={mosaicX}
                        y={mosaicY}
                        width={mosaicW}
                        height={mosaicH}
                        fill={colorVar}
                        fillOpacity={0.05}
                        stroke={colorVar}
                        strokeWidth={2}
                        strokeDasharray="7 5"
                      />
                      {/* Faint 2x2 panel seam crosshairs */}
                      <line
                        x1={CENTER_X}
                        y1={mosaicY}
                        x2={CENTER_X}
                        y2={mosaicY + mosaicH}
                        stroke={colorVar}
                        strokeWidth={1}
                        strokeOpacity={0.32}
                        strokeDasharray="3 4"
                      />
                      <line
                        x1={mosaicX}
                        y1={CENTER_Y}
                        x2={mosaicX + mosaicW}
                        y2={CENTER_Y}
                        stroke={colorVar}
                        strokeWidth={1}
                        strokeOpacity={0.32}
                        strokeDasharray="3 4"
                      />
                    </g>
                  ) : null}

                  {/* Primary Solid Native Frame */}
                  <rect
                    x={nativeX}
                    y={nativeY}
                    width={nativeW}
                    height={nativeH}
                    fill={colorVar}
                    fillOpacity={hasMosaic ? 0.04 : 0.07}
                    stroke={colorVar}
                    strokeWidth={hasMosaic ? 1.5 : 2}
                    strokeOpacity={hasMosaic ? 0.85 : 1}
                  />

                  {/* Corner Precision Tick Marks */}
                  <g stroke={colorVar} strokeWidth={2.5} strokeLinecap="square">
                    <line x1={nativeX} y1={nativeY} x2={nativeX + Math.min(12, nativeW / 4)} y2={nativeY} />
                    <line x1={nativeX} y1={nativeY} x2={nativeX} y2={nativeY + Math.min(12, nativeH / 4)} />
                    <line
                      x1={nativeX + nativeW}
                      y1={nativeY + nativeH}
                      x2={nativeX + nativeW - Math.min(12, nativeW / 4)}
                      y2={nativeY + nativeH}
                    />
                    <line
                      x1={nativeX + nativeW}
                      y1={nativeY + nativeH}
                      x2={nativeX + nativeW}
                      y2={nativeY + nativeH - Math.min(12, nativeH / 4)}
                    />
                  </g>
                </g>
              );
            })}

            {/* Interactive 0ms Framing Rotation Handle */}
            {onRotationChange && visibleFrames.length > 0 ? (
              <g
                onPointerDown={handleRotatePointerDown}
                onPointerMove={handleRotatePointerMove}
                onPointerUp={handleRotatePointerUp}
                onPointerCancel={handleRotatePointerUp}
                className={isDraggingRotate ? "cursor-grabbing" : "cursor-grab"}
                role="slider"
                aria-label={labels.dragToRotate}
                aria-valuemin={0}
                aria-valuemax={359}
                aria-valuenow={rotationDeg}
              >
                <line
                  x1={CENTER_X}
                  y1={CENTER_Y - handleRadiusPx + 20}
                  x2={CENTER_X}
                  y2={CENTER_Y - handleRadiusPx}
                  stroke="var(--fov-ch-1)"
                  strokeWidth={1.5}
                  strokeDasharray="3 2"
                />
                <circle
                  cx={CENTER_X}
                  cy={CENTER_Y - handleRadiusPx}
                  r={11}
                  fill="var(--sky-canvas)"
                  fillOpacity={0.9}
                  stroke="var(--fov-ch-1)"
                  strokeWidth={2}
                />
                <circle cx={CENTER_X} cy={CENTER_Y - handleRadiusPx} r={3.5} fill="var(--fov-ch-1)" />
              </g>
            ) : null}
          </g>

          {/* Upright Anti-Collision Corner Frame Labels (Never Overlap Each Other or HUD) */}
          <g>
            {positionedLabels.map((lbl) => {
              const colorVar = FOV_CHANNEL_CSS_VARS[lbl.channelIndex] ?? FOV_CHANNEL_CSS_VARS[0];
              return (
                <g key={`label-${lbl.frameId}`}>
                  {lbl.needsLeader ? (
                    <>
                      <line
                        x1={lbl.anchorX}
                        y1={lbl.anchorY}
                        x2={lbl.leaderEndX}
                        y2={lbl.leaderEndY}
                        stroke={colorVar}
                        strokeOpacity={0.78}
                        strokeWidth={1.2}
                        strokeDasharray="2.5 2.5"
                      />
                      <circle cx={lbl.anchorX} cy={lbl.anchorY} r={2.5} fill={colorVar} />
                    </>
                  ) : null}
                  <g transform={`translate(${String(lbl.x)} ${String(lbl.y)})`}>
                    <rect
                      x={0}
                      y={0}
                      width={lbl.width}
                      height={lbl.height}
                      rx={5}
                      fill="var(--sky-canvas)"
                      fillOpacity={0.92}
                      stroke={colorVar}
                      strokeWidth={1.15}
                    />
                    <circle cx={10} cy={lbl.height / 2} r={3.2} fill={colorVar} />
                    <text
                      x={19}
                      y={lbl.height / 2 + 3.8}
                      fill={colorVar}
                      fontSize="11"
                      fontWeight="600"
                      fontFamily="var(--font-mono)"
                    >
                      {lbl.tagText}
                    </text>
                  </g>
                </g>
              );
            })}
          </g>

          {/* Bottom-Left Angular Scale Bar */}
          <g transform={`translate(18 ${String(SVG_HEIGHT - 28)})`} aria-hidden="true">
            <rect
              x={-8}
              y={-18}
              width={scaleBar.barPx + 16}
              height={32}
              rx={6}
              fill="var(--sky-canvas)"
              fillOpacity={0.82}
              stroke="var(--border)"
              strokeOpacity={0.35}
            />
            <line
              x1={0}
              y1={4}
              x2={scaleBar.barPx}
              y2={4}
              stroke="var(--sky-hud-fg)"
              strokeOpacity={0.9}
              strokeWidth={1.75}
            />
            <line x1={0} y1={-1} x2={0} y2={8} stroke="var(--sky-hud-fg)" strokeOpacity={0.9} strokeWidth={1.5} />
            <line
              x1={scaleBar.barPx}
              y1={-1}
              x2={scaleBar.barPx}
              y2={8}
              stroke="var(--sky-hud-fg)"
              strokeOpacity={0.9}
              strokeWidth={1.5}
            />
            <text
              x={scaleBar.barPx / 2}
              y={-4}
              textAnchor="middle"
              fill="var(--sky-hud-fg)"
              fillOpacity={0.92}
              fontSize="10.5"
              fontFamily="var(--font-mono)"
            >
              {scaleBar.label}
            </text>
          </g>

          {/* Bottom-Right Viewport Telemetry Pill */}
          <g transform={`translate(${String(SVG_WIDTH - 148)} ${String(SVG_HEIGHT - 34)})`} aria-hidden="true">
            <rect
              x={0}
              y={0}
              width={132}
              height={22}
              rx={11}
              fill="var(--sky-canvas)"
              fillOpacity={0.82}
              stroke="var(--border)"
              strokeOpacity={0.35}
            />
            <text
              x={66}
              y={14.5}
              textAnchor="middle"
              fill="var(--sky-hud-fg)"
              fillOpacity={0.9}
              fontSize="10.5"
              fontFamily="var(--font-mono)"
            >
              {`${String(rotationDeg)}° · ${zoom.toFixed(2)}×`}
            </text>
          </g>
        </svg>
      </div>

      {/* Bottom Viewport Zoom & Rotation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-card px-3.5 py-2.5">
        <div className="flex min-w-[200px] flex-1 items-center gap-2">
          <span className="shrink-0 text-xs font-medium text-muted-foreground">{labels.zoomLabel}</span>
          <Button
            variant="outline"
            size="icon-sm"
            className="size-7 rounded-full"
            aria-label={`${labels.zoomLabel} -`}
            onClick={() => setZoom((z) => Math.max(0.5, Math.round((z - 0.25) * 100) / 100))}
          >
            <MinusIcon className="size-3.5" aria-hidden="true" />
          </Button>
          <Slider
            value={[zoom]}
            min={0.5}
            max={3}
            step={0.05}
            aria-label={labels.zoomLabel}
            onValueChange={(vals) => {
              const first = vals[0];
              if (first !== undefined) {
                setZoom(first);
              }
            }}
            className="max-w-[180px]"
          />
          <Button
            variant="outline"
            size="icon-sm"
            className="size-7 rounded-full"
            aria-label={`${labels.zoomLabel} +`}
            onClick={() => setZoom((z) => Math.min(3, Math.round((z + 0.25) * 100) / 100))}
          >
            <PlusIcon className="size-3.5" aria-hidden="true" />
          </Button>
          <span className="w-11 font-mono text-xs text-muted-foreground tabular-nums">{zoom.toFixed(2)}×</span>
          <Button
            variant="ghost"
            size="xs"
            className="rounded-full"
            onClick={() => setZoom(1)}
            disabled={Math.abs(zoom - 1) < 0.01}
          >
            <Maximize2Icon className="size-3.5" aria-hidden="true" />
            <span>{labels.fitView}</span>
          </Button>
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 font-mono text-xs text-muted-foreground tabular-nums">
            <CompassIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
            <span>
              {labels.rotationLabel}: {rotationDeg}°
            </span>
          </span>
          {onRotationChange && rotationDeg !== 0 ? (
            <Button variant="ghost" size="xs" className="rounded-full" onClick={() => onRotationChange(0)}>
              <RotateCcwIcon className="size-3.5" aria-hidden="true" />
              <span>{labels.resetRotation}</span>
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
