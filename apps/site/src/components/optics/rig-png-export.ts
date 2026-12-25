import type { BackfocusRigSolution, MountPayloadEvaluation } from "@astrogear/astro-core";
import { computeRigBudgetDisplay, formatWeightValue } from "@/lib/format";
import type { CameraItem, GeoRegion, Locale, MountItem, OtaItem, UnitSystem } from "@/lib/types";

export interface RigPngExportInput {
  readonly locale: Locale;
  readonly unitSystem: UnitSystem;
  readonly region: GeoRegion;
  readonly mount: MountItem;
  readonly ota: OtaItem;
  readonly camera: CameraItem;
  readonly evaluation: MountPayloadEvaluation;
  readonly solution: BackfocusRigSolution;
  readonly labels: {
    readonly title: string;
    readonly payloadHeading: string;
    readonly backfocusHeading: string;
    readonly spacerHeading: string;
    readonly bomHeading: string;
    readonly totalWeight: string;
    readonly imagingPayload: string;
    readonly estimatedTotal: string;
    readonly watermark: string;
    readonly petzvalExempt: string;
    readonly solverStatusLabel: string;
    readonly payloadStatusLabel: string;
  };
}

interface ResolvedCanvasPalette {
  readonly background: string;
  readonly card: string;
  readonly foreground: string;
  readonly mutedForeground: string;
  readonly border: string;
  readonly secondary: string;
  readonly brand: string;
  readonly brandForeground: string;
  readonly safeFg: string;
  readonly safeBg: string;
  readonly safeStroke: string;
  readonly cautionFg: string;
  readonly cautionBg: string;
  readonly cautionStroke: string;
  readonly adapterFg: string;
  readonly adapterBg: string;
  readonly adapterStroke: string;
  readonly dangerFg: string;
  readonly dangerBg: string;
  readonly dangerStroke: string;
}

function readCssVar(styles: CSSStyleDeclaration, name: string, fallback: string): string {
  const value = styles.getPropertyValue(name).trim();
  return value.length > 0 ? value : fallback;
}

function resolvePaletteFromCss(): ResolvedCanvasPalette {
  const styles = window.getComputedStyle(document.documentElement);
  return {
    background: readCssVar(styles, "--background", "Canvas"),
    card: readCssVar(styles, "--card", "Canvas"),
    foreground: readCssVar(styles, "--foreground", "CanvasText"),
    mutedForeground: readCssVar(styles, "--muted-foreground", "GrayText"),
    border: readCssVar(styles, "--border", "GrayText"),
    secondary: readCssVar(styles, "--secondary", "ButtonFace"),
    brand: readCssVar(styles, "--brand", "Highlight"),
    brandForeground: readCssVar(styles, "--brand-foreground", "HighlightText"),
    safeFg: readCssVar(styles, "--status-safe-fg", "CanvasText"),
    safeBg: readCssVar(styles, "--status-safe-bg", "Canvas"),
    safeStroke: readCssVar(styles, "--status-safe-stroke", "Highlight"),
    cautionFg: readCssVar(styles, "--status-caution-fg", "CanvasText"),
    cautionBg: readCssVar(styles, "--status-caution-bg", "Canvas"),
    cautionStroke: readCssVar(styles, "--status-caution-stroke", "CanvasText"),
    adapterFg: readCssVar(styles, "--status-adapter-fg", "CanvasText"),
    adapterBg: readCssVar(styles, "--status-adapter-bg", "Canvas"),
    adapterStroke: readCssVar(styles, "--status-adapter-stroke", "Highlight"),
    dangerFg: readCssVar(styles, "--status-danger-fg", "CanvasText"),
    dangerBg: readCssVar(styles, "--status-danger-bg", "Canvas"),
    dangerStroke: readCssVar(styles, "--status-danger-stroke", "CanvasText"),
  };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function clipText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) {
    return text;
  }
  let end = text.length;
  while (end > 4 && ctx.measureText(`${text.slice(0, end)}…`).width > maxWidth) {
    end -= 1;
  }
  return `${text.slice(0, end)}…`;
}

function wrapCanvasLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): readonly [string, string | null] {
  const trimmed = text.trim();
  if (ctx.measureText(trimmed).width <= maxWidth) {
    return [trimmed, null];
  }
  const words = trimmed.split(/\s+/);
  if (words.length <= 1) {
    return [clipText(ctx, trimmed, maxWidth), null];
  }
  let bestSplit = 1;
  let bestScore = Number.POSITIVE_INFINITY;
  for (let i = 1; i < words.length; i += 1) {
    const l1 = words.slice(0, i).join(" ");
    const l2 = words.slice(i).join(" ");
    const w1 = ctx.measureText(l1).width;
    const w2 = ctx.measureText(l2).width;
    const over = Math.max(0, w1 - maxWidth) + Math.max(0, w2 - maxWidth);
    const score = over * 8 + Math.abs(w1 - w2);
    if (score < bestScore) {
      bestScore = score;
      bestSplit = i;
    }
  }
  return [
    clipText(ctx, words.slice(0, bestSplit).join(" "), maxWidth),
    clipText(ctx, words.slice(bestSplit).join(" "), maxWidth),
  ];
}

function formatReadableThreadStandard(standard: string): string {
  switch (standard) {
    case "SCT_2in":
      return '2" SCT';
    case "SCT_3.29in":
      return '3.29" SCT';
    case "Clamp_2in":
      return '2" Clamp';
    case "Clamp_1.25in":
      return '1.25" Clamp';
    default:
      return standard.replace(/_/g, " ").replace(/x/g, "×");
  }
}

function formatReadablePayloadWarning(code: string): string {
  switch (code) {
    case "WORM_PHOTO_CAUTION_ZONE":
      return "Photographic caution zone (50%–60% rated capacity)";
    case "WORM_PHOTO_TIGHT_ZONE":
      return "Tight photographic margin (60%–65% rated capacity)";
    case "WORM_PHOTO_OVERLOAD":
      return "Exceeds 65% photographic payload limit";
    case "LONG_TUBE_WIND_AND_MOMENT_ARM":
      return "Long optical tube increases wind load & moment arm";
    case "LONG_FOCAL_GUIDING_SENSITIVITY":
      return "Long focal length requires precise autoguiding";
    case "HARMONIC_NEAR_CAPACITY":
      return "Approaching harmonic drive payload limit (≥85%)";
    case "HARMONIC_OVER_CAPACITY":
      return "Exceeds active harmonic mount capacity";
    case "HARMONIC_REQUIRES_COUNTERWEIGHT_KIT":
      return "Counterweight kit required for this payload";
    case "COUNTERWEIGHT_EXCEEDS_MAX":
      return "Counterweight mass exceeds mount shaft limit";
    case "HARMONIC_OVER_COUNTERWEIGHTED":
      return "Counterweight exceeds balanced payload torque";
    case "HARMONIC_TORQUE_NEAR_LIMIT":
      return "Net RA torque approaching drive limit";
    case "HARMONIC_TORQUE_LIMIT_EXCEEDED":
      return "Net RA torque exceeds rated harmonic limit";
    case "HARMONIC_TORQUE_LIMIT_UNKNOWN":
      return "Rated harmonic drive torque not disclosed";
    case "HARMONIC_TRIPOD_TIP_OVER_RISK":
      return "High payload on harmonic head — verify tripod stability";
    case "ALT_AZ_FIELD_ROTATION_LIMIT":
      return "Alt-Az mount introduces field rotation on long exposures";
    case "ALT_AZ_OVER_CAPACITY":
      return "Payload exceeds safe Alt-Az capacity";
    default:
      return code
        .toLowerCase()
        .replace(/_/g, " ")
        .replace(/^\w/, (c) => c.toUpperCase());
  }
}

