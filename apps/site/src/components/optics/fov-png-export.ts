import type { DeepSkyTarget, OpticalMathResult, SmartCompareResult } from "@astrogear/astro-core";
import {
  computeAntiCollisionFrameLabels,
  computeGridStepDeg,
  computeViewportSpanDeg,
  formatAngularTick,
  formatFovCompact,
  getTargetImageAngularDeg,
  type FovOverlayFrame,
  type FrameLabelLayoutInput,
} from "./FovSkyViewport";

export interface FovPngExportPayload {
  readonly mode: "smart" | "custom";
  readonly title: string;
  readonly modeLabel: string;
  readonly target: DeepSkyTarget;
  readonly targetName: string;
  readonly frames: readonly FovOverlayFrame[];
  readonly rotationDeg: number;
  readonly showGrid: boolean;
  readonly showSkyBackground: boolean;
  readonly smartResult?: SmartCompareResult | null | undefined;
  readonly customResult?: OpticalMathResult | null | undefined;
  readonly customSummary?:
    | {
        readonly otaName: string;
        readonly reducerName?: string | undefined;
        readonly cameraName: string;
        readonly samplingLabel: string;
        readonly vignettingLabel?: string | undefined;
      }
    | undefined;
}

interface ExportPalette {
  readonly background: string;
  readonly card: string;
  readonly foreground: string;
  readonly mutedForeground: string;
  readonly border: string;
  readonly brand: string;
  readonly brandForeground: string;
  readonly skyCanvas: string;
  readonly skyHudFg: string;
  readonly skyImageFilter: string;
  readonly channels: readonly [string, string, string, string];
  readonly fontSans: string;
  readonly fontMono: string;
}

function readCssToken(style: CSSStyleDeclaration, token: string, fallback: string): string {
  const value = style.getPropertyValue(token).trim();
  return value.length > 0 ? value : fallback;
}

function resolveExportPalette(): ExportPalette {
  const style = window.getComputedStyle(document.documentElement);
  return {
    background: readCssToken(style, "--background", "whitesmoke"),
    card: readCssToken(style, "--card", "white"),
    foreground: readCssToken(style, "--foreground", "black"),
    mutedForeground: readCssToken(style, "--muted-foreground", "dimgray"),
    border: readCssToken(style, "--border", "lightgray"),
    brand: readCssToken(style, "--brand", "royalblue"),
    brandForeground: readCssToken(style, "--brand-foreground", "white"),
    skyCanvas: readCssToken(style, "--sky-canvas", "midnightblue"),
    skyHudFg: readCssToken(style, "--sky-hud-fg", "white"),
    skyImageFilter: readCssToken(style, "--sky-image-filter", "none"),
    channels: [
      readCssToken(style, "--fov-ch-1", "dodgerblue"),
      readCssToken(style, "--fov-ch-2", "orange"),
      readCssToken(style, "--fov-ch-3", "teal"),
      readCssToken(style, "--fov-ch-4", "crimson"),
    ],
    fontSans: readCssToken(style, "--font-sans", "sans-serif"),
    fontMono: readCssToken(style, "--font-mono", "monospace"),
  };
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) {
    return text;
  }
  let clipped = text;
  while (clipped.length > 1 && ctx.measureText(`${clipped}…`).width > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  return `${clipped}…`;
}

