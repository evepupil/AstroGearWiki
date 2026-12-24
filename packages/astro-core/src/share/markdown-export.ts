import type { BackfocusRigSolution } from "../backfocus/spacer-solver.js";
import type { OpticalMathResult } from "../fov/optical-math.js";
import type { SmartCompareResult } from "../fov/smart-compare.js";
import type { MountPayloadEvaluation } from "../mount/payload-engine.js";

export interface SmartCompareMarkdownOptions {
  readonly title?: string | undefined;
}

export interface OpticalFovMarkdownContext {
  readonly title?: string | undefined;
  readonly otaName?: string | undefined;
  readonly reducerName?: string | undefined;
  readonly cameraName?: string | undefined;
}

export interface RigMarkdownExportInput {
  readonly title?: string | undefined;
  readonly mountName?: string | undefined;
  readonly backfocus: BackfocusRigSolution;
  readonly mountEvaluation?: MountPayloadEvaluation | null | undefined;
  readonly opticalResult?: OpticalMathResult | null | undefined;
}

function escapeCell(text: string): string {
  return text.replace(/\|/g, "\\|").replace(/\r?\n/g, " ").trim();
}

function formatSignedMm(value: number): string {
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(2)} mm`;
}

/**
 * Generates a clean, zero-affiliate-link Markdown comparison table suitable for
 * CloudyNights and Reddit astrophotography communities.
 */
export function exportSmartCompareMarkdown(
  result: SmartCompareResult,
  options: SmartCompareMarkdownOptions = {},
): string {
  const heading =
    options.title ??
    `Smart Telescope FOV Comparison — ${result.target.defaultName} (${String(result.target.angularWidthArcmin)}' × ${String(result.target.angularHeightArcmin)}')`;

  const lines: string[] = [
    `### ${heading}`,
    "",
    '| Model | Optics | Native FOV | 2×2 Mosaic FOV | Scale ("/px) | Weight | Battery | Framing Verdict |',
    "| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |",
  ];

  for (const entry of result.entries) {
    const { item, nativeFrame, mosaic2x2Frame, pixelScaleArcsecPerPx, framingVerdict } = entry;
    const optics = `${String(item.specs.apertureMm)}mm f/${item.specs.focalRatio.toFixed(1)} (${String(item.specs.focalLengthMm)}mm)`;
    const nativeFov = `${nativeFrame.widthDeg.toFixed(2)}° × ${nativeFrame.heightDeg.toFixed(2)}°`;
    const mosaicFov =
      mosaic2x2Frame !== null
        ? `${mosaic2x2Frame.widthDeg.toFixed(2)}° × ${mosaic2x2Frame.heightDeg.toFixed(2)}°`
        : "N/A";
    const weight = `${item.specs.totalWeightKg.toFixed(2)} kg`;
    const battery =
      item.specs.batteryHours !== undefined && item.specs.batteryHours !== null
        ? `${item.specs.batteryHours.toFixed(1)} h`
        : "N/A";

    lines.push(
      `| ${escapeCell(item.name)} | ${optics} | ${nativeFov} | ${mosaicFov} | ${pixelScaleArcsecPerPx.toFixed(2)}" | ${weight} | ${battery} | ${framingVerdict} |`,
    );
  }

  return lines.join("\n");
}

/**
 * Generates a clean, zero-commercial-link Markdown summary for a Track B custom optical chain.
 */
export function exportOpticalFovMarkdown(result: OpticalMathResult, context: OpticalFovMarkdownContext = {}): string {
  const heading = context.title ?? "Optical Chain FOV & Sampling Summary";
  const lines: string[] = [`### ${heading}`, "", "| Metric | Value |", "| :--- | :--- |"];

  if (context.otaName !== undefined) {
    lines.push(`| Telescope (OTA) | ${escapeCell(context.otaName)} |`);
  }
  if (context.reducerName !== undefined) {
    lines.push(`| Reducer / Barlow | ${escapeCell(context.reducerName)} (×${result.magnificationFactor.toFixed(2)}) |`);
  }
  if (context.cameraName !== undefined) {
    lines.push(`| Camera | ${escapeCell(context.cameraName)} |`);
  }

  lines.push(
    `| Effective Optics | ${result.apertureMm.toFixed(0)} mm aperture, ${result.effectiveFocalLengthMm.toFixed(1)} mm f/${result.effectiveFocalRatio.toFixed(2)} |`,
    `| Field of View | ${result.fovWidthDeg.toFixed(2)}° × ${result.fovHeightDeg.toFixed(2)}° (${result.fovWidthArcmin.toFixed(1)}' × ${result.fovHeightArcmin.toFixed(1)}') |`,
    `| Image Scale (Bin ${String(result.binning)}×${String(result.binning)}) | ${result.imageScaleArcsecPerPx.toFixed(2)}"/px |`,
    `| Sampling Diagnosis (${result.sampling.seeingArcsec.toFixed(1)}" seeing) | ${result.sampling.tier} (Nyquist band ${result.sampling.nyquistOptimalMinArcsecPerPx.toFixed(2)}"–${result.sampling.nyquistOptimalMaxArcsecPerPx.toFixed(2)}"/px) |`,
  );

  if (result.vignetting !== null) {
    lines.push(
      `| Image Circle Coverage | ${result.vignetting.sensorDiagonalMm.toFixed(1)} mm / ${result.vignetting.imageCircleMm.toFixed(1)} mm (${result.vignetting.coverageRatioPct.toFixed(1)}% — ${result.vignetting.status}) |`,
    );
  }

  if (result.targetFraming !== null) {
    lines.push(
      `| Target Framing (${escapeCell(result.targetFraming.target.catalogCode)}) | ${result.targetFraming.targetCapturedPct.toFixed(1)}% captured (${result.targetFraming.isCropped ? "cropped" : "fits"}) |`,
    );
  }

  return lines.join("\n");
}

