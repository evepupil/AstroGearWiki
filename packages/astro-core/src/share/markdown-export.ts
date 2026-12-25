import type { MountDriveType, PortGender, ThreadStandard } from "@astrogear/catalog";
import type { BackfocusRigSolution, OpticalTrainNodeRole, SpacerSolverStatus } from "../backfocus/spacer-solver";
import type { PortConnectionCode } from "../backfocus/thread-checker";
import type { OpticalMathResult, SamplingDiagnosisTier, VignettingStatus } from "../fov/optical-math";
import type { SmartCompareResult, SmartFramingVerdict } from "../fov/smart-compare";
import type { MountPayloadEvaluation, PayloadSafetyStatus, PayloadWarningCode } from "../mount/payload-engine";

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

const FRAMING_VERDICT_LABELS: Readonly<Record<SmartFramingVerdict, string>> = {
  fits_comfortably: "Fits comfortably",
  fits_tight: "Fits tightly",
  too_wide_small_target: "Very wide field (small target)",
  cropped_use_mosaic: "Cropped natively (use mosaic)",
  cropped_even_in_mosaic: "Cropped even in mosaic",
};

const SAMPLING_TIER_LABELS: Readonly<Record<SamplingDiagnosisTier, string>> = {
  severely_oversampled: "Severely oversampled",
  oversampled: "Oversampled",
  optimal: "Optimal sampling",
  undersampled: "Undersampled",
  severely_undersampled: "Severely undersampled",
};

const VIGNETTING_STATUS_LABELS: Readonly<Record<VignettingStatus, string>> = {
  safe: "Ample coverage",
  caution: "Edge caution",
  danger: "Vignetting exceeded",
};

const DRIVE_TYPE_LABELS: Readonly<Record<MountDriveType, string>> = {
  german_worm: "German Equatorial (Worm Drive)",
  harmonic: "Harmonic (Strain-Wave)",
  alt_az: "Alt-Azimuth",
};

const PAYLOAD_STATUS_LABELS: Readonly<Record<PayloadSafetyStatus, string>> = {
  safe: "Safe",
  caution: "Caution",
  tight: "Tight Margin",
  danger: "Overload / Danger",
};

const PAYLOAD_WARNING_LABELS: Readonly<Record<PayloadWarningCode, string>> = {
  WORM_PHOTO_CAUTION_ZONE: "Photographic payload caution zone (50–60%)",
  WORM_PHOTO_TIGHT_ZONE: "Photographic payload tight margin (60–65%)",
  WORM_PHOTO_OVERLOAD: "Exceeds recommended photographic payload limit (>65%)",
  LONG_TUBE_WIND_AND_MOMENT_ARM: "Long optical tube (wind & moment-arm sensitivity)",
  LONG_FOCAL_GUIDING_SENSITIVITY: "Long focal length (demanding guiding precision)",
  HARMONIC_NEAR_CAPACITY: "Approaching harmonic payload capacity",
  HARMONIC_OVER_CAPACITY: "Exceeds harmonic payload capacity",
  HARMONIC_REQUIRES_COUNTERWEIGHT_KIT: "Counterweight kit required for this payload",
  COUNTERWEIGHT_EXCEEDS_MAX: "Counterweight exceeds mount maximum rating",
  HARMONIC_OVER_COUNTERWEIGHTED: "Over-counterweighted (reverse torque on drive)",
  HARMONIC_TORQUE_NEAR_LIMIT: "Net torque approaching safe limit",
  HARMONIC_TORQUE_LIMIT_EXCEEDED: "Exceeds maximum rated torque",
  HARMONIC_TORQUE_LIMIT_UNKNOWN: "Manufacturer max torque unspecified (reference threshold used)",
  HARMONIC_TRIPOD_TIP_OVER_RISK: "Verify tripod stability and tip-over margin",
  ALT_AZ_FIELD_ROTATION_LIMIT: "Alt-Az field rotation limits long exposures",
  ALT_AZ_OVER_CAPACITY: "Exceeds Alt-Az payload capacity",
};

