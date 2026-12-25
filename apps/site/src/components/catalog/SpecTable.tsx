"use client";

import {
  isFieldPresent,
  resolveNullableField,
  roundTo,
  type FieldValue,
  type MissingReason,
} from "@astrogear/catalog/runtime";
import { useSitePreferences } from "@/components/shell/SitePreferencesProvider";
import { Badge, cn } from "@/components/ui";
import {
  formatFocalRatio,
  formatFovDimensions,
  formatLengthValue,
  formatMillimetersExact,
  formatWeightValue,
} from "@/lib/format";
import type { CatalogItem, InterfacePort, UnitSystem } from "@/lib/types";
import { ProvenanceBadge, type ProvenanceBadgeLabels } from "./ProvenanceBadge";

export interface SpecPercentileMeta {
  readonly percentile: number;
  readonly label: string;
}

export interface SpecTableLabels {
  readonly heading: string;
  readonly metricUnit: string;
  readonly imperialUnit: string;
  readonly yes: string;
  readonly no: string;
  readonly none: string;
  readonly missingReasons: Readonly<Record<MissingReason, string>>;
  readonly provenance: ProvenanceBadgeLabels;
  readonly groupTitles: {
    readonly optics: string;
    readonly sensor: string;
    readonly mechanics: string;
    readonly backfocus: string;
    readonly payload: string;
    readonly tracking: string;
    readonly features: string;
    readonly filterOptics: string;
  };
  readonly specLabels: Readonly<Record<string, string>>;
  readonly enumLabels: Readonly<Record<string, string>>;
}

export interface SpecTableProps {
  readonly item: CatalogItem;
  readonly portsById: Readonly<Record<string, InterfacePort>>;
  readonly labels: SpecTableLabels;
  readonly percentilesByKey?: Readonly<Record<string, SpecPercentileMeta>> | undefined;
}

interface SpecRow {
  readonly key: string;
  readonly label: string;
  readonly hint?: string | undefined;
  readonly field: FieldValue<string>;
  readonly numeric?: boolean | undefined;
  readonly fieldSourceKey?: string | undefined;
}

interface SpecGroup {
  readonly id: string;
  readonly title: string;
  readonly rows: readonly SpecRow[];
}

const SPEC_TOOLTIP_HINTS: Readonly<Record<string, string>> = {
  aperture: "Clear objective diameter controlling light-gathering power and resolving limit.",
  focalLength: "Effective focal length determining magnification and field of view.",
  focalRatio: "Focal length divided by aperture; lower f-numbers collect extended nebula light faster.",
  imageCircle: "Corrected flat-field diameter at the focal plane without severe edge vignetting or coma.",
  nativeBackfocus: "Required mechanical distance from rear optics shoulder to camera sensor plane.",
  reducedBackfocus: "Required backfocus distance when the dedicated reducer/flattener is installed.",
  flangeDistance: "Mechanical distance from camera front thread shoulder to the image sensor surface.",
  filterOffset: "Refractive focus shift (+t/3) added to mechanical backfocus by glass filter thickness.",
  harmonicNoCw: "Rated payload without counterweight shaft on strain-wave harmonic drives.",
  harmonicWithCw: "Rated payload with counterweight bar and weight installed.",
  pixelSize: "Physical pixel pitch in microns; governs sampling arcsec/pixel with focal length.",
};

function presentText(value: string): FieldValue<string> {
  return { status: "present", value };
}

function formatPort(port: InterfacePort | undefined, fallbackId: string, noneLabel: string): FieldValue<string> {
  if (port === undefined) {
    return fallbackId === "none" ? { status: "missing", reason: "not_applicable" } : presentText(fallbackId);
  }
  if (port.threadStandard === "none") {
    return presentText(noneLabel);
  }
  const pitchPart = port.pitchMm !== undefined && port.pitchMm !== null ? ` (${String(port.pitchMm)}mm pitch)` : "";
  return presentText(`${port.label}${pitchPart}`);
}

function formatBool(value: boolean, labels: SpecTableLabels): FieldValue<string> {
  return presentText(value ? labels.yes : labels.no);
}

function formatLengthField(
  mm: number | null | undefined,
  unitSystem: UnitSystem,
  fallbackReason: MissingReason = "undisclosed",
  decimals = 1,
): FieldValue<string> {
  const resolved = resolveNullableField(mm, fallbackReason);
  if (!isFieldPresent(resolved)) {
    return resolved;
  }
  return presentText(formatLengthValue(resolved.value, unitSystem, decimals));
}

