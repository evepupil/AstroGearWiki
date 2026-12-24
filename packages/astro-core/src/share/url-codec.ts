import { DEFAULT_TARGET_ID, getDeepSkyTargetById } from "../fov/targets";
import type { BinningFactor } from "../fov/optical-math";

export interface FovSmartShareState {
  readonly mode: "smart";
  readonly smartSlugs: readonly string[];
  readonly targetId: string;
  readonly mosaic: "native" | "2x2";
  readonly rotationDeg: number;
}

export interface FovCustomShareState {
  readonly mode: "custom";
  readonly otaSlug?: string;
  readonly reducerSlug?: string;
  readonly cameraSlug?: string;
  readonly customApertureMm?: number;
  readonly customFocalLengthMm?: number;
  readonly customImageCircleMm?: number;
  readonly customMagnificationFactor?: number;
  readonly customSensorWidthMm?: number;
  readonly customSensorHeightMm?: number;
  readonly customPixelSizeUm?: number;
  readonly binning: BinningFactor;
  readonly seeingArcsec: number;
  readonly targetId: string;
  readonly rotationDeg: number;
}

export type FovSimulatorShareState = FovSmartShareState | FovCustomShareState;

export interface RigBuilderShareState {
  readonly otaSlug: string;
  readonly mountSlug: string;
  readonly cameraSlug: string;
  readonly reducerSlug?: string;
  readonly accessorySlugs: readonly string[];
  readonly filterSlugs: readonly string[];
  readonly removeTiltPlate: boolean;
  readonly useCounterweight: boolean;
  readonly counterweightKg: number;
  readonly extraPayloadKg: number;
}

export interface DecodedShareState<T> {
  readonly state: T;
  readonly recoveredFromInvalidInput: boolean;
  readonly issues: readonly string[];
}

export interface SlugAllowlist {
  readonly smartTelescopes?: ReadonlySet<string> | undefined;
  readonly otas?: ReadonlySet<string> | undefined;
  readonly mounts?: ReadonlySet<string> | undefined;
  readonly cameras?: ReadonlySet<string> | undefined;
  readonly accessories?: ReadonlySet<string> | undefined;
  readonly filters?: ReadonlySet<string> | undefined;
}

export const DEFAULT_FOV_SMART_STATE: FovSmartShareState = {
  mode: "smart",
  smartSlugs: ["zwo-seestar-s50", "dwarflab-dwarf-3"],
  targetId: DEFAULT_TARGET_ID,
  mosaic: "native",
  rotationDeg: 0,
};

export const DEFAULT_FOV_CUSTOM_STATE: FovCustomShareState = {
  mode: "custom",
  otaSlug: "william-optics-redcat-51-wifd",
  cameraSlug: "zwo-asi2600mc-pro",
  binning: 1,
  seeingArcsec: 2.5,
  targetId: DEFAULT_TARGET_ID,
  rotationDeg: 0,
};

export const DEFAULT_RIG_BUILDER_STATE: RigBuilderShareState = {
  otaSlug: "william-optics-redcat-51-wifd",
  mountSlug: "zwo-am5n",
  cameraSlug: "zwo-asi2600mc-pro",
  accessorySlugs: [],
  filterSlugs: [],
  removeTiltPlate: false,
  useCounterweight: false,
  counterweightKg: 0,
  extraPayloadKg: 0,
};

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function isValidSlug(value: string, allowlist?: ReadonlySet<string>): boolean {
  if (value.length === 0 || value.length > 120 || !SLUG_REGEX.test(value)) {
    return false;
  }
  if (allowlist !== undefined && !allowlist.has(value)) {
    return false;
  }
  return true;
}

function parseQueryString(rawQuery: string): { readonly params: URLSearchParams; readonly malformed: boolean } {
  const trimmed = rawQuery.trim();
  const stripped = trimmed.startsWith("?") ? trimmed.slice(1) : trimmed;
  if (stripped === "") {
    return { params: new URLSearchParams(), malformed: false };
  }

  let malformed = false;
  if (/%(?![0-9A-Fa-f]{2})/.test(stripped)) {
    malformed = true;
  }
  return { params: new URLSearchParams(stripped), malformed };
}