const NODE_ROLE_LABELS: Readonly<Record<OpticalTrainNodeRole, string>> = {
  ota: "Telescope (OTA)",
  reducer_flattener: "Reducer / Flattener",
  fixed_accessory: "Accessory",
  solved_spacer: "Spacer / Adapter",
  camera: "Camera",
};

const PORT_GENDER_LABELS: Readonly<Record<PortGender, string>> = {
  male: "Male",
  female: "Female",
  bayonet_body: "Camera Bayonet",
  bayonet_lens: "Lens Bayonet",
  clamp: "Clamp",
  none: "None",
};

const CONNECTION_CODE_LABELS: Readonly<Record<PortConnectionCode, string>> = {
  COMPATIBLE: "Compatible",
  GENDER_CONFLICT: "Gender conflict",
  THREAD_PITCH_MISMATCH: "Thread pitch mismatch",
  DIAMETER_MISMATCH_NEEDS_ADAPTER: "Adapter required",
  NO_THREAD_INTERFACE: "No threaded interface",
};

const THREAD_STANDARD_LABELS: Readonly<Partial<Record<ThreadStandard, string>>> = {
  SCT_2in: '2" SCT',
  "SCT_3.29in": '3.29" SCT',
  Canon_EF: "Canon EF",
  Canon_RF: "Canon RF",
  Nikon_F: "Nikon F",
  Nikon_Z: "Nikon Z",
  Sony_E: "Sony E",
  Fuji_X: "Fuji X",
  "1.25in_barrel": '1.25" barrel',
  "2in_barrel": '2" barrel',
  none: "None",
};

function formatThreadStandard(standard: ThreadStandard): string {
  return THREAD_STANDARD_LABELS[standard] ?? standard;
}