function formatWeightField(
  kg: number | null | undefined,
  unitSystem: UnitSystem,
  fallbackReason: MissingReason = "undisclosed",
): FieldValue<string> {
  const resolved = resolveNullableField(kg, fallbackReason);
  if (!isFieldPresent(resolved)) {
    return resolved;
  }
  return presentText(formatWeightValue(resolved.value, unitSystem, 2));
}

function buildSpecGroups(
  item: CatalogItem,
  portsById: Readonly<Record<string, InterfacePort>>,
  unitSystem: UnitSystem,
  labels: SpecTableLabels,
): readonly SpecGroup[] {
  const sl = (key: string): string => labels.specLabels[key] ?? key;
  const el = (key: string, fallback: string): string => labels.enumLabels[key] ?? fallback;

  switch (item.category) {
    case "smart_telescope": {
      const s = item.specs;
      const mosaicFovField: FieldValue<string> = s.supportsMosaic
        ? s.maxMosaicFovWdeg !== undefined &&
          s.maxMosaicFovWdeg !== null &&
          s.maxMosaicFovHdeg !== undefined &&
          s.maxMosaicFovHdeg !== null
          ? presentText(formatFovDimensions(s.maxMosaicFovWdeg, s.maxMosaicFovHdeg))
          : { status: "missing", reason: "undisclosed" }
        : { status: "missing", reason: "not_applicable" };

      const batteryField = resolveNullableField(s.batteryHours, "undisclosed");

      return [
        {
          id: "optics",
          title: labels.groupTitles.optics,
          rows: [
            {
              key: "aperture",
              label: sl("aperture"),
              field: formatLengthField(s.apertureMm, unitSystem, "undisclosed", 1),
              numeric: true,
              fieldSourceKey: "apertureMm",
            },
            {
              key: "focalLength",
              label: sl("focalLength"),
              field: formatLengthField(s.focalLengthMm, unitSystem, "undisclosed", 1),
              numeric: true,
              fieldSourceKey: "focalLengthMm",
            },
            {
              key: "focalRatio",
              label: sl("focalRatio"),
              field: presentText(formatFocalRatio(s.focalRatio)),
              numeric: true,
              fieldSourceKey: "focalRatio",
            },
            {
              key: "nativeFov",
              label: sl("nativeFov"),
              field: presentText(formatFovDimensions(s.nativeFovWdeg, s.nativeFovHdeg)),
              numeric: true,
              fieldSourceKey: "nativeFovWdeg",
            },
            {
              key: "mosaicSupport",
              label: sl("mosaicSupport"),
              field: formatBool(s.supportsMosaic, labels),
            },
            {
              key: "maxMosaicFov",
              label: sl("maxMosaicFov"),
              field: mosaicFovField,
              numeric: true,
            },
          ],
        },
        {
          id: "sensor",
          title: labels.groupTitles.sensor,
          rows: [
            { key: "sensorName", label: sl("sensorName"), field: presentText(s.sensorName) },
            {
              key: "sensorSize",
              label: sl("sensorSize"),
              field: presentText(
                `${formatLengthValue(s.sensorWidthMm, unitSystem, 2)} × ${formatLengthValue(s.sensorHeightMm, unitSystem, 2)}`,
              ),
              numeric: true,
            },
            {
              key: "pixelSize",
              label: sl("pixelSize"),
              field: presentText(`${roundTo(s.pixelSizeUm, 2).toFixed(2)} μm`),
              numeric: true,
            },
            {
              key: "resolution",
              label: sl("resolution"),
              field: presentText(`${String(s.resolutionW)} × ${String(s.resolutionH)} px`),
              numeric: true,
            },
          ],
        },
        {
          id: "features",
          title: labels.groupTitles.features,
          rows: [
            {
              key: "weight",
              label: sl("weight"),
              field: formatWeightField(s.totalWeightKg, unitSystem),
              numeric: true,
            },
            { key: "eqMode", label: sl("eqMode"), field: formatBool(s.eqModeSupported, labels) },
            {
              key: "batteryHours",
              label: sl("batteryHours"),
              field: isFieldPresent(batteryField) ? presentText(`${roundTo(batteryField.value, 1)} h`) : batteryField,
              numeric: true,
            },
            {
              key: "builtInFilters",
              label: sl("builtInFilters"),
              field: s.builtInFilters.length > 0 ? presentText(s.builtInFilters.join(", ")) : presentText(labels.none),
            },
          ],
        },
      ];
    }

    case "ota": {
      const s = item.specs;
      const nativeBfReason: MissingReason =
        s.backfocusMode === "none_petzval" || s.backfocusMode === "conditional_reducer"
          ? "not_applicable"
          : "undisclosed";
      const reducedBfReason: MissingReason =
        s.backfocusMode === "none_petzval" || s.backfocusMode === "strict_fixed" ? "not_applicable" : "undisclosed";
      const focuserField = resolveNullableField(s.focuserSizeIn, "undisclosed");

      return [
        {
          id: "optics",
          title: labels.groupTitles.optics,
          rows: [
            {
              key: "opticalDesign",
              label: sl("opticalDesign"),
              field: presentText(el(`design.${s.opticalDesign}`, s.opticalDesign)),
            },
            {
              key: "aperture",
              label: sl("aperture"),
              field: formatLengthField(s.apertureMm, unitSystem, "undisclosed", 1),
              numeric: true,
              fieldSourceKey: "apertureMm",
            },
            {
              key: "focalLength",
              label: sl("focalLength"),
              field: formatLengthField(s.focalLengthMm, unitSystem, "undisclosed", 1),
              numeric: true,
              fieldSourceKey: "focalLengthMm",
            },
            {
              key: "focalRatio",
              label: sl("focalRatio"),
              field: presentText(formatFocalRatio(s.focalRatio)),
              numeric: true,
            },
            {
              key: "imageCircle",
              label: sl("imageCircle"),
              field: formatLengthField(s.imageCircleMm, unitSystem, "undisclosed", 1),
              numeric: true,
              fieldSourceKey: "imageCircleMm",
            },
          ],
        },
        {
          id: "backfocus",
          title: labels.groupTitles.backfocus,
          rows: [
            {
              key: "backfocusMode",
              label: sl("backfocusMode"),
              field: presentText(el(`backfocusMode.${s.backfocusMode}`, s.backfocusMode)),
            },
            {
              key: "nativeBackfocus",
              label: sl("nativeBackfocus"),
              field: formatLengthField(s.nativeBackfocusMm, unitSystem, nativeBfReason, 2),
              numeric: true,
              fieldSourceKey: "nativeBackfocusMm",
            },
            {
              key: "reducedBackfocus",
              label: sl("reducedBackfocus"),
              field: formatLengthField(s.reducedBackfocusMm, unitSystem, reducedBfReason, 2),
              numeric: true,
              fieldSourceKey: "reducedBackfocusMm",
            },
            {
              key: "rearPort",
              label: sl("rearPort"),
              field: formatPort(portsById[s.rearPortId], s.rearPortId, labels.none),
              fieldSourceKey: "rearPortId",
            },
          ],
        },
        {
          id: "mechanics",
          title: labels.groupTitles.mechanics,
          rows: [
            {
              key: "tubeLength",
              label: sl("tubeLength"),
              field: formatLengthField(s.tubeLengthMm, unitSystem, "undisclosed", 1),
              numeric: true,
            },
            {
              key: "weight",
              label: sl("weight"),
              field: formatWeightField(item.weightKg, unitSystem, "undisclosed"),
              numeric: true,
            },
            {
              key: "focuserSize",
              label: sl("focuserSize"),
              field: isFieldPresent(focuserField)
                ? presentText(
                    unitSystem === "metric"
                      ? `${roundTo(focuserField.value * 25.4, 1).toFixed(1)} mm (${roundTo(focuserField.value, 2)}")`
                      : `${roundTo(focuserField.value, 2)}"`,
                  )
                : focuserField,
              numeric: true,
            },
          ],
        },
      ];
    }

    case "mount": {
      const s = item.specs;
      const isHarmonic = s.driveType === "harmonic";
      const photoRatioField: FieldValue<string> = isHarmonic
        ? { status: "missing", reason: "not_applicable" }
        : s.recommendedPhotoRatioMin !== undefined &&
            s.recommendedPhotoRatioMin !== null &&
            s.recommendedPhotoRatioMax !== undefined &&
            s.recommendedPhotoRatioMax !== null
          ? presentText(
              `${Math.round(s.recommendedPhotoRatioMin * 100)}% – ${Math.round(s.recommendedPhotoRatioMax * 100)}%`,
            )
          : { status: "missing", reason: "undisclosed" };

      const torqueField = resolveNullableField(s.maxTorqueNm, isHarmonic ? "undisclosed" : "not_applicable");
      const peField = resolveNullableField(s.periodicErrorArcsec, "undisclosed");

      return [
        {
          id: "payload",
          title: labels.groupTitles.payload,
          rows: [
            {
              key: "driveType",
              label: sl("driveType"),
              field: presentText(el(`driveType.${s.driveType}`, s.driveType)),
            },
            {
              key: "headWeight",
              label: sl("headWeight"),
              field: formatWeightField(s.mountHeadWeightKg, unitSystem),
              numeric: true,
              fieldSourceKey: "mountHeadWeightKg",
            },
            {
              key: "ratedPayload",
              label: sl("ratedPayload"),
              field: formatWeightField(s.ratedPayloadKg, unitSystem, isHarmonic ? "not_applicable" : "undisclosed"),
              numeric: true,
              fieldSourceKey: "ratedPayloadKg",
            },
            { key: "photoRatio", label: sl("photoRatio"), field: photoRatioField, numeric: true },
            {
              key: "harmonicNoCw",
              label: sl("harmonicNoCw"),
              field: formatWeightField(s.harmonicNoCwKg, unitSystem, isHarmonic ? "undisclosed" : "not_applicable"),
              numeric: true,
              fieldSourceKey: "harmonicNoCwKg",
            },
            {
              key: "harmonicWithCw",
              label: sl("harmonicWithCw"),
              field: formatWeightField(s.harmonicWithCwKg, unitSystem, isHarmonic ? "undisclosed" : "not_applicable"),
              numeric: true,
              fieldSourceKey: "harmonicWithCwKg",
            },
            {
              key: "maxCounterweight",
              label: sl("maxCounterweight"),
              field: formatWeightField(
                s.maxCounterweightKg,
                unitSystem,
                s.driveType === "alt_az" ? "not_applicable" : "undisclosed",
              ),
              numeric: true,
            },
          ],
        },
        {
          id: "tracking",
          title: labels.groupTitles.tracking,
          rows: [
            {
              key: "maxTorque",
              label: sl("maxTorque"),
              field: isFieldPresent(torqueField) ? presentText(`${roundTo(torqueField.value, 1)} N·m`) : torqueField,
              numeric: true,
            },
            {
              key: "periodicError",
              label: sl("periodicError"),
              field: isFieldPresent(peField) ? presentText(`±${roundTo(peField.value, 1)}"`) : peField,
              numeric: true,
            },
            { key: "goto", label: sl("goto"), field: formatBool(s.gotoSupported, labels) },
            { key: "tripodRequired", label: sl("tripodRequired"), field: formatBool(s.tripodRequired, labels) },
          ],
        },
      ];
    }

    case "camera": {
      const s = item.specs;
      const qeField = resolveNullableField(s.qePeakPct, "undisclosed");

      return [
        {
          id: "sensor",
          title: labels.groupTitles.sensor,
          rows: [
            {
              key: "cameraType",
              label: sl("cameraType"),
              field: presentText(el(`cameraType.${s.cameraType}`, s.cameraType)),
            },
            {
              key: "colorType",
              label: sl("colorType"),
              field: presentText(el(`colorType.${s.colorType}`, s.colorType)),
            },
            { key: "sensorName", label: sl("sensorName"), field: presentText(s.sensorName) },
            {
              key: "sensorSize",
              label: sl("sensorSize"),
              field: presentText(
                `${formatLengthValue(s.sensorWidthMm, unitSystem, 2)} × ${formatLengthValue(s.sensorHeightMm, unitSystem, 2)}`,
              ),
              numeric: true,
            },
            {
              key: "diagonal",
              label: sl("sensorDiagonal"),
              field: formatLengthField(s.diagonalMm, unitSystem, "undisclosed", 2),
              numeric: true,
            },
            {
              key: "resolution",
              label: sl("resolution"),
              field: presentText(`${String(s.resolutionW)} × ${String(s.resolutionH)} px`),
              numeric: true,
            },
            {
              key: "pixelSize",
              label: sl("pixelSize"),
              field: presentText(`${roundTo(s.pixelSizeUm, 2).toFixed(2)} μm`),
              numeric: true,
            },
            { key: "bitDepth", label: sl("bitDepth"), field: presentText(`${String(s.bitDepth)}-bit`), numeric: true },
            {
              key: "qePeak",
              label: sl("qePeak"),
              field: isFieldPresent(qeField) ? presentText(`${roundTo(qeField.value, 1)}%`) : qeField,
              numeric: true,
            },
          ],
        },
        {
          id: "backfocus",
          title: labels.groupTitles.backfocus,
          rows: [
            {
              key: "flangeDistance",
              label: sl("flangeDistance"),
              field: formatLengthField(s.flangeDistanceMm, unitSystem, "undisclosed", 2),
              numeric: true,
              fieldSourceKey: "flangeDistanceMm",
            },
            { key: "tiltPlate", label: sl("tiltPlate"), field: formatBool(s.hasRemovableTiltPlate, labels) },
            {
              key: "flangeWithoutTilt",
              label: sl("flangeWithoutTilt"),
              field: formatLengthField(
                s.flangeWithoutTiltMm,
                unitSystem,
                s.hasRemovableTiltPlate ? "undisclosed" : "not_applicable",
                2,
              ),
              numeric: true,
              fieldSourceKey: "flangeWithoutTiltMm",
            },
            {
              key: "frontPort",
              label: sl("frontPort"),
              field: formatPort(portsById[s.frontPortId], s.frontPortId, labels.none),
              fieldSourceKey: "frontPortId",
            },
            {
              key: "weight",
              label: sl("weight"),
              field: formatWeightField(item.weightKg, unitSystem, "undisclosed"),
              numeric: true,
            },
          ],
        },
      ];
    }

    case "optical_accessory": {
      const s = item.specs;
      const isOpticalMultiplier =
        s.accessoryType === "reducer_flattener" || s.accessoryType === "barlow" || s.accessoryType === "flattener";
      const magField = resolveNullableField(
        s.magnificationFactor,
        isOpticalMultiplier ? "undisclosed" : "not_applicable",
      );

      return [
        {
          id: "backfocus",
          title: labels.groupTitles.backfocus,
          rows: [
            {
              key: "accessoryType",
              label: sl("accessoryType"),
              field: presentText(el(`accessoryType.${s.accessoryType}`, s.accessoryType)),
            },
            {
              key: "opticalLength",
              label: sl("opticalLength"),
              field: formatLengthField(s.opticalLengthMm, unitSystem, "undisclosed", 2),
              numeric: true,
              fieldSourceKey: "opticalLengthMm",
            },
            {
              key: "magnification",
              label: sl("magnification"),
              field: isFieldPresent(magField) ? presentText(`${roundTo(magField.value, 2)}×`) : magField,
              numeric: true,
            },
            {
              key: "reducedBackfocus",
              label: sl("reducedBackfocus"),
              field: formatLengthField(
                s.targetBackfocusOverrideMm,
                unitSystem,
                isOpticalMultiplier ? "undisclosed" : "not_applicable",
                2,
              ),
              numeric: true,
            },
            {
              key: "frontPort",
              label: sl("frontPort"),
              field: formatPort(portsById[s.frontPortId], s.frontPortId, labels.none),
            },
            {
              key: "rearPort",
              label: sl("rearPort"),
              field: formatPort(portsById[s.rearPortId], s.rearPortId, labels.none),
            },
            {
              key: "weight",
              label: sl("weight"),
              field: formatWeightField(item.weightKg, unitSystem, "undisclosed"),
              numeric: true,
            },
          ],
        },
      ];
    }

    case "filter": {
      const s = item.specs;
      const shiftMm = s.thicknessMm * (1 - 1 / s.refractiveIndex);
      return [
        {
          id: "filterOptics",
          title: labels.groupTitles.filterOptics,
          rows: [
            {
              key: "filterType",
              label: sl("filterType"),
              field: presentText(el(`filterType.${s.filterType}`, s.filterType)),
            },
            {
              key: "sizeSpec",
              label: sl("sizeSpec"),
              field: presentText(el(`filterSize.${s.sizeSpec}`, s.sizeSpec)),
            },
            {
              key: "thickness",
              label: sl("thickness"),
              field: formatLengthField(s.thicknessMm, unitSystem, "undisclosed", 2),
              numeric: true,
              fieldSourceKey: "thicknessMm",
            },
            {
              key: "refractiveIndex",
              label: sl("refractiveIndex"),
              field: presentText(`n = ${roundTo(s.refractiveIndex, 2).toFixed(2)}`),
              numeric: true,
            },
            {
              key: "filterOffset",
              label: sl("filterOffset"),
              field: presentText(
                `+${unitSystem === "metric" ? formatMillimetersExact(shiftMm, 2) : formatLengthValue(shiftMm, "imperial", 3)}`,
              ),
              numeric: true,
            },
            {
              key: "weight",
              label: sl("weight"),
              field: formatWeightField(item.weightKg, unitSystem, "undisclosed"),
              numeric: true,
            },
          ],
        },
      ];
    }
  }
}