export async function exportRigToPng(input: RigPngExportInput): Promise<void> {
  if (typeof window === "undefined" || typeof document === "undefined") {
    throw new Error("PNG export is only available in browser environments.");
  }

  const width = 1600;
  const bottomY = 672;
  const spacerRowStep = 28;
  const bomRowStep = 26;
  const spacerRowsNeeded = Math.max(1, input.solution.solvedSpacers.length);
  const bomRowsNeeded = Math.max(1, input.solution.bom.items.length);
  const spacerCardContentH = 72 + spacerRowsNeeded * spacerRowStep + 28;
  const bomCardContentH = 70 + bomRowsNeeded * bomRowStep + 68;
  const bottomH = Math.max(256, spacerCardContentH, bomCardContentH);
  const height = bottomY + bottomH + 72;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (ctx === null) {
    throw new Error("Failed to acquire 2D canvas context.");
  }

  const palette = resolvePaletteFromCss();
  const sansFont = 'Figtree, system-ui, -apple-system, "Segoe UI", "Noto Sans SC", sans-serif';
  const monoFont = '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

  // Canvas background
  ctx.fillStyle = palette.background;
  ctx.fillRect(0, 0, width, height);

  // Subtle blueprint corner crosshairs
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 1;
  ctx.strokeRect(20, 20, width - 40, height - 40);

  // 1. Header Band
  drawRoundedRect(ctx, 40, 36, width - 80, 88, 14);
  ctx.fillStyle = palette.card;
  ctx.fill();
  ctx.strokeStyle = palette.border;
  ctx.stroke();

  // Brand crosshair emblem
  ctx.strokeStyle = palette.brand;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(82, 80, 16, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(82, 58);
  ctx.lineTo(82, 102);
  ctx.moveTo(60, 80);
  ctx.lineTo(104, 80);
  ctx.stroke();

  ctx.fillStyle = palette.foreground;
  ctx.font = `700 24px ${sansFont}`;
  ctx.fillText("AstroGearWiki", 116, 74);

  ctx.fillStyle = palette.mutedForeground;
  ctx.font = `500 15px ${sansFont}`;
  const subtitle = `${input.ota.name}  •  ${input.mount.name}  •  ${input.camera.name}`;
  ctx.fillText(clipText(ctx, subtitle, 1280), 116, 101);

  // 2. Mount Payload Panel
  const payloadY = 144;
  const payloadH = 192;
  drawRoundedRect(ctx, 40, payloadY, width - 80, payloadH, 14);
  ctx.fillStyle = palette.card;
  ctx.fill();
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = palette.foreground;
  ctx.font = `700 18px ${sansFont}`;
  ctx.fillText(`${input.labels.payloadHeading} — ${input.mount.name}`, 68, payloadY + 38);

  const payloadColors =
    input.evaluation.status === "safe"
      ? { bg: palette.safeBg, fg: palette.safeFg, stroke: palette.safeStroke }
      : input.evaluation.status === "danger"
        ? { bg: palette.dangerBg, fg: palette.dangerFg, stroke: palette.dangerStroke }
        : { bg: palette.cautionBg, fg: palette.cautionFg, stroke: palette.cautionStroke };

  drawRoundedRect(ctx, width - 310, payloadY + 18, 244, 32, 16);
  ctx.fillStyle = payloadColors.bg;
  ctx.fill();
  ctx.strokeStyle = payloadColors.stroke;
  ctx.stroke();
  ctx.fillStyle = payloadColors.fg;
  ctx.font = `700 13px ${monoFont}`;
  ctx.textAlign = "center";
  ctx.fillText(
    `${input.labels.payloadStatusLabel} (${input.evaluation.utilizationPct.toFixed(1)}%)`,
    width - 188,
    payloadY + 39,
  );
  ctx.textAlign = "left";

  // Payload bar
  const barX = 68;
  const barY = payloadY + 80;
  const barW = width - 136;
  const barH = 34;

  drawRoundedRect(ctx, barX, barY, barW, barH, 8);
  ctx.fillStyle = palette.secondary;
  ctx.fill();

  if (input.evaluation.driveType === "german_worm") {
    ctx.fillStyle = palette.safeBg;
    ctx.fillRect(barX, barY, barW * 0.5, barH);
    ctx.fillStyle = palette.cautionBg;
    ctx.fillRect(barX + barW * 0.5, barY, barW * 0.15, barH);
    ctx.fillStyle = palette.dangerBg;
    ctx.fillRect(barX + barW * 0.65, barY, barW * 0.35, barH);
  } else if (input.evaluation.driveType === "harmonic") {
    const noCw = input.mount.specs.harmonicNoCwKg ?? input.evaluation.effectiveLimitKg;
    const withCw = input.mount.specs.harmonicWithCwKg ?? noCw;
    const scaleMax = Math.max(withCw * 1.18, input.evaluation.payloadKg * 1.08, 1);
    const noCwW = (noCw / scaleMax) * barW;
    const withCwW = (withCw / scaleMax) * barW;
    ctx.fillStyle = palette.safeBg;
    ctx.fillRect(barX, barY, noCwW, barH);
    ctx.fillStyle = palette.adapterBg;
    ctx.fillRect(barX + noCwW, barY, Math.max(0, withCwW - noCwW), barH);
    ctx.fillStyle = palette.dangerBg;
    ctx.fillRect(barX + withCwW, barY, Math.max(0, barW - withCwW), barH);
  }

  // Current needle
  const pctNorm =
    input.evaluation.driveType === "harmonic"
      ? Math.min(
          1,
          input.evaluation.payloadKg /
            Math.max(
              (input.mount.specs.harmonicWithCwKg ?? input.evaluation.effectiveLimitKg) * 1.18,
              input.evaluation.payloadKg * 1.08,
              1,
            ),
        )
      : Math.min(1, input.evaluation.utilizationPct / 100);
  const needleX = barX + pctNorm * barW;

  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 1.5;
  drawRoundedRect(ctx, barX, barY, barW, barH, 8);
  ctx.stroke();

  ctx.strokeStyle = payloadColors.stroke;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(needleX, barY - 8);
  ctx.lineTo(needleX, barY + barH + 8);
  ctx.stroke();

  ctx.fillStyle = palette.foreground;
  ctx.font = `600 15px ${monoFont}`;
  ctx.fillText(
    `${input.labels.imagingPayload}: ${formatWeightValue(input.evaluation.payloadKg, input.unitSystem, 2)} / ${formatWeightValue(input.evaluation.effectiveLimitKg, input.unitSystem, 1)}`,
    barX,
    payloadY + 154,
  );

  ctx.fillStyle = palette.mutedForeground;
  ctx.font = `500 14px ${sansFont}`;
  const warningText =
    input.evaluation.warnings.length > 0
      ? input.evaluation.warnings.map((w) => formatReadablePayloadWarning(w.code)).join(" · ")
      : "Within recommended mount envelope";
  ctx.fillText(clipText(ctx, warningText, 780), barX + 540, payloadY + 154);

  // 3. Horizontal Optical Train Panel
  const trainY = 356;
  const trainH = 296;
  drawRoundedRect(ctx, 40, trainY, width - 80, trainH, 14);
  ctx.fillStyle = palette.card;
  ctx.fill();
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = palette.foreground;
  ctx.font = `700 18px ${sansFont}`;
  ctx.fillText(input.labels.backfocusHeading, 68, trainY + 38);

  const solverColor =
    input.solution.status === "solved_exact" || input.solution.status === "solved_within_tolerance"
      ? { bg: palette.safeBg, fg: palette.safeFg, stroke: palette.safeStroke }
      : input.solution.status === "petzval_exempt"
        ? { bg: palette.adapterBg, fg: palette.adapterFg, stroke: palette.adapterStroke }
        : { bg: palette.dangerBg, fg: palette.dangerFg, stroke: palette.dangerStroke };

  drawRoundedRect(ctx, width - 350, trainY + 18, 284, 32, 16);
  ctx.fillStyle = solverColor.bg;
  ctx.fill();
  ctx.strokeStyle = solverColor.stroke;
  ctx.stroke();
  ctx.fillStyle = solverColor.fg;
  ctx.font = `700 13px ${sansFont}`;
  ctx.textAlign = "center";
  ctx.fillText(input.labels.solverStatusLabel, width - 208, trainY + 39);
  ctx.textAlign = "left";

  // Draw train blocks proportionally across 1460px
  const nodes = input.solution.nodes;
  const trainAreaX = 68;
  const trainAreaW = width - 136;
  const gapPx = 32;
  const blockCount = Math.max(1, nodes.length);
  const blockW = Math.min(210, Math.floor((trainAreaW - gapPx * (blockCount - 1)) / blockCount));
  const totalDrawW = blockW * blockCount + gapPx * (blockCount - 1);
  const offsetX = trainAreaX + Math.max(0, (trainAreaW - totalDrawW) / 2);
  const axisY = trainY + 150;

  // Optical centerline
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(trainAreaX, axisY);
  ctx.lineTo(trainAreaX + trainAreaW, axisY);
  ctx.stroke();
  ctx.setLineDash([]);

  nodes.forEach((node, idx) => {
    const bx = offsetX + idx * (blockW + gapPx);
    const bh = node.role === "ota" ? 104 : node.role === "camera" ? 96 : node.role === "solved_spacer" ? 72 : 84;
    const by = axisY - bh / 2;
    const isBlocking = node.incomingConnection?.blocking === true;

    if (idx > 0) {
      const gx = bx - gapPx;
      if (isBlocking) {
        ctx.fillStyle = palette.dangerBg;
        ctx.fillRect(gx + 2, axisY - 34, gapPx - 4, 68);
        ctx.strokeStyle = palette.dangerStroke;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(gx + 2, axisY - 34, gapPx - 4, 68);
      } else {
        ctx.strokeStyle = palette.safeStroke;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(gx, axisY);
        ctx.lineTo(bx, axisY);
        ctx.stroke();
      }
    }

    drawRoundedRect(ctx, bx, by, blockW, bh, 6);
    ctx.fillStyle =
      node.role === "solved_spacer"
        ? palette.adapterBg
        : isBlocking
          ? palette.dangerBg
          : node.role === "camera"
            ? palette.secondary
            : palette.card;
    ctx.fill();

    ctx.strokeStyle =
      node.role === "solved_spacer" ? palette.adapterStroke : isBlocking ? palette.dangerStroke : palette.brand;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = palette.foreground;
    ctx.font = `600 12.5px ${sansFont}`;
    ctx.textAlign = "center";
    const [line1, line2] = wrapCanvasLines(ctx, node.name, blockW - 14);
    if (line2 !== null) {
      ctx.fillText(line1, bx + blockW / 2, axisY - 12);
      ctx.fillText(line2, bx + blockW / 2, axisY + 3);
    } else {
      ctx.fillText(line1, bx + blockW / 2, axisY - 5);
    }

    ctx.fillStyle = node.role === "solved_spacer" ? palette.adapterFg : palette.mutedForeground;
    ctx.font = `700 13px ${monoFont}`;
    ctx.fillText(
      node.role === "ota" ? "0.0 mm" : `${node.opticalLengthMm.toFixed(1)} mm`,
      bx + blockW / 2,
      line2 !== null ? axisY + 21 : axisY + 17,
    );

    // Port caption under block
    const portText = node.rearPort?.threadStandard ?? node.frontPort?.threadStandard ?? "";
    if (portText !== "") {
      ctx.fillStyle = palette.mutedForeground;
      ctx.font = `500 11px ${monoFont}`;
      ctx.fillText(formatReadableThreadStandard(portText), bx + blockW / 2, by + bh + 18);
    }
    ctx.textAlign = "left";
  });

  // Backfocus summary footer inside train panel
  const bfSummaryText =
    input.solution.target.isStrict && input.solution.target.effectiveTargetMm !== null
      ? `Target: ${input.solution.target.effectiveTargetMm.toFixed(2)} mm (Base ${input.solution.target.baseTargetMm?.toFixed(2) ?? "—"} mm + Filter +${input.solution.target.filterOffsetMm.toFixed(2)} mm)  |  Achieved: ${input.solution.achievedBackfocusMm.toFixed(2)} mm  |  Residual: ${input.solution.residualMm !== null ? `${input.solution.residualMm > 0 ? "+" : ""}${input.solution.residualMm.toFixed(2)} mm` : "—"}`
      : `${input.labels.petzvalExempt}  |  Achieved mechanical stack: ${input.solution.achievedBackfocusMm.toFixed(2)} mm`;

  ctx.fillStyle = palette.foreground;
  ctx.font = `600 14px ${monoFont}`;
  ctx.fillText(clipText(ctx, bfSummaryText, trainAreaW), trainAreaX, trainY + trainH - 24);

  // 4. Bottom Dual Summary Cards (Spacers Left + BOM Right — dynamic height renders ALL rows without truncation)
  const leftW = 640;
  const rightX = 40 + leftW + 24;
  const rightW = width - 80 - leftW - 24;

  // Left Card: Solved Spacer Stack
  drawRoundedRect(ctx, 40, bottomY, leftW, bottomH, 14);
  ctx.fillStyle = palette.card;
  ctx.fill();
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = palette.foreground;
  ctx.font = `700 17px ${sansFont}`;
  ctx.fillText(input.labels.spacerHeading, 68, bottomY + 36);

  if (input.solution.solvedSpacers.length === 0) {
    ctx.fillStyle = palette.mutedForeground;
    ctx.font = `500 14px ${sansFont}`;
    const emptyLine =
      input.solution.threadIssues.length > 0
        ? (input.solution.threadIssues[0]?.message ?? "Thread mismatch blocked spacer solver.")
        : input.solution.target.isStrict
          ? "No additional spacers required."
          : input.labels.petzvalExempt;
    ctx.fillText(clipText(ctx, emptyLine, leftW - 56), 68, bottomY + 78);
  } else {
    input.solution.solvedSpacers.forEach((spacer, idx) => {
      const rowY = bottomY + 72 + idx * spacerRowStep;
      ctx.fillStyle = palette.foreground;
      ctx.font = `500 14px ${sansFont}`;
      ctx.fillText(`${String(idx + 1)}. ${clipText(ctx, spacer.name, leftW - 180)}`, 68, rowY);
      ctx.fillStyle = palette.brand;
      ctx.font = `700 14px ${monoFont}`;
      ctx.textAlign = "right";
      ctx.fillText(`${spacer.specs.opticalLengthMm.toFixed(1)} mm`, 40 + leftW - 28, rowY);
      ctx.textAlign = "left";
    });
  }

  // Right Card: BOM Summary (every item including camera & filters rendered in full)
  drawRoundedRect(ctx, rightX, bottomY, rightW, bottomH, 14);
  ctx.fillStyle = palette.card;
  ctx.fill();
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = palette.foreground;
  ctx.font = `700 17px ${sansFont}`;
  ctx.fillText(input.labels.bomHeading, rightX + 28, bottomY + 36);

  input.solution.bom.items.forEach((item, idx) => {
    const rowY = bottomY + 70 + idx * bomRowStep;
    ctx.fillStyle = palette.foreground;
    ctx.font = `500 13px ${sansFont}`;
    const nameWithQty = item.quantity > 1 ? `${item.name} ×${String(item.quantity)}` : item.name;
    ctx.fillText(clipText(ctx, nameWithQty, rightW - 210), rightX + 28, rowY);

    ctx.fillStyle = palette.mutedForeground;
    ctx.font = `600 13px ${monoFont}`;
    ctx.textAlign = "right";
    const wStr = item.totalWeightKg !== null ? formatWeightValue(item.totalWeightKg, input.unitSystem, 2) : "—";
    ctx.fillText(wStr, rightX + rightW - 28, rowY);
    ctx.textAlign = "left";
  });

  // Totals bar at bottom of BOM card
  const budget = computeRigBudgetDisplay(input.solution.bom.items, input.region, input.locale);
  const budgetText = budget.fxNote !== null ? `${budget.formatted} (${budget.fxNote})` : budget.formatted;

  ctx.strokeStyle = palette.border;
  ctx.beginPath();
  ctx.moveTo(rightX + 28, bottomY + bottomH - 46);
  ctx.lineTo(rightX + rightW - 28, bottomY + bottomH - 46);
  ctx.stroke();

  ctx.fillStyle = palette.foreground;
  ctx.font = `700 15px ${monoFont}`;
  ctx.fillText(
    `${input.labels.totalWeight}: ${formatWeightValue(input.solution.bom.totalWeightKg, input.unitSystem, 2)}`,
    rightX + 28,
    bottomY + bottomH - 18,
  );
  ctx.fillStyle = palette.brand;
  ctx.textAlign = "right";
  ctx.fillText(`${input.labels.estimatedTotal}: ${budgetText}`, rightX + rightW - 28, bottomY + bottomH - 18);
  ctx.textAlign = "left";

  // 5. Footer Watermark
  ctx.fillStyle = palette.mutedForeground;
  ctx.font = `600 14px ${monoFont}`;
  ctx.fillText(input.labels.watermark, 44, height - 34);
  ctx.textAlign = "right";
  ctx.fillText(new Date().toISOString().slice(0, 10), width - 44, height - 34);
  ctx.textAlign = "left";

  // Trigger download
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => {
      if (result !== null) {
        resolve(result);
      } else {
        reject(new Error("Canvas toBlob returned null."));
      }
    }, "image/png");
  });

  const url = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `astrogearwiki-rig-${input.ota.slug}-${input.camera.slug}.png`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  } finally {
    window.setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1000);
  }
}