function formatSolverStatus(backfocus: BackfocusRigSolution): string {
  const status: SpacerSolverStatus = backfocus.status;
  switch (status) {
    case "solved_exact":
      return "Exact backfocus match";
    case "solved_within_tolerance":
      return "Matched within tolerance";
    case "petzval_exempt":
      return backfocus.target.resolutionReason === "needs_flattener_or_reducer"
        ? "Flattener / reducer required (no fixed bare-OTA target)"
        : "Petzval / free-focus exempt";
    case "thread_blocked":
      switch (backfocus.blockReason) {
        case "pitch_mismatch":
          return "Blocked by thread pitch mismatch (stripping risk)";
        case "gender_conflict":
          return "Blocked by male/female gender conflict";
        case "diameter_mismatch":
          return "Blocked by interface diameter mismatch";
        default:
          return "Blocked by missing adapter path";
      }
    case "insufficient_backfocus":
      return "Insufficient backfocus";
    case "no_solution_within_tolerance":
      return "No spacer stack within tolerance";
  }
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
    const verdictLabel = FRAMING_VERDICT_LABELS[framingVerdict];

    lines.push(
      `| ${escapeCell(item.name)} | ${optics} | ${nativeFov} | ${mosaicFov} | ${pixelScaleArcsecPerPx.toFixed(2)}" | ${weight} | ${battery} | ${verdictLabel} |`,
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
    `| Sampling Diagnosis (${result.sampling.seeingArcsec.toFixed(1)}" seeing) | ${SAMPLING_TIER_LABELS[result.sampling.tier]} (Nyquist band ${result.sampling.nyquistOptimalMinArcsecPerPx.toFixed(2)}"–${result.sampling.nyquistOptimalMaxArcsecPerPx.toFixed(2)}"/px) |`,
  );

  if (result.vignetting !== null) {
    lines.push(
      `| Image Circle Coverage | ${result.vignetting.sensorDiagonalMm.toFixed(1)} mm / ${result.vignetting.imageCircleMm.toFixed(1)} mm (${result.vignetting.coverageRatioPct.toFixed(1)}% — ${VIGNETTING_STATUS_LABELS[result.vignetting.status]}) |`,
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
      `| Drive Type | ${DRIVE_TYPE_LABELS[mountEvaluation.driveType]} |`,
      `| Imaging Payload | ${mountEvaluation.payloadKg.toFixed(2)} kg / ${mountEvaluation.effectiveLimitKg.toFixed(2)} kg (${mountEvaluation.utilizationPct.toFixed(1)}%) |`,
      `| Safety Status | ${PAYLOAD_STATUS_LABELS[mountEvaluation.status]} |`,
    );
    if (mountEvaluation.counterweightCheck !== null) {
      const cwModeLabel =
        mountEvaluation.counterweightCheck.appliedLimitMode === "with_counterweight"
          ? "With counterweight"
          : "Without counterweight";
      lines.push(
        `| Counterweight Mode | ${cwModeLabel} (${mountEvaluation.counterweightCheck.counterweightKg.toFixed(1)} kg) |`,
      );
    }
    if (mountEvaluation.warnings.length > 0) {
      lines.push(`| Advisories | ${mountEvaluation.warnings.map((w) => PAYLOAD_WARNING_LABELS[w.code]).join("; ")} |`);
    }
    lines.push("");
  }

  const targetSummary =
    backfocus.target.isStrict && backfocus.target.effectiveTargetMm !== null
      ? `${backfocus.target.effectiveTargetMm.toFixed(2)} mm (base ${backfocus.target.baseTargetMm?.toFixed(2) ?? "N/A"} mm + filter ${formatSignedMm(backfocus.target.filterOffsetMm)})`
      : backfocus.target.resolutionReason === "needs_flattener_or_reducer"
        ? "Flattener / Corrector Recommended (No Fixed Bare-OTA Target)"
        : "Petzval / Free-Focus Exempt";

  lines.push(
    "#### Optical Train & Backfocus Stack",
    "",
    `- **Solver Status**: ${formatSolverStatus(backfocus)}`,
    `- **Target Backfocus**: ${targetSummary}`,
    `- **Achieved Mechanical Distance**: ${backfocus.achievedBackfocusMm.toFixed(2)} mm${backfocus.residualMm !== null ? ` (residual ${formatSignedMm(backfocus.residualMm)})` : ""}`,
    "",
    "| # | Role | Component | Optical Length | Front → Rear Interface | Connection |",
    "| :--- | :--- | :--- | :--- | :--- | :--- |",
  );

  backfocus.nodes.forEach((node, idx) => {
    const frontLabel =
      node.frontPort !== null
        ? `${formatThreadStandard(node.frontPort.threadStandard)} (${PORT_GENDER_LABELS[node.frontPort.gender]})`
        : "—";
    const rearLabel =
      node.rearPort !== null
        ? `${formatThreadStandard(node.rearPort.threadStandard)} (${PORT_GENDER_LABELS[node.rearPort.gender]})`
        : "—";
    const connStatus =
      node.incomingConnection !== null ? CONNECTION_CODE_LABELS[node.incomingConnection.code] : "Direct / Dedicated";
    lines.push(
      `| ${String(idx + 1)} | ${NODE_ROLE_LABELS[node.role]} | ${escapeCell(node.name)} | ${node.opticalLengthMm.toFixed(2)} mm | ${frontLabel} → ${rearLabel} | ${connStatus} |`,
    );
  });

  if (opticalResult !== undefined && opticalResult !== null) {
    lines.push(
      "",
      "#### Optical Summary",
      "",
      `- **Effective Optics**: ${opticalResult.effectiveFocalLengthMm.toFixed(1)} mm f/${opticalResult.effectiveFocalRatio.toFixed(2)}`,
      `- **FOV**: ${opticalResult.fovWidthDeg.toFixed(2)}° × ${opticalResult.fovHeightDeg.toFixed(2)}° | **Scale**: ${opticalResult.imageScaleArcsecPerPx.toFixed(2)}"/px (${SAMPLING_TIER_LABELS[opticalResult.sampling.tier]})`,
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
