import { isLegacyOrClosed, roundTo } from "@astrogear/catalog";
import {
  DEFAULT_FOV_CUSTOM_STATE,
  DEFAULT_RIG_BUILDER_STATE,
  encodeFovShareParams,
  encodeRigShareParams,
} from "@astrogear/astro-core";
import {
  formatFocalRatio,
  formatFovDimensions,
  formatItemReferencePrice,
  formatLengthValue,
  formatMillimetersExact,
  formatWeightValue,
} from "@/lib/format";
import { localizePath } from "@/lib/i18n";
import type { SiteTranslator } from "@/lib/i18n";
import type {
  Brand,
  CameraItem,
  CatalogItem,
  EquipmentCategory,
  FilterItem,
  GeoRegion,
  InterfacePort,
  Locale,
  MountItem,
  OpticalAccessoryItem,
  OtaItem,
  SmartTelescopeItem,
  UnitSystem,
} from "@/lib/types";

export interface CompareSpecRow {
  readonly id: string;
  readonly label: string;
  readonly values: readonly string[];
  readonly hasDifference: boolean;
  readonly isNumeric?: boolean | undefined;
}

export interface CompareLabels {
  readonly categoryLabels: Readonly<Record<EquipmentCategory, string>>;
  readonly lifecycleLabels: Readonly<Record<CatalogItem["lifecycleStatus"], string>>;
  readonly yes: string;
  readonly no: string;
  readonly none: string;
  readonly undisclosed: string;
  readonly notApplicable: string;
  readonly weight: string;
  readonly price: string;
  readonly brand: string;
  readonly status: string;
  readonly specs: Readonly<Record<string, string>>;
  readonly designs: Readonly<Record<string, string>>;
  readonly backfocusModes: Readonly<Record<string, string>>;
  readonly driveTypes: Readonly<Record<string, string>>;
  readonly cameraTypes: Readonly<Record<string, string>>;
  readonly colorTypes: Readonly<Record<string, string>>;
  readonly accessoryTypes: Readonly<Record<string, string>>;
  readonly filterTypes: Readonly<Record<string, string>>;
}