function parseBoundedNumber(
  raw: string | null,
  min: number,
  max: number,
): { readonly value: number | undefined; readonly invalid: boolean } {
  if (raw === null || raw === "") {
    return { value: undefined, invalid: false };
  }
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
    return { value: undefined, invalid: true };
  }
  return { value: parsed, invalid: false };
}

function parseBooleanFlag(
  raw: string | null,
  fallback: boolean,
): { readonly value: boolean; readonly invalid: boolean } {
  if (raw === null || raw === "") {
    return { value: fallback, invalid: false };
  }
  if (raw === "1" || raw === "true") {
    return { value: true, invalid: false };
  }
  if (raw === "0" || raw === "false") {
    return { value: false, invalid: false };
  }
  return { value: fallback, invalid: true };
}

function parseSlugList(
  raw: string | null,
  maxItems: number,
  allowlist?: ReadonlySet<string>,
): { readonly slugs: string[]; readonly invalid: boolean } {
  if (raw === null || raw === "") {
    return { slugs: [], invalid: false };
  }
  const parts = raw.split(",");
  const slugs: string[] = [];
  let invalid = false;

  for (const part of parts) {
    const cleaned = part.trim().toLowerCase();
    if (!isValidSlug(cleaned, allowlist)) {
      invalid = true;
      continue;
    }
    if (slugs.includes(cleaned)) {
      continue;
    }
    if (slugs.length >= maxItems) {
      invalid = true;
      break;
    }
    slugs.push(cleaned);
  }
  return { slugs, invalid };
}

export function encodeFovShareParams(state: FovSimulatorShareState): string {
  const params = new URLSearchParams();

  if (state.mode === "smart") {
    params.set("m", "s");
    params.set("s", state.smartSlugs.slice(0, 4).join(","));
    params.set("t", state.targetId);
    if (state.mosaic !== "native") {
      params.set("ms", state.mosaic);
    }
    if (state.rotationDeg !== 0) {
      params.set("r", String(Math.round(state.rotationDeg)));
    }
    return params.toString();
  }

  params.set("m", "c");
  if (state.otaSlug !== undefined) params.set("o", state.otaSlug);
  if (state.reducerSlug !== undefined) params.set("rd", state.reducerSlug);
  if (state.cameraSlug !== undefined) params.set("c", state.cameraSlug);
  if (state.customApertureMm !== undefined) params.set("ap", String(state.customApertureMm));
  if (state.customFocalLengthMm !== undefined) params.set("flm", String(state.customFocalLengthMm));
  if (state.customImageCircleMm !== undefined) params.set("ic", String(state.customImageCircleMm));
  if (state.customMagnificationFactor !== undefined) params.set("mf", String(state.customMagnificationFactor));
  if (state.customSensorWidthMm !== undefined) params.set("sw", String(state.customSensorWidthMm));
  if (state.customSensorHeightMm !== undefined) params.set("sh", String(state.customSensorHeightMm));
  if (state.customPixelSizeUm !== undefined) params.set("px", String(state.customPixelSizeUm));
  if (state.binning !== 1) params.set("b", String(state.binning));
  if (state.seeingArcsec !== 2.5) params.set("se", String(state.seeingArcsec));
  params.set("t", state.targetId);
  if (state.rotationDeg !== 0) params.set("r", String(Math.round(state.rotationDeg)));

  return params.toString();
}

