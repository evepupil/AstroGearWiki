import type { CameraItem, Locale, OpticalAccessoryItem, OtaItem, SmartTelescopeItem } from "@/lib/types";
import type { FovViewportLabels } from "@/components/optics/FovSkyViewport";

/**
 * Clean, provenance-stripped optical catalog DTOs passed to the FOV simulator client.
 * Never carries retailer links, pricing, or commercial metadata to preserve strict
 * CloudyNights clean-tool static HTML compliance.
 */
export interface CleanSmartScopeDto {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly brandName: string;
  readonly href: string;
  readonly lifecycleStatus: SmartTelescopeItem["lifecycleStatus"];
  readonly specs: SmartTelescopeItem["specs"];
}

export interface CleanOtaDto {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly brandName: string;
  readonly href: string;
  readonly lifecycleStatus: OtaItem["lifecycleStatus"];
  readonly specs: Pick<
    OtaItem["specs"],
    "opticalDesign" | "apertureMm" | "focalLengthMm" | "focalRatio" | "imageCircleMm" | "conditionalReducerSlugs"
  >;
}

export interface CleanReducerDto {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly brandName: string;
  readonly href: string;
  readonly accessoryType: OpticalAccessoryItem["specs"]["accessoryType"];
  readonly magnificationFactor: number;
  readonly compatibleOtaSlugs: readonly string[];
}

export interface CleanCameraDto {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly brandName: string;
  readonly href: string;
  readonly lifecycleStatus: CameraItem["lifecycleStatus"];
  readonly specs: Pick<
    CameraItem["specs"],
    | "cameraType"
    | "colorType"
    | "sensorName"
    | "sensorWidthMm"
    | "sensorHeightMm"
    | "diagonalMm"
    | "resolutionW"
    | "resolutionH"
    | "pixelSizeUm"
  >;
}

export interface FovSimulatorLabels {
  readonly pageTitle: string;
  readonly pageSubtitle: string;
  readonly rigBuilderLinkLabel: string;
  readonly quickPresetsLabel: string;
  readonly presetM31Smart: string;
  readonly presetM42Orion: string;
  readonly presetNgc7000Wide: string;
  readonly presetCustomWide: string;
  readonly targetOverviewHeading: string;
  readonly targetTypeLabel: string;
  readonly targetSizeLabel: string;
  readonly targetMagLabel: string;
  readonly targetCoordsLabel: string;
  readonly targetFocalRangeLabel: string;
  readonly targetCategories: Readonly<Record<string, string>>;
  readonly tabSmart: string;
  readonly tabCustom: string;
  readonly targetLabel: string;
  readonly targetNames: Readonly<Record<string, string>>;
  readonly equipmentListTemplate: string;
  readonly addEquipment: string;
  readonly removeEquipment: string;
  readonly maxEquipmentHint: string;
  readonly mosaicMode: string;
  readonly mosaicOff: string;
  readonly mosaic2x2: string;
  readonly nativeFov: string;
  readonly mosaicFov: string;
  readonly rotationLabel: string;
  readonly resetRotation: string;
  readonly coverageLabel: string;
  readonly fitsTarget: string;
  readonly croppedTarget: string;
  readonly customOta: string;
  readonly customCamera: string;
  readonly reducerLabel: string;
  readonly noReducer: string;
  readonly customInputOption: string;
  readonly focalLengthMm: string;
  readonly apertureMm: string;
  readonly imageCircleMmLabel: string;
  readonly magnificationFactor: string;
  readonly effectiveFocalLength: string;
  readonly effectiveFocalRatio: string;
  readonly sensorWidthMm: string;
  readonly sensorHeightMm: string;
  readonly sensorDiagonalMm: string;
  readonly pixelSizeUm: string;
  readonly resolution: string;
  readonly binning: string;
  readonly seeingLabel: string;
  readonly seeingExcellent: string;
  readonly seeingAverage: string;
  readonly seeingCity: string;
  readonly imageScale: string;
  readonly imageScaleUnit: string;
  readonly samplingHeading: string;
  readonly samplingTiers: Readonly<Record<string, string>>;
  readonly imageCircleLabel: string;
  readonly vignetteHeading: string;
  readonly vignetteStatus: Readonly<Record<string, string>>;
  readonly smartVerdictHeading: string;
  readonly verdictFitsNative: string;
  readonly verdictFitsMosaic: string;
  readonly verdictTightCrop: string;
  readonly verdictEqReady: string;
  readonly verdictPortable: string;
  readonly viewSpecs: string;
  readonly openInRig: string;
  readonly copyShareLink: string;
  readonly copyMarkdown: string;
  readonly exportPng: string;
  readonly exporting: string;
  readonly copied: string;
  readonly shareLinkCopied: string;
  readonly markdownCopied: string;
  readonly pngExported: string;
  readonly errorRecoveredFallback: string;
  readonly errorExportFailed: string;
  readonly undisclosed: string;
  readonly weightLabel: string;
  readonly batteryLabel: string;
  readonly dismiss: string;
  readonly viewport: FovViewportLabels;
}

export interface FovSimulatorClientProps {
  readonly locale: Locale;
  readonly rigBuilderHref: string;
  readonly smartTelescopes: readonly CleanSmartScopeDto[];
  readonly otas: readonly CleanOtaDto[];
  readonly reducers: readonly CleanReducerDto[];
  readonly cameras: readonly CleanCameraDto[];
  readonly labels: FovSimulatorLabels;
}
