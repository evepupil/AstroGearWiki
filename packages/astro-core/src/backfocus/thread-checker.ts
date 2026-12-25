import {
  isMetricThreadStandard,
  METRIC_THREAD_SPECS,
  type InterfacePort,
  type PortGender,
  type ThreadStandard,
} from "@astrogear/catalog/runtime";

export type PortConnectionCode =
  | "COMPATIBLE"
  | "GENDER_CONFLICT"
  | "THREAD_PITCH_MISMATCH"
  | "DIAMETER_MISMATCH_NEEDS_ADAPTER"
  | "NO_THREAD_INTERFACE";

export type RequiredAdapterKind = "gender_changer" | "pitch_adapter" | "step_ring" | "t_ring" | "sct_adapter";

export interface RequiredAdapterSpec {
  readonly adapterKind: RequiredAdapterKind;
  readonly frontThreadStandard: ThreadStandard;
  readonly frontGender: PortGender;
  readonly rearThreadStandard: ThreadStandard;
  readonly rearGender: PortGender;
  readonly hasPitchDifference: boolean;
  readonly description: string;
}

export interface PortConnectionCheckResult {
  readonly compatible: boolean;
  readonly blocking: boolean;
  readonly code: PortConnectionCode;
  readonly upstreamPort: InterfacePort;
  readonly downstreamPort: InterfacePort;
  readonly requiredAdapter: RequiredAdapterSpec | null;
  readonly message: string;
}

export interface OpticalTrainPortSegment {
  readonly label: string;
  readonly upstreamPortId: string;
  readonly downstreamPortId: string;
}

export interface OpticalTrainSegmentCheckResult {
  readonly segmentIndex: number;
  readonly label: string;
  readonly result: PortConnectionCheckResult;
}

export interface OpticalTrainThreadReport {
  readonly isValid: boolean;
  readonly segments: readonly OpticalTrainSegmentCheckResult[];
  readonly blockingIssues: readonly OpticalTrainSegmentCheckResult[];
}

const BAYONET_STANDARDS = new Set<ThreadStandard>(["Canon_EF", "Canon_RF", "Nikon_F", "Nikon_Z", "Sony_E", "Fuji_X"]);

const SCT_STANDARDS = new Set<ThreadStandard>(["SCT_2in", "SCT_3.29in"]);

export function getMatingGender(gender: PortGender): PortGender {
  switch (gender) {
    case "male":
      return "female";
    case "female":
      return "male";
    case "bayonet_body":
      return "bayonet_lens";
    case "bayonet_lens":
      return "bayonet_body";
    case "clamp":
      return "male";
    case "none":
      return "none";
  }
}

export function areGendersCompatible(a: PortGender, b: PortGender): boolean {
  if ((a === "male" && b === "female") || (a === "female" && b === "male")) {
    return true;
  }
  if ((a === "bayonet_lens" && b === "bayonet_body") || (a === "bayonet_body" && b === "bayonet_lens")) {
    return true;
  }
  if ((a === "male" && b === "clamp") || (a === "clamp" && b === "male")) {
    return true;
  }
  return false;
}

function resolvePortGeometry(port: InterfacePort): {
  readonly diameterMm: number | null;
  readonly pitchMm: number | null;
} {
  const metricSpec = isMetricThreadStandard(port.threadStandard) ? METRIC_THREAD_SPECS[port.threadStandard] : null;
  return {
    diameterMm: port.diameterMm ?? metricSpec?.diameterMm ?? null,
    pitchMm: port.pitchMm ?? metricSpec?.pitchMm ?? null,
  };
}

function classifyAdapterKind(upstream: ThreadStandard, downstream: ThreadStandard): RequiredAdapterKind {
  if (BAYONET_STANDARDS.has(upstream) || BAYONET_STANDARDS.has(downstream)) {
    return "t_ring";
  }
  if (SCT_STANDARDS.has(upstream) || SCT_STANDARDS.has(downstream)) {
    return "sct_adapter";
  }
  return "step_ring";
}

function formatGenderLabel(gender: PortGender): string {
  switch (gender) {
    case "male":
      return "Male";
    case "female":
      return "Female";
    case "bayonet_body":
      return "Body Bayonet";
    case "bayonet_lens":
      return "Lens Bayonet";
    case "clamp":
      return "Clamp";
    case "none":
      return "None";
  }
}