export function decodeFovShareParams(
  queryString: string,
  allowlist?: SlugAllowlist,
): DecodedShareState<FovSimulatorShareState> {
  const { params, malformed } = parseQueryString(queryString);
  const issues: string[] = [];

  if (malformed) {
    issues.push("Malformed percent-encoding in query string");
  }

  if (Array.from(params.keys()).length === 0) {
    return {
      state: DEFAULT_FOV_SMART_STATE,
      recoveredFromInvalidInput: malformed,
      issues,
    };
  }

  const rawMode = params.get("m") ?? params.get("mode");
  let mode: "smart" | "custom";
  if (rawMode === null || rawMode === "s" || rawMode === "smart") {
    mode = "smart";
  } else if (rawMode === "c" || rawMode === "custom") {
    mode = "custom";
  } else {
    issues.push(`Unsupported FOV mode "${rawMode}"`);
    return {
      state: DEFAULT_FOV_SMART_STATE,
      recoveredFromInvalidInput: true,
      issues,
    };
  }

  const rawTarget = params.get("t") ?? params.get("target");
  let targetId = DEFAULT_TARGET_ID;
  if (rawTarget !== null && rawTarget !== "") {
    if (getDeepSkyTargetById(rawTarget) !== undefined) {
      targetId = rawTarget.trim().toLowerCase();
    } else {
      issues.push(`Unknown target "${rawTarget}"`);
    }
  }

  const rawRotation = params.get("r") ?? params.get("rotation");
  const rotCheck = parseBoundedNumber(rawRotation, 0, 359);
  if (rotCheck.invalid) {
    issues.push(`Invalid rotation angle "${rawRotation ?? ""}"`);
  }
  const rotationDeg = rotCheck.value !== undefined ? Math.round(rotCheck.value) : 0;

  if (mode === "smart") {
    const rawScopes = params.get("s") ?? params.get("scopes");
    const smartList = parseSlugList(rawScopes, 4, allowlist?.smartTelescopes);
    if (smartList.invalid) {
      issues.push("One or more smart telescope slugs were invalid or exceeded limit");
    }
    let smartSlugs: readonly string[] = smartList.slugs;
    if (smartSlugs.length === 0) {
      if (params.has("s") || params.has("scopes")) {
        issues.push("No valid smart telescope slugs found; fell back to default preset");
      }
      smartSlugs = DEFAULT_FOV_SMART_STATE.smartSlugs;
    }

    const rawMosaic = params.get("ms") ?? params.get("mosaic");
    let mosaic: "native" | "2x2" = "native";
    if (rawMosaic === null || rawMosaic === "" || rawMosaic === "native") {
      mosaic = "native";
    } else if (rawMosaic === "2x2" || rawMosaic === "mosaic_2x2") {
      mosaic = "2x2";
    } else {
      issues.push(`Invalid mosaic setting "${rawMosaic}"`);
    }

    return {
      state: {
        mode: "smart",
        smartSlugs,
        targetId,
        mosaic,
        rotationDeg,
      },
      recoveredFromInvalidInput: issues.length > 0,
      issues,
    };
  }

  // Track B: custom optical chain
  const rawOta = params.get("o") ?? params.get("ota");
  let otaSlug: string | undefined;
  if (rawOta !== null && rawOta !== "") {
    if (isValidSlug(rawOta, allowlist?.otas)) {
      otaSlug = rawOta;
    } else {
      issues.push(`Invalid OTA slug "${rawOta}"`);
    }
  }

  const rawReducer = params.get("rd") ?? params.get("reducer");
  let reducerSlug: string | undefined;
  if (rawReducer !== null && rawReducer !== "") {
    if (isValidSlug(rawReducer, allowlist?.accessories)) {
      reducerSlug = rawReducer;
    } else {
      issues.push(`Invalid reducer slug "${rawReducer}"`);
    }
  }

  const rawCamera = params.get("c") ?? params.get("cam") ?? params.get("camera");
  let cameraSlug: string | undefined;
  if (rawCamera !== null && rawCamera !== "") {
    if (isValidSlug(rawCamera, allowlist?.cameras)) {
      cameraSlug = rawCamera;
    } else {
      issues.push(`Invalid camera slug "${rawCamera}"`);
    }
  }

  const apCheck = parseBoundedNumber(params.get("ap"), 10, 1500);
  const flmCheck = parseBoundedNumber(params.get("flm"), 10, 15000);
  const icCheck = parseBoundedNumber(params.get("ic"), 5, 150);
  const mfCheck = parseBoundedNumber(params.get("mf"), 0.2, 10);
  const swCheck = parseBoundedNumber(params.get("sw"), 1, 100);
  const shCheck = parseBoundedNumber(params.get("sh"), 1, 100);
  const pxCheck = parseBoundedNumber(params.get("px"), 0.5, 30);

  if (apCheck.invalid) issues.push("Invalid custom aperture");
  if (flmCheck.invalid) issues.push("Invalid custom focal length");
  if (icCheck.invalid) issues.push("Invalid custom image circle");
  if (mfCheck.invalid) issues.push("Invalid custom magnification factor");
  if (swCheck.invalid) issues.push("Invalid custom sensor width");
  if (shCheck.invalid) issues.push("Invalid custom sensor height");
  if (pxCheck.invalid) issues.push("Invalid custom pixel size");

  const binCheck = parseBoundedNumber(params.get("b"), 1, 4);
  let binning: BinningFactor = 1;
  if (binCheck.invalid) {
    issues.push("Invalid binning factor");
  } else if (binCheck.value !== undefined) {
    const rounded = Math.round(binCheck.value);
    if (rounded === 1 || rounded === 2 || rounded === 3 || rounded === 4) {
      binning = rounded;
    } else {
      issues.push("Binning must be 1, 2, 3, or 4");
    }
  }

  const seeingCheck = parseBoundedNumber(params.get("se"), 0.5, 10);
  if (seeingCheck.invalid) {
    issues.push("Invalid seeing arcsec value");
  }
  const seeingArcsec = seeingCheck.value ?? 2.5;

  const hasOta = otaSlug !== undefined || (apCheck.value !== undefined && flmCheck.value !== undefined);
  const hasCamera =
    cameraSlug !== undefined ||
    (swCheck.value !== undefined && shCheck.value !== undefined && pxCheck.value !== undefined);

  if (!hasOta) {
    otaSlug = DEFAULT_FOV_CUSTOM_STATE.otaSlug;
    if (params.has("o") || params.has("ota") || params.has("ap") || params.has("flm")) {
      issues.push("Fell back to default OTA");
    }
  }
  if (!hasCamera) {
    cameraSlug = DEFAULT_FOV_CUSTOM_STATE.cameraSlug;
    if (
      params.has("c") ||
      params.has("cam") ||
      params.has("camera") ||
      params.has("sw") ||
      params.has("sh") ||
      params.has("px")
    ) {
      issues.push("Fell back to default camera");
    }
  }

  const state: FovCustomShareState = {
    mode: "custom",
    ...(otaSlug !== undefined ? { otaSlug } : {}),
    ...(reducerSlug !== undefined ? { reducerSlug } : {}),
    ...(cameraSlug !== undefined ? { cameraSlug } : {}),
    ...(apCheck.value !== undefined ? { customApertureMm: apCheck.value } : {}),
    ...(flmCheck.value !== undefined ? { customFocalLengthMm: flmCheck.value } : {}),
    ...(icCheck.value !== undefined ? { customImageCircleMm: icCheck.value } : {}),
    ...(mfCheck.value !== undefined ? { customMagnificationFactor: mfCheck.value } : {}),
    ...(swCheck.value !== undefined ? { customSensorWidthMm: swCheck.value } : {}),
    ...(shCheck.value !== undefined ? { customSensorHeightMm: shCheck.value } : {}),
    ...(pxCheck.value !== undefined ? { customPixelSizeUm: pxCheck.value } : {}),
    binning,
    seeingArcsec,
    targetId,
    rotationDeg,
  };

  return {
    state,
    recoveredFromInvalidInput: issues.length > 0,
    issues,
  };
}