/**
 * Generates a clean, zero-affiliate-link CloudyNights / Reddit Markdown report covering
 * mount payload safety, optical train backfocus stack, and BOM totals.
 */
export function exportRigBuilderMarkdown(input: RigMarkdownExportInput): string {
  const { backfocus, mountEvaluation, opticalResult } = input;
  const heading = input.title ?? "Deep-Sky Rig Configuration & Backfocus Train";
  const lines: string[] = [`### ${heading}`, ""];

  if (mountEvaluation !== undefined && mountEvaluation !== null) {
    lines.push(
      "#### Mount Payload Safety",
      "",
      "| Field | Value |",
      "| :--- | :--- |",
      ...(input.mountName !== undefined ? [`| Mount | ${escapeCell(input.mountName)} |`] : []),
      `| Drive Type | ${mountEvaluation.driveType} |`,
      `| Imaging Payload | ${mountEvaluation.payloadKg.toFixed(2)} kg / ${mountEvaluation.effectiveLimitKg.toFixed(2)} kg (${mountEvaluation.utilizationPct.toFixed(1)}%) |`,
      `| Safety Status | ${mountEvaluation.status} |`,
    );
    if (mountEvaluation.counterweightCheck !== null) {
      lines.push(
        `| Counterweight Mode | ${mountEvaluation.counterweightCheck.appliedLimitMode} (${mountEvaluation.counterweightCheck.counterweightKg.toFixed(1)} kg) |`,
      );
    }
    if (mountEvaluation.warnings.length > 0) {
      lines.push(`| Warnings | ${mountEvaluation.warnings.map((w) => w.code).join(", ")} |`);
    }
    lines.push("");
  }

  lines.push(
    "#### Optical Train & Backfocus Stack",
    "",
    `- **Solver Status**: ${backfocus.status}`,
    `- **Target Backfocus**: ${backfocus.target.isStrict && backfocus.target.effectiveTargetMm !== null ? `${backfocus.target.effectiveTargetMm.toFixed(2)} mm (base ${backfocus.target.baseTargetMm?.toFixed(2) ?? "N/A"} mm + filter ${formatSignedMm(backfocus.target.filterOffsetMm)})` : "Petzval / Free-Focus Exempt"}`,
    `- **Achieved Mechanical Distance**: ${backfocus.achievedBackfocusMm.toFixed(2)} mm${backfocus.residualMm !== null ? ` (residual ${formatSignedMm(backfocus.residualMm)})` : ""}`,
    "",
    "| # | Role | Component | Optical Length | Front → Rear Interface | Connection |",
    "| :--- | :--- | :--- | :--- | :--- | :--- |",
  );

  backfocus.nodes.forEach((node, idx) => {
    const frontLabel = node.frontPort !== null ? `${node.frontPort.threadStandard} (${node.frontPort.gender})` : "—";
    const rearLabel = node.rearPort !== null ? `${node.rearPort.threadStandard} (${node.rearPort.gender})` : "—";
    const connStatus = node.incomingConnection !== null ? node.incomingConnection.code : "OK";
    lines.push(
      `| ${String(idx + 1)} | ${node.role} | ${escapeCell(node.name)} | ${node.opticalLengthMm.toFixed(2)} mm | ${frontLabel} → ${rearLabel} | ${connStatus} |`,
    );
  });

  if (opticalResult !== undefined && opticalResult !== null) {
    lines.push(
      "",
      "#### Optical Summary",
      "",
      `- **Effective Optics**: ${opticalResult.effectiveFocalLengthMm.toFixed(1)} mm f/${opticalResult.effectiveFocalRatio.toFixed(2)}`,
      `- **FOV**: ${opticalResult.fovWidthDeg.toFixed(2)}° × ${opticalResult.fovHeightDeg.toFixed(2)}° | **Scale**: ${opticalResult.imageScaleArcsecPerPx.toFixed(2)}"/px (${opticalResult.sampling.tier})`,
    );
  }

  lines.push(
    "",
    "#### Bill of Materials (Reference)",
    "",
    "| Component | Qty | Weight (kg) | Est. USD |",
    "| :--- | :---: | :---: | :---: |",
  );

  for (const item of backfocus.bom.items) {
    const weightStr = item.totalWeightKg !== null ? item.totalWeightKg.toFixed(2) : "—";
    const priceStr = item.totalPriceUsd !== null ? `$${item.totalPriceUsd.toFixed(0)}` : "—";
    lines.push(`| ${escapeCell(item.name)} | ${String(item.quantity)} | ${weightStr} | ${priceStr} |`);
  }

  lines.push(
    `| **Total** | — | **${backfocus.bom.totalWeightKg.toFixed(2)} kg** (payload ${backfocus.bom.imagingPayloadKg.toFixed(2)} kg) | **$${backfocus.bom.totalPriceUsd.toFixed(0)}** |`,
  );

  return lines.join("\n");
}