export async function exportFovCanvasPng(payload: FovPngExportPayload): Promise<void> {
  const width = 1600;
  const height = 1000;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D context is unavailable");
  }

  const palette = resolveExportPalette();

  // Base Canvas Background
  ctx.fillStyle = palette.background;
  ctx.fillRect(0, 0, width, height);

  // Header Card
  ctx.fillStyle = palette.card;
  drawRoundedRect(ctx, 36, 24, width - 72, 66, 12);
  ctx.fill();
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = palette.brand;
  ctx.font = `700 22px ${palette.fontSans}`;
  ctx.fillText("AstroGearWiki", 58, 63);

  ctx.fillStyle = palette.foreground;
  ctx.font = `600 18px ${palette.fontSans}`;
  ctx.fillText(truncateText(ctx, `· ${payload.title} — ${payload.targetName}`, 780), 224, 62);

  // Mode & Target Meta on Header Right
  const metaRight = `${payload.modeLabel} · ${payload.target.angularWidthArcmin}'×${payload.target.angularHeightArcmin}' · Rot ${String(payload.rotationDeg)}°`;
  ctx.fillStyle = palette.mutedForeground;
  ctx.font = `500 14px ${palette.fontMono}`;
  const metaWidth = ctx.measureText(metaRight).width;
  ctx.fillText(metaRight, width - 58 - metaWidth, 61);

  // Main Deep-Space Viewport Area
  const vpX = 36;
  const vpY = 106;
  const vpW = width - 72;
  const vpH = 590;
  const vpCx = vpX + vpW / 2;
  const vpCy = vpY + vpH / 2;

  ctx.save();
  drawRoundedRect(ctx, vpX, vpY, vpW, vpH, 12);
  ctx.clip();

  ctx.fillStyle = palette.skyCanvas;
  ctx.fillRect(vpX, vpY, vpW, vpH);

  // Compute exact angular scaling
  const { spanWidthDeg, spanHeightDeg } = computeViewportSpanDeg(payload.target, payload.frames, 1);
  const pxPerDeg = Math.min(vpH / spanHeightDeg, vpW / spanWidthDeg);

  // Draw Static Target Image if enabled (preserving native aspect ratio without stretching)
  if (payload.showSkyBackground) {
    const img = await loadImage(`/images/targets/${payload.target.id}.webp`);
    if (img !== null) {
      const targetImgDeg = getTargetImageAngularDeg(payload.target);
      const imgSizePx = targetImgDeg * pxPerDeg;
      const natW = img.naturalWidth || 1;
      const natH = img.naturalHeight || 1;
      const fitScale = Math.min(imgSizePx / natW, imgSizePx / natH);
      const drawW = natW * fitScale;
      const drawH = natH * fitScale;
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      if (palette.skyImageFilter !== "none") {
        ctx.filter = palette.skyImageFilter;
      }
      ctx.drawImage(img, vpCx - drawW / 2, vpCy - drawH / 2, drawW, drawH);
      ctx.restore();
    }
  }

  // Coordinate Grid
  const gridStepDeg = computeGridStepDeg(spanHeightDeg);
  if (payload.showGrid) {
    ctx.save();
    ctx.strokeStyle = palette.mutedForeground;
    ctx.fillStyle = palette.mutedForeground;
    ctx.font = `500 12px ${palette.fontMono}`;
    ctx.lineWidth = 1;

    ctx.globalAlpha = 0.25;
    ctx.beginPath();
    ctx.moveTo(vpCx, vpY);
    ctx.lineTo(vpCx, vpY + vpH);
    ctx.moveTo(vpX, vpCy);
    ctx.lineTo(vpX + vpW, vpCy);
    ctx.stroke();

    const maxHalfX = vpW / (2 * pxPerDeg);
    const maxHalfY = vpH / (2 * pxPerDeg);
    for (let k = 1; k * gridStepDeg < maxHalfX; k += 1) {
      for (const sign of [-1, 1]) {
        const deg = sign * k * gridStepDeg;
        const x = vpCx + deg * pxPerDeg;
        ctx.globalAlpha = 0.14;
        ctx.beginPath();
        ctx.moveTo(x, vpY);
        ctx.lineTo(x, vpY + vpH);
        ctx.stroke();
        // Keep X tick labels clear of the left Y-tick gutter and right edge
        if (x >= vpX + 62 && x <= vpX + vpW - 48) {
          ctx.globalAlpha = 0.72;
          ctx.fillText(formatAngularTick(deg), x + 5, vpY + 22);
        }
      }
    }
    for (let k = 1; k * gridStepDeg < maxHalfY; k += 1) {
      for (const sign of [-1, 1]) {
        const deg = sign * k * gridStepDeg;
        const y = vpCy - deg * pxPerDeg;
        ctx.globalAlpha = 0.14;
        ctx.beginPath();
        ctx.moveTo(vpX, y);
        ctx.lineTo(vpX + vpW, y);
        ctx.stroke();
        // Keep Y tick labels clear of the top border and the bottom-left scale bar
        if (y >= vpY + 34 && y <= vpY + vpH - 60) {
          ctx.globalAlpha = 0.72;
          ctx.fillText(formatAngularTick(deg), vpX + 12, y + 4);
        }
      }
    }
    ctx.restore();
  }

  // Draw Rotated FOV Overlay Frames
  const visibleFrames = payload.frames.slice(0, 4);
  ctx.save();
  ctx.translate(vpCx, vpCy);
  ctx.rotate((payload.rotationDeg * Math.PI) / 180);

  for (const frame of visibleFrames) {
    const chColor = palette.channels[frame.channelIndex] ?? palette.channels[0];
    const nativeW = Math.max(8, frame.widthDeg * pxPerDeg);
    const nativeH = Math.max(8, frame.heightDeg * pxPerDeg);

    const hasMosaic =
      Boolean(frame.showMosaic) && frame.mosaicWidthDeg !== undefined && frame.mosaicHeightDeg !== undefined;
    const mosaicW = hasMosaic ? Math.max(10, (frame.mosaicWidthDeg ?? frame.widthDeg) * pxPerDeg) : nativeW;
    const mosaicH = hasMosaic ? Math.max(10, (frame.mosaicHeightDeg ?? frame.heightDeg) * pxPerDeg) : nativeH;

    if (hasMosaic) {
      ctx.save();
      ctx.strokeStyle = chColor;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([10, 6]);
      ctx.strokeRect(-mosaicW / 2, -mosaicH / 2, mosaicW, mosaicH);
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.moveTo(0, -mosaicH / 2);
      ctx.lineTo(0, mosaicH / 2);
      ctx.moveTo(-mosaicW / 2, 0);
      ctx.lineTo(mosaicW / 2, 0);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.strokeStyle = chColor;
    ctx.lineWidth = hasMosaic ? 2 : 2.75;
    ctx.setLineDash([]);
    ctx.strokeRect(-nativeW / 2, -nativeH / 2, nativeW, nativeH);
    ctx.restore();
  }
  ctx.restore();

  // Draw Upright Anti-Collision Corner Frame Labels matching SVG Viewport
  ctx.save();
  ctx.font = `600 13px ${palette.fontMono}`;
  const labelLayoutInputs: FrameLabelLayoutInput[] = visibleFrames.map((frame) => {
    const hasMosaic =
      Boolean(frame.showMosaic) && frame.mosaicWidthDeg !== undefined && frame.mosaicHeightDeg !== undefined;
    const activeW = hasMosaic ? (frame.mosaicWidthDeg ?? frame.widthDeg) : frame.widthDeg;
    const activeH = hasMosaic ? (frame.mosaicHeightDeg ?? frame.heightDeg) : frame.heightDeg;
    const tagText = `${frame.shortLabel} · ${hasMosaic ? "2×2 · " : ""}${formatFovCompact(activeW, activeH)}`;
    const tagWidth = Math.min(420, Math.max(140, Math.ceil(ctx.measureText(tagText).width + 32)));
    return {
      id: frame.id,
      channelIndex: frame.channelIndex,
      tagText,
      outerWidthPx: Math.max(10, activeW * pxPerDeg),
      outerHeightPx: Math.max(10, activeH * pxPerDeg),
      tagWidth,
      tagHeight: 26,
    };
  });

  const placedLabels = computeAntiCollisionFrameLabels({
    items: labelLayoutInputs,
    centerX: vpW / 2,
    centerY: vpH / 2,
    rotationDeg: payload.rotationDeg,
    canvasWidth: vpW,
    canvasHeight: vpH,
    margin: { top: 28, bottom: 54, left: 16, right: 16 },
    stepY: 30,
  });

  for (const lbl of placedLabels) {
    const chColor = palette.channels[lbl.channelIndex] ?? palette.channels[0];
    const absX = vpX + lbl.x;
    const absY = vpY + lbl.y;

    if (lbl.needsLeader) {
      ctx.save();
      ctx.strokeStyle = chColor;
      ctx.globalAlpha = 0.78;
      ctx.lineWidth = 1.25;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(vpX + lbl.anchorX, vpY + lbl.anchorY);
      ctx.lineTo(vpX + lbl.leaderEndX, vpY + lbl.leaderEndY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      ctx.fillStyle = chColor;
      ctx.beginPath();
      ctx.arc(vpX + lbl.anchorX, vpY + lbl.anchorY, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.fillStyle = palette.skyCanvas;
    ctx.globalAlpha = 0.92;
    drawRoundedRect(ctx, absX, absY, lbl.width, lbl.height, 6);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.lineWidth = 1.25;
    ctx.strokeStyle = chColor;
    ctx.stroke();

    ctx.fillStyle = chColor;
    ctx.beginPath();
    ctx.arc(absX + 12, absY + lbl.height / 2, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = chColor;
    ctx.fillText(truncateText(ctx, lbl.tagText, lbl.width - 28), absX + 22, absY + 17.5);
  }
  ctx.restore();

  // Scale bar in viewport bottom-left
  const barPx = Math.max(60, Math.min(240, gridStepDeg * pxPerDeg));
  const barLabel = formatAngularTick(gridStepDeg).replace(/^\+/, "");
  ctx.save();
  ctx.fillStyle = palette.skyCanvas;
  ctx.globalAlpha = 0.84;
  drawRoundedRect(ctx, vpX + 18, vpY + vpH - 46, barPx + 24, 32, 6);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = palette.skyHudFg;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(vpX + 30, vpY + vpH - 22);
  ctx.lineTo(vpX + 30 + barPx, vpY + vpH - 22);
  ctx.stroke();
  ctx.fillStyle = palette.skyHudFg;
  ctx.font = `600 12px ${palette.fontMono}`;
  ctx.fillText(barLabel, vpX + 30 + barPx / 2 - ctx.measureText(barLabel).width / 2, vpY + vpH - 29);
  ctx.restore();

  ctx.restore(); // end viewport clip

  // Viewport Outer Border
  drawRoundedRect(ctx, vpX, vpY, vpW, vpH, 12);
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Bottom Comparison / Optical Telemetry Card
  const tableY = 712;
  const tableH = 228;
  ctx.fillStyle = palette.card;
  drawRoundedRect(ctx, 36, tableY, width - 72, tableH, 12);
  ctx.fill();
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  if (payload.mode === "smart" && payload.smartResult) {
    const colX = [60, 420, 680, 910, 1130, 1300];
    const headers = ["Model", "Optics", "Native FOV", "2×2 Mosaic FOV", "Scale", "Target Fit"];

    ctx.fillStyle = palette.mutedForeground;
    ctx.font = `600 13px ${palette.fontSans}`;
    headers.forEach((h, i) => {
      ctx.fillText(h, colX[i] ?? 60, tableY + 34);
    });

    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(56, tableY + 46);
    ctx.lineTo(width - 56, tableY + 46);
    ctx.stroke();

    payload.smartResult.entries.slice(0, 4).forEach((entry, idx) => {
      const rowY = tableY + 80 + idx * 38;
      const chColor = palette.channels[idx] ?? palette.channels[0];

      ctx.fillStyle = chColor;
      ctx.beginPath();
      ctx.arc(68, rowY - 5, 5.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = palette.foreground;
      ctx.font = `600 15px ${palette.fontSans}`;
      ctx.fillText(truncateText(ctx, entry.item.name, 315), 84, rowY);

      ctx.font = `500 14px ${palette.fontMono}`;
      ctx.fillStyle = palette.mutedForeground;
      ctx.fillText(
        `${String(entry.item.specs.apertureMm)}mm f/${entry.item.specs.focalRatio.toFixed(1)} (${String(entry.item.specs.focalLengthMm)}mm)`,
        colX[1] ?? 420,
        rowY,
      );

      ctx.fillStyle = palette.foreground;
      ctx.fillText(
        `${entry.nativeFrame.widthDeg.toFixed(2)}° × ${entry.nativeFrame.heightDeg.toFixed(2)}°`,
        colX[2] ?? 680,
        rowY,
      );
      ctx.fillText(
        entry.mosaic2x2Frame !== null
          ? `${entry.mosaic2x2Frame.widthDeg.toFixed(2)}° × ${entry.mosaic2x2Frame.heightDeg.toFixed(2)}°`
          : "—",
        colX[3] ?? 910,
        rowY,
      );
      ctx.fillText(`${entry.pixelScaleArcsecPerPx.toFixed(2)}"/px`, colX[4] ?? 1130, rowY);
      ctx.fillText(`${entry.activeFrame.targetCapturedPct.toFixed(0)}%`, colX[5] ?? 1300, rowY);
    });
  } else if (payload.customResult && payload.customSummary) {
    const res = payload.customResult;
    const sum = payload.customSummary;
    const rows: readonly [string, string][] = [
      ["Telescope (OTA)", sum.otaName + (sum.reducerName ? ` + ${sum.reducerName}` : "")],
      ["Camera", `${sum.cameraName} (${res.sensorWidthMm.toFixed(1)}×${res.sensorHeightMm.toFixed(1)} mm)`],
      [
        "Effective Optics",
        `${res.apertureMm.toFixed(0)} mm aperture · ${res.effectiveFocalLengthMm.toFixed(1)} mm f/${res.effectiveFocalRatio.toFixed(2)} (×${res.magnificationFactor.toFixed(2)})`,
      ],
      [
        "Field of View",
        `${res.fovWidthDeg.toFixed(2)}° × ${res.fovHeightDeg.toFixed(2)}° (${res.fovWidthArcmin.toFixed(1)}' × ${res.fovHeightArcmin.toFixed(1)}')`,
      ],
      [
        "Sampling & Binning",
        `${res.imageScaleArcsecPerPx.toFixed(2)}"/px (Bin ${String(res.binning)}×${String(res.binning)}, ${res.sampling.seeingArcsec.toFixed(1)}" seeing) · ${sum.samplingLabel}`,
      ],
      [
        "Image Circle",
        res.vignetting !== null
          ? `${res.vignetting.sensorDiagonalMm.toFixed(1)} / ${res.vignetting.imageCircleMm.toFixed(1)} mm (${res.vignetting.coverageRatioPct.toFixed(1)}%) · ${sum.vignettingLabel ?? res.vignetting.status}`
          : "Undisclosed",
      ],
    ];

    rows.forEach(([label, val], idx) => {
      const col = idx < 3 ? 0 : 1;
      const row = idx % 3;
      const x = col === 0 ? 60 : 810;
      const y = tableY + 54 + row * 58;

      ctx.fillStyle = palette.mutedForeground;
      ctx.font = `600 13px ${palette.fontSans}`;
      ctx.fillText(label, x, y);

      ctx.fillStyle = palette.foreground;
      ctx.font = `600 16px ${palette.fontMono}`;
      ctx.fillText(truncateText(ctx, val, 710), x, y + 24);
    });
  }

  // Footer Watermark Strip
  const dateStamp = new Date().toISOString().slice(0, 10);
  ctx.fillStyle = palette.mutedForeground;
  ctx.font = `600 13px ${palette.fontMono}`;
  ctx.fillText("astrogearwiki.com/fov-simulator", 40, height - 22);

  const rightStamp = `Optical Reference · ${dateStamp}`;
  ctx.fillText(rightStamp, width - 40 - ctx.measureText(rightStamp).width, height - 22);

  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((result) => resolve(result), "image/png");
  });
  if (blob === null) {
    throw new Error("Failed to encode PNG image");
  }

  const objectUrl = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement("a");
    anchor.href = objectUrl;
    anchor.download = `astrogearwiki-fov-${payload.target.id}-${payload.mode}.png`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  } finally {
    window.setTimeout(() => {
      URL.revokeObjectURL(objectUrl);
    }, 1000);
  }
}