/**
 * Clean 2-column grouped specifications aligned with wiki-tpl / grinderwiki:
 * - Dashed underline labels with accessible hover explanation
 * - Compact provenance badges
 * - 40x4px category percentile scale bar under ranked numeric rows
 */
export function SpecTable({ item, portsById, labels, percentilesByKey }: SpecTableProps) {
  const { unitSystem } = useSitePreferences();
  const groups = buildSpecGroups(item, portsById, unitSystem, labels);

  return (
    <section aria-labelledby="specs-heading" className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="specs-heading"
          className="text-xl leading-7 font-semibold tracking-tight text-foreground md:text-[22px]"
        >
          {labels.heading}
        </h2>
        <Badge variant="outline" className="font-mono text-xs tabular-nums">
          {unitSystem === "metric" ? labels.metricUnit : labels.imperialUnit}
        </Badge>
      </div>

      <div className="flex flex-col divide-y divide-border rounded-2xl border border-border bg-card">
        {groups.map((group) => (
          <div key={group.id} className="p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-2">
              <h3 className="text-base leading-6 font-semibold text-foreground">{group.title}</h3>
              <ProvenanceBadge provenance={item.provenance} labels={labels.provenance} />
            </div>

            <dl className="grid grid-cols-1 gap-x-10 gap-y-4 sm:grid-cols-2">
              {group.rows.map((row) => {
                const fieldSource =
                  row.fieldSourceKey !== undefined ? item.provenance.fieldSources?.[row.fieldSourceKey] : undefined;
                const tooltip = row.hint ?? SPEC_TOOLTIP_HINTS[row.key];
                const percentileMeta = percentilesByKey?.[row.key];

                return (
                  <div
                    key={row.key}
                    className="flex min-w-0 flex-col gap-1 border-b border-border/60 pb-3 last:border-b-0 sm:border-b-0 sm:pb-0"
                  >
                    <dt className="text-xs leading-4 text-muted-foreground">
                      <span
                        title={tooltip}
                        className={cn(
                          tooltip !== undefined &&
                            "cursor-help underline decoration-muted-foreground/45 decoration-dashed underline-offset-4",
                        )}
                      >
                        {row.label}
                      </span>
                    </dt>

                    <dd className="flex flex-wrap items-center gap-1.5">
                      {isFieldPresent(row.field) ? (
                        <span
                          className={cn(
                            "text-[15px] leading-5 font-medium text-foreground",
                            row.numeric && "tabular-nums",
                          )}
                        >
                          {row.field.value}
                        </span>
                      ) : (
                        <span
                          data-missing-reason={row.field.reason}
                          className={
                            row.field.reason === "conflicting"
                              ? "inline-flex items-center rounded-full border border-dashed border-status-caution-stroke bg-status-caution-bg px-2 py-0.5 text-xs font-medium text-status-caution-fg"
                              : "text-sm text-muted-foreground"
                          }
                        >
                          {labels.missingReasons[row.field.reason]}
                        </span>
                      )}

                      {fieldSource !== undefined ? (
                        <ProvenanceBadge
                          provenance={item.provenance}
                          fieldProvenance={fieldSource}
                          labels={labels.provenance}
                          compact
                        />
                      ) : null}
                    </dd>

                    {percentileMeta !== undefined ? (
                      <div className="mt-0.5 flex items-center gap-2">
                        <div
                          className="relative h-1 w-10 shrink-0 rounded-full bg-input"
                          role="progressbar"
                          aria-valuenow={percentileMeta.percentile}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-label={`${row.label}: ${percentileMeta.label}`}
                        >
                          <span
                            className="absolute top-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-foreground"
                            style={{ left: `${Math.max(8, Math.min(92, percentileMeta.percentile))}%` }}
                          />
                        </div>
                        <span className="text-[13px] leading-4 text-muted-foreground tabular-nums">
                          {percentileMeta.label}
                        </span>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </dl>
          </div>
        ))}
      </div>
    </section>
  );
}