export function buildCompareLabels(t: SiteTranslator["t"]): CompareLabels {
  return {
    categoryLabels: {
      smart_telescope: t("nav.smartTelescopes"),
      ota: t("nav.telescopes"),
      mount: t("nav.mounts"),
      camera: t("nav.cameras"),
      optical_accessory: t("nav.accessories"),
      filter: t("nav.accessories"),
    },
    lifecycleLabels: {
      active: t("lifecycle.active"),
      discontinued: t("lifecycle.discontinued"),
      bankrupt_legacy: t("lifecycle.bankrupt_legacy"),
      closed_acquired: t("lifecycle.closed_acquired"),
    },
    yes: t("common.yes"),
    no: t("common.no"),
    none: t("common.none"),
    undisclosed: t("missing.undisclosed"),
    notApplicable: t("missing.not_applicable"),
    weight: t("common.weight"),
    price: t("common.price"),
    brand: t("catalog.filterBrand"),
    status: t("catalog.filterLifecycle"),
    specs: {
      aperture: t("spec.aperture"),
      focalLength: t("spec.focalLength"),
      focalRatio: t("spec.focalRatio"),
      sensorName: t("spec.sensorName"),
      sensorSize: t("spec.sensorSize"),
      sensorDiagonal: t("spec.sensorDiagonal"),
      pixelSize: t("spec.pixelSize"),
      resolution: t("spec.resolution"),
      nativeFov: t("spec.nativeFov"),
      mosaicSupport: t("spec.mosaicSupport"),
      maxMosaicFov: t("spec.maxMosaicFov"),
      batteryHours: t("spec.batteryHours"),
      builtInFilters: t("spec.builtInFilters"),
      eqMode: t("spec.eqMode"),
      opticalDesign: t("spec.opticalDesign"),
      imageCircle: t("spec.imageCircle"),
      tubeLength: t("spec.tubeLength"),
      backfocusMode: t("spec.backfocusMode"),
      nativeBackfocus: t("spec.nativeBackfocus"),
      reducedBackfocus: t("spec.reducedBackfocus"),
      rearPort: t("spec.rearPort"),
      frontPort: t("spec.frontPort"),
      focuserSize: t("spec.focuserSize"),
      driveType: t("spec.driveType"),
      headWeight: t("spec.headWeight"),
      ratedPayload: t("spec.ratedPayload"),
      harmonicNoCw: t("spec.harmonicNoCw"),
      harmonicWithCw: t("spec.harmonicWithCw"),
      maxCounterweight: t("spec.maxCounterweight"),
      maxTorque: t("spec.maxTorque"),
      tripodRequired: t("spec.tripodRequired"),
      periodicError: t("spec.periodicError"),
      goto: t("spec.goto"),
      cameraType: t("catalog.filterCameraType"),
      colorType: t("catalog.filterColorType"),
      bitDepth: t("spec.bitDepth"),
      qePeak: t("spec.qePeak"),
      flangeDistance: t("spec.flangeDistance"),
      tiltPlate: t("spec.tiltPlate"),
      flangeWithoutTilt: t("spec.flangeWithoutTilt"),
      accessoryType: t("catalog.filterAccessoryType"),
      magnification: t("spec.magnification"),
      opticalLength: t("spec.opticalLength"),
      filterType: t("catalog.filterFilterType"),
      sizeSpec: t("spec.sizeSpec"),
      thickness: t("spec.thickness"),
      refractiveIndex: t("spec.refractiveIndex"),
    },
    designs: {
      refractor_triplet: t("catalog.design.refractor_triplet"),
      refractor_doublet: t("catalog.design.refractor_doublet"),
      refractor_petzval: t("catalog.design.refractor_petzval"),
      newtonian: t("catalog.design.newtonian"),
      sct: t("catalog.design.sct"),
      edgehd: t("catalog.design.edgehd"),
      rasa: t("catalog.design.rasa"),
      rc: t("catalog.design.rc"),
      mak: t("catalog.design.mak"),
    },
    backfocusModes: {
      none_petzval: t("rig.backfocusMode.none_petzval"),
      strict_fixed: t("rig.backfocusMode.strict_fixed"),
      conditional_reducer: t("rig.backfocusMode.conditional_reducer"),
      sct_native_or_reduced: t("rig.backfocusMode.sct_native_or_reduced"),
    },
    driveTypes: {
      german_worm: t("rig.payloadModeGerman"),
      harmonic: t("rig.payloadModeHarmonic"),
      alt_az: t("rig.payloadModeAltAz"),
    },
    cameraTypes: {
      cooled_cmos: t("catalog.camera.cooled_cmos"),
      uncooled_cmos: t("catalog.camera.uncooled_cmos"),
      guide_cam: t("catalog.camera.uncooled_cmos"),
      dslr: t("catalog.camera.dslr"),
      mirrorless: t("catalog.camera.mirrorless"),
    },
    colorTypes: {
      osc: t("catalog.color.osc"),
      mono: t("catalog.color.mono"),
    },
    accessoryTypes: {
      reducer_flattener: t("catalog.accessory.reducer_flattener"),
      flattener: t("catalog.accessory.reducer_flattener"),
      barlow: t("catalog.accessory.barlow"),
      oag: t("catalog.accessory.oag"),
      filter_wheel: t("catalog.accessory.filter_wheel"),
      filter_drawer: t("catalog.accessory.filter_drawer"),
      spacer: t("catalog.accessory.spacer"),
      adapter: t("catalog.accessory.adapter"),
      t_ring: t("catalog.accessory.adapter"),
      rotator: t("catalog.accessory.rotator"),
      guidescope: t("catalog.accessory.guidescope"),
    },
    filterTypes: {
      broadband: t("catalog.filterType.broadband"),
      lrgb: t("catalog.filterType.broadband"),
      dual_narrowband: t("catalog.filterType.dual_narrowband"),
      narrowband_ha: t("catalog.filterType.narrowband_ha"),
      narrowband_oiii: t("catalog.filterType.narrowband_oiii"),
      narrowband_sii: t("catalog.filterType.narrowband_sii"),
      uv_ir_cut: t("catalog.filterType.uv_ir_cut"),
      light_pollution: t("catalog.filterType.light_pollution"),
    },
  };
}