export function checkPortConnection(upstream: InterfacePort, downstream: InterfacePort): PortConnectionCheckResult {
  if (
    upstream.threadStandard === "none" ||
    downstream.threadStandard === "none" ||
    upstream.gender === "none" ||
    downstream.gender === "none"
  ) {
    return {
      compatible: false,
      blocking: true,
      code: "NO_THREAD_INTERFACE",
      upstreamPort: upstream,
      downstreamPort: downstream,
      requiredAdapter: null,
      message: `Port "${upstream.label}" and "${downstream.label}" cannot thread together because one port has no mechanical interface.`,
    };
  }

  const upGeom = resolvePortGeometry(upstream);
  const downGeom = resolvePortGeometry(downstream);

  const hasSameDiameter =
    upGeom.diameterMm !== null &&
    downGeom.diameterMm !== null &&
    Math.abs(upGeom.diameterMm - downGeom.diameterMm) <= 0.2;

  const hasDifferentPitch =
    upGeom.pitchMm !== null && downGeom.pitchMm !== null && Math.abs(upGeom.pitchMm - downGeom.pitchMm) > 0.01;

  // Hard block: identical nominal diameter with mismatched thread pitch (e.g. M42x0.75 vs M42x1.0, or M68x1.0 vs 0.75).
  if (hasSameDiameter && hasDifferentPitch) {
    const frontGender = getMatingGender(upstream.gender);
    const rearGender = getMatingGender(downstream.gender);
    const upPitchStr = `${String(upGeom.pitchMm)}mm`;
    const downPitchStr = `${String(downGeom.pitchMm)}mm`;
    return {
      compatible: false,
      blocking: true,
      code: "THREAD_PITCH_MISMATCH",
      upstreamPort: upstream,
      downstreamPort: downstream,
      requiredAdapter: {
        adapterKind: "pitch_adapter",
        frontThreadStandard: upstream.threadStandard,
        frontGender,
        rearThreadStandard: downstream.threadStandard,
        rearGender,
        hasPitchDifference: true,
        description: `${upstream.threadStandard} ${formatGenderLabel(frontGender)} to ${downstream.threadStandard} ${formatGenderLabel(rearGender)} pitch conversion adapter`,
      },
      message: `Thread pitch conflict: ${upstream.threadStandard} (${upPitchStr} pitch) cannot mate with ${downstream.threadStandard} (${downPitchStr} pitch). Forcing these threads will strip them.`,
    };
  }

  // Different thread/bayonet standards require a step ring, SCT adapter, or T-ring.
  if (upstream.threadStandard !== downstream.threadStandard) {
    const frontGender = getMatingGender(upstream.gender);
    const rearGender = getMatingGender(downstream.gender);
    const adapterKind = classifyAdapterKind(upstream.threadStandard, downstream.threadStandard);
    return {
      compatible: false,
      blocking: true,
      code: "DIAMETER_MISMATCH_NEEDS_ADAPTER",
      upstreamPort: upstream,
      downstreamPort: downstream,
      requiredAdapter: {
        adapterKind,
        frontThreadStandard: upstream.threadStandard,
        frontGender,
        rearThreadStandard: downstream.threadStandard,
        rearGender,
        hasPitchDifference: hasDifferentPitch,
        description: `${upstream.threadStandard} ${formatGenderLabel(frontGender)} to ${downstream.threadStandard} ${formatGenderLabel(rearGender)} ${adapterKind === "t_ring" ? "T-ring" : "adapter"}`,
      },
      message: `Interface mismatch: ${upstream.threadStandard} (${formatGenderLabel(upstream.gender)}) requires an adapter to connect to ${downstream.threadStandard} (${formatGenderLabel(downstream.gender)}).`,
    };
  }

  // Same thread standard & pitch: enforce mating gender pairs.
  if (!areGendersCompatible(upstream.gender, downstream.gender)) {
    const frontGender = getMatingGender(upstream.gender);
    const rearGender = getMatingGender(downstream.gender);
    return {
      compatible: false,
      blocking: true,
      code: "GENDER_CONFLICT",
      upstreamPort: upstream,
      downstreamPort: downstream,
      requiredAdapter: {
        adapterKind: "gender_changer",
        frontThreadStandard: upstream.threadStandard,
        frontGender,
        rearThreadStandard: downstream.threadStandard,
        rearGender,
        hasPitchDifference: false,
        description: `${upstream.threadStandard} ${formatGenderLabel(frontGender)}-to-${formatGenderLabel(rearGender)} gender changer`,
      },
      message: `Gender conflict on ${upstream.threadStandard}: ${formatGenderLabel(upstream.gender)} cannot mate directly with ${formatGenderLabel(downstream.gender)}.`,
    };
  }

  return {
    compatible: true,
    blocking: false,
    code: "COMPATIBLE",
    upstreamPort: upstream,
    downstreamPort: downstream,
    requiredAdapter: null,
    message: `Compatible connection: ${upstream.label} mates with ${downstream.label}.`,
  };
}

function isPortMap(
  ports: readonly InterfacePort[] | ReadonlyMap<string, InterfacePort>,
): ports is ReadonlyMap<string, InterfacePort> {
  return "get" in ports && typeof ports.get === "function";
}

export function buildPortLookup(
  ports: readonly InterfacePort[] | ReadonlyMap<string, InterfacePort>,
): ReadonlyMap<string, InterfacePort> {
  if (isPortMap(ports)) {
    return ports;
  }
  const map = new Map<string, InterfacePort>();
  for (const port of ports) {
    map.set(port.id, port);
  }
  return map;
}

export function checkOpticalTrainThreads(
  segments: readonly OpticalTrainPortSegment[],
  ports: readonly InterfacePort[] | ReadonlyMap<string, InterfacePort>,
): OpticalTrainThreadReport {
  const portMap = buildPortLookup(ports);
  const checkedSegments: OpticalTrainSegmentCheckResult[] = [];
  const blockingIssues: OpticalTrainSegmentCheckResult[] = [];

  for (let index = 0; index < segments.length; index += 1) {
    const segment = segments[index];
    if (segment === undefined) {
      continue;
    }
    const upstream = portMap.get(segment.upstreamPortId);
    const downstream = portMap.get(segment.downstreamPortId);
    if (upstream === undefined) {
      throw new Error(`Unknown upstream interface port id "${segment.upstreamPortId}" at segment "${segment.label}"`);
    }
    if (downstream === undefined) {
      throw new Error(
        `Unknown downstream interface port id "${segment.downstreamPortId}" at segment "${segment.label}"`,
      );
    }

    const result = checkPortConnection(upstream, downstream);
    const entry: OpticalTrainSegmentCheckResult = {
      segmentIndex: index,
      label: segment.label,
      result,
    };
    checkedSegments.push(entry);
    if (result.blocking) {
      blockingIssues.push(entry);
    }
  }

  return {
    isValid: blockingIssues.length === 0,
    segments: checkedSegments,
    blockingIssues,
  };
}