export function encodeRigShareParams(state: RigBuilderShareState): string {
  const params = new URLSearchParams();
  params.set("o", state.otaSlug);
  params.set("mt", state.mountSlug);
  params.set("c", state.cameraSlug);
  if (state.reducerSlug !== undefined && state.reducerSlug !== "") {
    params.set("rd", state.reducerSlug);
  }
  if (state.accessorySlugs.length > 0) {
    params.set("ax", state.accessorySlugs.join(","));
  }
  if (state.filterSlugs.length > 0) {
    params.set("fl", state.filterSlugs.join(","));
  }
  if (state.removeTiltPlate) {
    params.set("tp", "1");
  }
  if (state.useCounterweight) {
    params.set("cw", "1");
  }
  if (state.counterweightKg > 0) {
    params.set("cwk", String(state.counterweightKg));
  }
  if (state.extraPayloadKg > 0) {
    params.set("ep", String(state.extraPayloadKg));
  }
  return params.toString();
}

export function decodeRigShareParams(
  queryString: string,
  allowlist?: SlugAllowlist,
): DecodedShareState<RigBuilderShareState> {
  const { params, malformed } = parseQueryString(queryString);
  const issues: string[] = [];

  if (malformed) {
    issues.push("Malformed percent-encoding in query string");
  }

  if (Array.from(params.keys()).length === 0) {
    return {
      state: DEFAULT_RIG_BUILDER_STATE,
      recoveredFromInvalidInput: malformed,
      issues,
    };
  }

  let otaSlug = DEFAULT_RIG_BUILDER_STATE.otaSlug;
  const rawOta = params.get("o") ?? params.get("ota");
  if (rawOta !== null && rawOta !== "") {
    if (isValidSlug(rawOta, allowlist?.otas)) {
      otaSlug = rawOta;
    } else {
      issues.push(`Invalid OTA slug "${rawOta}"`);
    }
  }

  let mountSlug = DEFAULT_RIG_BUILDER_STATE.mountSlug;
  const rawMount = params.get("mt") ?? params.get("mount");
  if (rawMount !== null && rawMount !== "") {
    if (isValidSlug(rawMount, allowlist?.mounts)) {
      mountSlug = rawMount;
    } else {
      issues.push(`Invalid mount slug "${rawMount}"`);
    }
  }

  let cameraSlug = DEFAULT_RIG_BUILDER_STATE.cameraSlug;
  const rawCamera = params.get("c") ?? params.get("cam") ?? params.get("camera");
  if (rawCamera !== null && rawCamera !== "") {
    if (isValidSlug(rawCamera, allowlist?.cameras)) {
      cameraSlug = rawCamera;
    } else {
      issues.push(`Invalid camera slug "${rawCamera}"`);
    }
  }

  let reducerSlug: string | undefined;
  const rawReducer = params.get("rd") ?? params.get("reducer");
  if (rawReducer !== null && rawReducer !== "") {
    if (isValidSlug(rawReducer, allowlist?.accessories)) {
      reducerSlug = rawReducer;
    } else {
      issues.push(`Invalid reducer slug "${rawReducer}"`);
    }
  }

  const accList = parseSlugList(params.get("ax") ?? params.get("accessories"), 8, allowlist?.accessories);
  if (accList.invalid) {
    issues.push("One or more accessory slugs were invalid");
  }

  const filterList = parseSlugList(params.get("fl") ?? params.get("filters"), 4, allowlist?.filters);
  if (filterList.invalid) {
    issues.push("One or more filter slugs were invalid");
  }

  const tpCheck = parseBooleanFlag(params.get("tp") ?? params.get("tilt"), false);
  if (tpCheck.invalid) issues.push("Invalid removeTiltPlate flag");

  const cwCheck = parseBooleanFlag(params.get("cw") ?? params.get("counterweight"), false);
  if (cwCheck.invalid) issues.push("Invalid useCounterweight flag");

  const cwkCheck = parseBoundedNumber(params.get("cwk"), 0, 100);
  if (cwkCheck.invalid) issues.push("Invalid counterweight mass");

  const epCheck = parseBoundedNumber(params.get("ep"), 0, 100);
  if (epCheck.invalid) issues.push("Invalid extra payload mass");

  const state: RigBuilderShareState = {
    otaSlug,
    mountSlug,
    cameraSlug,
    ...(reducerSlug !== undefined ? { reducerSlug } : {}),
    accessorySlugs: accList.slugs,
    filterSlugs: filterList.slugs,
    removeTiltPlate: tpCheck.value,
    useCounterweight: cwCheck.value,
    counterweightKg: cwkCheck.value ?? 0,
    extraPayloadKg: epCheck.value ?? 0,
  };

  return {
    state,
    recoveredFromInvalidInput: issues.length > 0,
    issues,
  };
}