function makeRow(id: string, label: string, values: readonly string[], isNumeric = false): CompareSpecRow {
  const unique = new Set(values);
  return {
    id,
    label,
    values,
    hasDifference: unique.size > 1,
    isNumeric,
  };
}

function formatPortLabel(portId: string, portMap: ReadonlyMap<string, InterfacePort>): string {
  const port = portMap.get(portId);
  if (!port) {
    return portId;
  }
  return `${port.threadStandard} (${port.gender})`;
}

export function buildCompareSpecRows(input: {
  readonly items: readonly CatalogItem[];
  readonly brandsById: ReadonlyMap<string, Brand>;
  readonly portsById: ReadonlyMap<string, InterfacePort>;
  readonly unitSystem: UnitSystem;
  readonly region: GeoRegion;
  readonly locale: Locale;
  readonly labels: CompareLabels;
}): CompareSpecRow[] {
  const { items, brandsById, portsById, unitSystem, region, locale, labels } = input;
  if (items.length === 0) {
    return [];
  }

  const rows: CompareSpecRow[] = [];

  rows.push(
    makeRow(
      "brand",
      labels.brand,
      items.map((item) => brandsById.get(item.brandId)?.name ?? item.brandId),
    ),
  );

  rows.push(
    makeRow(
      "lifecycle",
      labels.status,
      items.map((item) => labels.lifecycleLabels[item.lifecycleStatus]),
    ),
  );

  rows.push(
    makeRow(
      "price",
      labels.price,
      items.map((item) => {
        if (isLegacyOrClosed(item.lifecycleStatus)) {
          return labels.notApplicable;
        }
        return formatItemReferencePrice(item, region, locale) ?? labels.undisclosed;
      }),
      true,
    ),
  );

  const firstCategory = items[0]?.category;
  const allSameCategory = firstCategory !== undefined && items.every((item) => item.category === firstCategory);

  if (!allSameCategory) {
    rows.push(
      makeRow(
        "weight",
        labels.weight,
        items.map((item) =>
          item.weightKg !== undefined && item.weightKg !== null
            ? formatWeightValue(item.weightKg, unitSystem, 2)
            : labels.undisclosed,
        ),
        true,
      ),
    );
    return rows;
  }

  switch (firstCategory) {
    case "smart_telescope": {
      const smartItems = items as readonly SmartTelescopeItem[];
      rows.push(
        makeRow(
          "aperture",
          labels.specs["aperture"] ?? "Aperture",
          smartItems.map((i) => formatLengthValue(i.specs.apertureMm, unitSystem, 1)),
          true,
        ),
        makeRow(
          "focalLength",
          labels.specs["focalLength"] ?? "Focal Length",
          smartItems.map((i) => formatLengthValue(i.specs.focalLengthMm, unitSystem, 0)),
          true,
        ),
        makeRow(
          "focalRatio",
          labels.specs["focalRatio"] ?? "Focal Ratio",
          smartItems.map((i) => formatFocalRatio(i.specs.focalRatio)),
          true,
        ),
        makeRow(
          "sensorName",
          labels.specs["sensorName"] ?? "Sensor",
          smartItems.map((i) => i.specs.sensorName),
        ),
        makeRow(
          "sensorSize",
          labels.specs["sensorSize"] ?? "Sensor Size",
          smartItems.map((i) => `${roundTo(i.specs.sensorWidthMm, 2)} × ${roundTo(i.specs.sensorHeightMm, 2)} mm`),
          true,
        ),
        makeRow(
          "pixelSize",
          labels.specs["pixelSize"] ?? "Pixel Size",
          smartItems.map((i) => `${roundTo(i.specs.pixelSizeUm, 2)} μm`),
          true,
        ),
        makeRow(
          "resolution",
          labels.specs["resolution"] ?? "Resolution",
          smartItems.map((i) => `${i.specs.resolutionW} × ${i.specs.resolutionH}`),
          true,
        ),
        makeRow(
          "nativeFov",
          labels.specs["nativeFov"] ?? "Native FOV",
          smartItems.map((i) => formatFovDimensions(i.specs.nativeFovWdeg, i.specs.nativeFovHdeg, 2)),
          true,
        ),
        makeRow(
          "mosaicSupport",
          labels.specs["mosaicSupport"] ?? "Mosaic",
          smartItems.map((i) => (i.specs.supportsMosaic ? labels.yes : labels.no)),
        ),
        makeRow(
          "maxMosaicFov",
          labels.specs["maxMosaicFov"] ?? "Max Mosaic FOV",
          smartItems.map((i) =>
            i.specs.supportsMosaic &&
            i.specs.maxMosaicFovWdeg !== undefined &&
            i.specs.maxMosaicFovWdeg !== null &&
            i.specs.maxMosaicFovHdeg !== undefined &&
            i.specs.maxMosaicFovHdeg !== null
              ? formatFovDimensions(i.specs.maxMosaicFovWdeg, i.specs.maxMosaicFovHdeg, 2)
              : labels.notApplicable,
          ),
          true,
        ),
        makeRow(
          "eqMode",
          labels.specs["eqMode"] ?? "EQ Mode",
          smartItems.map((i) => (i.specs.eqModeSupported ? labels.yes : labels.no)),
        ),
        makeRow(
          "batteryHours",
          labels.specs["batteryHours"] ?? "Battery",
          smartItems.map((i) =>
            i.specs.batteryHours !== undefined && i.specs.batteryHours !== null
              ? `${roundTo(i.specs.batteryHours, 1)} h`
              : labels.undisclosed,
          ),
          true,
        ),
        makeRow(
          "builtInFilters",
          labels.specs["builtInFilters"] ?? "Built-in Filters",
          smartItems.map((i) => (i.specs.builtInFilters.length > 0 ? i.specs.builtInFilters.join(", ") : labels.none)),
        ),
        makeRow(
          "weight",
          labels.weight,
          smartItems.map((i) => formatWeightValue(i.specs.totalWeightKg, unitSystem, 2)),
          true,
        ),
      );
      break;
    }

    case "ota": {
      const otas = items as readonly OtaItem[];
      rows.push(
        makeRow(
          "opticalDesign",
          labels.specs["opticalDesign"] ?? "Optical Design",
          otas.map((i) => labels.designs[i.specs.opticalDesign] ?? i.specs.opticalDesign),
        ),
        makeRow(
          "aperture",
          labels.specs["aperture"] ?? "Aperture",
          otas.map((i) => formatLengthValue(i.specs.apertureMm, unitSystem, 1)),
          true,
        ),
        makeRow(
          "focalLength",
          labels.specs["focalLength"] ?? "Focal Length",
          otas.map((i) => formatLengthValue(i.specs.focalLengthMm, unitSystem, 0)),
          true,
        ),
        makeRow(
          "focalRatio",
          labels.specs["focalRatio"] ?? "Focal Ratio",
          otas.map((i) => formatFocalRatio(i.specs.focalRatio)),
          true,
        ),
        makeRow(
          "imageCircle",
          labels.specs["imageCircle"] ?? "Image Circle",
          otas.map((i) => formatMillimetersExact(i.specs.imageCircleMm, 1)),
          true,
        ),
        makeRow(
          "tubeLength",
          labels.specs["tubeLength"] ?? "Tube Length",
          otas.map((i) => formatLengthValue(i.specs.tubeLengthMm, unitSystem, 0)),
          true,
        ),
        makeRow(
          "backfocusMode",
          labels.specs["backfocusMode"] ?? "Backfocus Mode",
          otas.map((i) => labels.backfocusModes[i.specs.backfocusMode] ?? i.specs.backfocusMode),
        ),
        makeRow(
          "nativeBackfocus",
          labels.specs["nativeBackfocus"] ?? "Native Backfocus",
          otas.map((i) =>
            i.specs.nativeBackfocusMm !== undefined && i.specs.nativeBackfocusMm !== null
              ? formatMillimetersExact(i.specs.nativeBackfocusMm, 2)
              : labels.notApplicable,
          ),
          true,
        ),
        makeRow(
          "reducedBackfocus",
          labels.specs["reducedBackfocus"] ?? "Reduced Backfocus",
          otas.map((i) =>
            i.specs.reducedBackfocusMm !== undefined && i.specs.reducedBackfocusMm !== null
              ? formatMillimetersExact(i.specs.reducedBackfocusMm, 2)
              : labels.notApplicable,
          ),
          true,
        ),
        makeRow(
          "rearPort",
          labels.specs["rearPort"] ?? "Rear Port",
          otas.map((i) => formatPortLabel(i.specs.rearPortId, portsById)),
        ),
        makeRow(
          "focuserSize",
          labels.specs["focuserSize"] ?? "Focuser",
          otas.map((i) =>
            i.specs.focuserSizeIn !== undefined && i.specs.focuserSizeIn !== null
              ? `${roundTo(i.specs.focuserSizeIn, 2)}"`
              : labels.undisclosed,
          ),
          true,
        ),
        makeRow(
          "weight",
          labels.weight,
          otas.map((i) =>
            i.weightKg !== undefined && i.weightKg !== null
              ? formatWeightValue(i.weightKg, unitSystem, 2)
              : labels.undisclosed,
          ),
          true,
        ),
      );
      break;
    }

    case "mount": {
      const mounts = items as readonly MountItem[];
      rows.push(
        makeRow(
          "driveType",
          labels.specs["driveType"] ?? "Drive Type",
          mounts.map((i) => labels.driveTypes[i.specs.driveType] ?? i.specs.driveType),
        ),
        makeRow(
          "headWeight",
          labels.specs["headWeight"] ?? "Head Weight",
          mounts.map((i) => formatWeightValue(i.specs.mountHeadWeightKg, unitSystem, 2)),
          true,
        ),
        makeRow(
          "ratedPayload",
          labels.specs["ratedPayload"] ?? "Visual Rated Payload",
          mounts.map((i) =>
            i.specs.ratedPayloadKg !== undefined && i.specs.ratedPayloadKg !== null
              ? formatWeightValue(i.specs.ratedPayloadKg, unitSystem, 1)
              : labels.notApplicable,
          ),
          true,
        ),
        makeRow(
          "harmonicNoCw",
          labels.specs["harmonicNoCw"] ?? "Harmonic (No CW)",
          mounts.map((i) =>
            i.specs.harmonicNoCwKg !== undefined && i.specs.harmonicNoCwKg !== null
              ? formatWeightValue(i.specs.harmonicNoCwKg, unitSystem, 1)
              : labels.notApplicable,
          ),
          true,
        ),
        makeRow(
          "harmonicWithCw",
          labels.specs["harmonicWithCw"] ?? "Harmonic (With CW)",
          mounts.map((i) =>
            i.specs.harmonicWithCwKg !== undefined && i.specs.harmonicWithCwKg !== null
              ? formatWeightValue(i.specs.harmonicWithCwKg, unitSystem, 1)
              : labels.notApplicable,
          ),
          true,
        ),
        makeRow(
          "maxCounterweight",
          labels.specs["maxCounterweight"] ?? "Max Counterweight",
          mounts.map((i) =>
            i.specs.maxCounterweightKg !== undefined && i.specs.maxCounterweightKg !== null
              ? formatWeightValue(i.specs.maxCounterweightKg, unitSystem, 1)
              : labels.notApplicable,
          ),
          true,
        ),
        makeRow(
          "periodicError",
          labels.specs["periodicError"] ?? "Periodic Error",
          mounts.map((i) =>
            i.specs.periodicErrorArcsec !== undefined && i.specs.periodicErrorArcsec !== null
              ? `±${roundTo(i.specs.periodicErrorArcsec, 1)}"`
              : labels.undisclosed,
          ),
          true,
        ),
        makeRow(
          "goto",
          labels.specs["goto"] ?? "GoTo",
          mounts.map((i) => (i.specs.gotoSupported ? labels.yes : labels.no)),
        ),
        makeRow(
          "tripodRequired",
          labels.specs["tripodRequired"] ?? "Tripod Required",
          mounts.map((i) => (i.specs.tripodRequired ? labels.yes : labels.no)),
        ),
      );
      break;
    }

    case "camera": {
      const cameras = items as readonly CameraItem[];
      rows.push(
        makeRow(
          "cameraType",
          labels.specs["cameraType"] ?? "Camera Type",
          cameras.map((i) => labels.cameraTypes[i.specs.cameraType] ?? i.specs.cameraType),
        ),
        makeRow(
          "colorType",
          labels.specs["colorType"] ?? "Color / Mono",
          cameras.map((i) => labels.colorTypes[i.specs.colorType] ?? i.specs.colorType),
        ),
        makeRow(
          "sensorName",
          labels.specs["sensorName"] ?? "Sensor",
          cameras.map((i) => i.specs.sensorName),
        ),
        makeRow(
          "sensorSize",
          labels.specs["sensorSize"] ?? "Sensor Size",
          cameras.map((i) => `${roundTo(i.specs.sensorWidthMm, 2)} × ${roundTo(i.specs.sensorHeightMm, 2)} mm`),
          true,
        ),
        makeRow(
          "sensorDiagonal",
          labels.specs["sensorDiagonal"] ?? "Sensor Diagonal",
          cameras.map((i) => formatMillimetersExact(i.specs.diagonalMm, 2)),
          true,
        ),
        makeRow(
          "pixelSize",
          labels.specs["pixelSize"] ?? "Pixel Size",
          cameras.map((i) => `${roundTo(i.specs.pixelSizeUm, 2)} μm`),
          true,
        ),
        makeRow(
          "resolution",
          labels.specs["resolution"] ?? "Resolution",
          cameras.map((i) => `${i.specs.resolutionW} × ${i.specs.resolutionH}`),
          true,
        ),
        makeRow(
          "bitDepth",
          labels.specs["bitDepth"] ?? "ADC Bit Depth",
          cameras.map((i) => `${i.specs.bitDepth}-bit`),
          true,
        ),
        makeRow(
          "qePeak",
          labels.specs["qePeak"] ?? "Peak QE",
          cameras.map((i) =>
            i.specs.qePeakPct !== undefined && i.specs.qePeakPct !== null
              ? `${roundTo(i.specs.qePeakPct, 0)}%`
              : labels.undisclosed,
          ),
          true,
        ),
        makeRow(
          "flangeDistance",
          labels.specs["flangeDistance"] ?? "Flange Distance",
          cameras.map((i) => formatMillimetersExact(i.specs.flangeDistanceMm, 2)),
          true,
        ),
        makeRow(
          "tiltPlate",
          labels.specs["tiltPlate"] ?? "Removable Tilt Plate",
          cameras.map((i) => (i.specs.hasRemovableTiltPlate ? labels.yes : labels.no)),
        ),
        makeRow(
          "flangeWithoutTilt",
          labels.specs["flangeWithoutTilt"] ?? "Flange (No Tilt Plate)",
          cameras.map((i) =>
            i.specs.hasRemovableTiltPlate &&
            i.specs.flangeWithoutTiltMm !== undefined &&
            i.specs.flangeWithoutTiltMm !== null
              ? formatMillimetersExact(i.specs.flangeWithoutTiltMm, 2)
              : labels.notApplicable,
          ),
          true,
        ),
        makeRow(
          "frontPort",
          labels.specs["frontPort"] ?? "Front Interface",
          cameras.map((i) => formatPortLabel(i.specs.frontPortId, portsById)),
        ),
        makeRow(
          "weight",
          labels.weight,
          cameras.map((i) =>
            i.weightKg !== undefined && i.weightKg !== null
              ? formatWeightValue(i.weightKg, unitSystem, 2)
              : labels.undisclosed,
          ),
          true,
        ),
      );
      break;
    }

    case "optical_accessory": {
      const accessories = items as readonly OpticalAccessoryItem[];
      rows.push(
        makeRow(
          "accessoryType",
          labels.specs["accessoryType"] ?? "Accessory Type",
          accessories.map((i) => labels.accessoryTypes[i.specs.accessoryType] ?? i.specs.accessoryType),
        ),
        makeRow(
          "opticalLength",
          labels.specs["opticalLength"] ?? "Optical Length",
          accessories.map((i) => formatMillimetersExact(i.specs.opticalLengthMm, 2)),
          true,
        ),
        makeRow(
          "magnification",
          labels.specs["magnification"] ?? "Optical Factor",
          accessories.map((i) =>
            i.specs.magnificationFactor !== undefined && i.specs.magnificationFactor !== null
              ? `${roundTo(i.specs.magnificationFactor, 2)}×`
              : labels.notApplicable,
          ),
          true,
        ),
        makeRow(
          "frontPort",
          labels.specs["frontPort"] ?? "Front Port",
          accessories.map((i) => formatPortLabel(i.specs.frontPortId, portsById)),
        ),
        makeRow(
          "rearPort",
          labels.specs["rearPort"] ?? "Rear Port",
          accessories.map((i) => formatPortLabel(i.specs.rearPortId, portsById)),
        ),
        makeRow(
          "weight",
          labels.weight,
          accessories.map((i) =>
            i.weightKg !== undefined && i.weightKg !== null
              ? formatWeightValue(i.weightKg, unitSystem, 2)
              : labels.undisclosed,
          ),
          true,
        ),
      );
      break;
    }

    case "filter": {
      const filters = items as readonly FilterItem[];
      rows.push(
        makeRow(
          "filterType",
          labels.specs["filterType"] ?? "Filter Type",
          filters.map((i) => labels.filterTypes[i.specs.filterType] ?? i.specs.filterType),
        ),
        makeRow(
          "sizeSpec",
          labels.specs["sizeSpec"] ?? "Filter Size",
          filters.map((i) => i.specs.sizeSpec),
        ),
        makeRow(
          "thickness",
          labels.specs["thickness"] ?? "Glass Thickness",
          filters.map((i) => formatMillimetersExact(i.specs.thicknessMm, 2)),
          true,
        ),
        makeRow(
          "refractiveIndex",
          labels.specs["refractiveIndex"] ?? "Refractive Index",
          filters.map((i) => roundTo(i.specs.refractiveIndex, 2).toFixed(2)),
          true,
        ),
      );
      break;
    }
  }

  return rows;
}

export function buildFovLinkForItems(items: readonly CatalogItem[], locale: Locale): string | null {
  if (items.length === 0) {
    return null;
  }
  const base = localizePath(locale, "/fov-simulator");
  const smarts = items.filter((item): item is SmartTelescopeItem => item.category === "smart_telescope");
  if (smarts.length > 0) {
    const query = encodeFovShareParams({
      mode: "smart",
      smartSlugs: smarts.slice(0, 4).map((s) => s.slug),
      targetId: "m31",
      mosaic: "native",
      rotationDeg: 0,
    });
    return `${base}?${query}`;
  }

  const firstOta = items.find((item): item is OtaItem => item.category === "ota");
  const firstCam = items.find((item): item is CameraItem => item.category === "camera");
  if (firstOta || firstCam) {
    const query = encodeFovShareParams({
      ...DEFAULT_FOV_CUSTOM_STATE,
      ...(firstOta ? { otaSlug: firstOta.slug } : {}),
      ...(firstCam ? { cameraSlug: firstCam.slug } : {}),
    });
    return `${base}?${query}`;
  }
  return null;
}

export function buildRigLinkForItems(items: readonly CatalogItem[], locale: Locale): string | null {
  if (items.length === 0) {
    return null;
  }
  const firstOta = items.find((item): item is OtaItem => item.category === "ota");
  const firstMount = items.find((item): item is MountItem => item.category === "mount");
  const firstCam = items.find((item): item is CameraItem => item.category === "camera");
  if (!firstOta && !firstMount && !firstCam) {
    return null;
  }
  const base = localizePath(locale, "/rig-builder");
  const query = encodeRigShareParams({
    ...DEFAULT_RIG_BUILDER_STATE,
    ...(firstOta ? { otaSlug: firstOta.slug } : {}),
    ...(firstMount ? { mountSlug: firstMount.slug } : {}),
    ...(firstCam ? { cameraSlug: firstCam.slug } : {}),
  });
  return `${base}?${query}`;
}
