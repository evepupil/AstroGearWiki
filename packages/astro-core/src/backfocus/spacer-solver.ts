import {
  roundTo,
  type CameraItem,
  type FilterItem,
  type InterfacePort,
  type MountItem,
  type OpticalAccessoryItem,
  type OpticalRuleOverride,
  type OtaItem,
} from "@astrogear/catalog";
import { resolveBackfocusTarget, type ResolvedBackfocusTarget } from "./target-resolver.js";
import { buildPortLookup, checkPortConnection, type PortConnectionCheckResult } from "./thread-checker.js";

export type SpacerSolverStatus =
  | "solved_exact"
  | "solved_within_tolerance"
  | "petzval_exempt"
  | "thread_blocked"
  | "insufficient_backfocus"
  | "no_solution_within_tolerance";

export type OpticalTrainNodeRole = "ota" | "reducer_flattener" | "fixed_accessory" | "solved_spacer" | "camera";

export interface OpticalTrainNode {
  readonly role: OpticalTrainNodeRole;
  readonly itemId: string;
  readonly slug: string;
  readonly name: string;
  readonly opticalLengthMm: number;
  readonly frontPort: InterfacePort | null;
  readonly rearPort: InterfacePort | null;
  readonly incomingConnection: PortConnectionCheckResult | null;
  readonly weightKg: number | null;
  readonly priceUsd: number | null;
  readonly priceEur: number | null;
  readonly priceJpy: number | null;
}

export interface ShimRecommendation {
  readonly action: "none" | "add_shim" | "within_tolerance_slightly_long" | "remove_length";
  readonly suggestedShimMm: number | null;
  readonly noteKey: string;
}

export interface BomLineItem {
  readonly role: OpticalTrainNodeRole | "mount" | "filter";
  readonly slug: string;
  readonly name: string;
  readonly quantity: number;
  readonly unitWeightKg: number | null;
  readonly totalWeightKg: number | null;
  readonly unitPriceUsd: number | null;
  readonly totalPriceUsd: number | null;
  readonly unitPriceEur: number | null;
  readonly totalPriceEur: number | null;
  readonly unitPriceJpy: number | null;
  readonly totalPriceJpy: number | null;
}

export interface RigBomSummary {
  readonly items: readonly BomLineItem[];
  readonly imagingPayloadKg: number;
  readonly totalWeightKg: number;
  readonly totalPriceUsd: number;
  readonly totalPriceEur: number;
  readonly totalPriceJpy: number;
  readonly missingPriceItemSlugs: readonly string[];
}

export interface SolveBackfocusRigInput {
  readonly ota: OtaItem;
  readonly camera: CameraItem;
  readonly mount?: MountItem | null | undefined;
  readonly reducerOrFlattener?: OpticalAccessoryItem | null | undefined;
  readonly fixedAccessories?: readonly OpticalAccessoryItem[] | undefined;
  readonly filters?: readonly FilterItem[] | undefined;
  readonly filter?: FilterItem | null | undefined;
  readonly customFilterThicknessMm?: number | undefined;
  readonly customFilterRefractiveIndex?: number | undefined;
  readonly removeTiltPlate?: boolean | undefined;
  readonly spacerLibrary: readonly OpticalAccessoryItem[];
  readonly ports: readonly InterfacePort[] | ReadonlyMap<string, InterfacePort>;
  readonly ruleOverrides?: readonly OpticalRuleOverride[] | undefined;
  readonly toleranceMm?: number | undefined;
  readonly maxSpacers?: number | undefined;
  readonly allowReuseSameSpacer?: boolean | undefined;
  readonly extraPayloadKg?: number | undefined;
}

export interface BackfocusRigSolution {
  readonly status: SpacerSolverStatus;
  readonly target: ResolvedBackfocusTarget;
  readonly toleranceMm: number;
  readonly requiredSpacerLengthMm: number | null;
  readonly solvedSpacers: readonly OpticalAccessoryItem[];
  readonly achievedBackfocusMm: number;
  /** achievedBackfocusMm - effectiveTargetMm (positive means longer than target). */
  readonly residualMm: number | null;
  /** effectiveTargetMm - achievedBackfocusMm (positive means short by +X mm, e.g. +0.17mm -> add 0.2mm shim). */
  readonly shortfallMm: number | null;
  readonly shimRecommendation: ShimRecommendation;
  readonly nodes: readonly OpticalTrainNode[];
  readonly threadIssues: readonly PortConnectionCheckResult[];
  readonly bom: RigBomSummary;
  readonly hints: readonly string[];
}

const DEFAULT_TOLERANCE_MM = 0.5;
const DEFAULT_MAX_SPACERS = 8;
const EXACT_MATCH_EPSILON_MM = 0.015;
const SPACER_ELIGIBLE_TYPES = new Set<OpticalAccessoryItem["specs"]["accessoryType"]>(["spacer", "adapter", "t_ring"]);

interface SpacerCandidate {
  readonly item: OpticalAccessoryItem;
  readonly frontPort: InterfacePort;
  readonly rearPort: InterfacePort;
  readonly lengthTenths: number;
  readonly priceUsd: number;
}

interface SearchPathState {
  readonly portId: string;
  readonly lengthTenths: number;
  readonly items: readonly OpticalAccessoryItem[];
  readonly totalPriceUsd: number;
  readonly slugKey: string;
  readonly usedIndices: ReadonlySet<number>;
}

function getPortOrThrow(portMap: ReadonlyMap<string, InterfacePort>, portId: string, context: string): InterfacePort {
  const port = portMap.get(portId);
  if (port === undefined) {
    throw new Error(`Missing interface port "${portId}" for ${context}`);
  }
  return port;
}

function isDedicatedOtaReducer(ota: OtaItem, reducer: OpticalAccessoryItem): boolean {
  return (
    ota.specs.conditionalReducerSlugs.includes(reducer.slug) || reducer.specs.compatibleOtaSlugs.includes(ota.slug)
  );
}

function compareSolutions(
  a: { readonly count: number; readonly absResidualMm: number; readonly priceUsd: number; readonly slugKey: string },
  b: { readonly count: number; readonly absResidualMm: number; readonly priceUsd: number; readonly slugKey: string },
): number {
  const aExact = a.absResidualMm <= EXACT_MATCH_EPSILON_MM;
  const bExact = b.absResidualMm <= EXACT_MATCH_EPSILON_MM;
  if (aExact !== bExact) {
    return aExact ? -1 : 1;
  }
  if (a.count !== b.count) {
    return a.count - b.count;
  }
  if (Math.abs(a.absResidualMm - b.absResidualMm) > 0.001) {
    return a.absResidualMm - b.absResidualMm;
  }
  if (Math.abs(a.priceUsd - b.priceUsd) > 0.01) {
    return a.priceUsd - b.priceUsd;
  }
  return a.slugKey.localeCompare(b.slugKey);
}

function buildShimRecommendation(
  isStrict: boolean,
  shortfallMm: number | null,
  status: SpacerSolverStatus,
): ShimRecommendation {
  if (!isStrict || shortfallMm === null) {
    return {
      action: "none",
      suggestedShimMm: null,
      noteKey: "backfocus.shim.not_required_petzval",
    };
  }
  if (status === "insufficient_backfocus") {
    return {
      action: "remove_length",
      suggestedShimMm: null,
      noteKey: "backfocus.shim.remove_train_length",
    };
  }
  if (Math.abs(shortfallMm) <= 0.05) {
    return {
      action: "none",
      suggestedShimMm: null,
      noteKey: "backfocus.shim.exact_match",
    };
  }
  if (shortfallMm > 0.05) {
    const suggestedShimMm = roundTo(Math.round(shortfallMm * 10) / 10, 1);
    return {
      action: "add_shim",
      suggestedShimMm: Math.max(0.1, suggestedShimMm),
      noteKey: "backfocus.shim.add_fine_shim",
    };
  }
  return {
    action: "within_tolerance_slightly_long",
    suggestedShimMm: null,
    noteKey: "backfocus.shim.within_tolerance_slightly_long",
  };
}

function buildBomSummary(
  input: SolveBackfocusRigInput,
  solvedSpacers: readonly OpticalAccessoryItem[],
  filters: readonly FilterItem[],
): RigBomSummary {
  const entries: {
    readonly role: BomLineItem["role"];
    readonly slug: string;
    readonly name: string;
    readonly weightKg: number | null;
    readonly priceUsd: number | null;
    readonly priceEur: number | null;
    readonly priceJpy: number | null;
  }[] = [];

  const pushCatalogEntry = (
    role: BomLineItem["role"],
    item: {
      readonly slug: string;
      readonly name: string;
      readonly weightKg?: number | null | undefined;
      readonly priceUsd?: number | null | undefined;
      readonly priceEur?: number | null | undefined;
      readonly priceJpy?: number | null | undefined;
    },
  ): void => {
    entries.push({
      role,
      slug: item.slug,
      name: item.name,
      weightKg: item.weightKg ?? null,
      priceUsd: item.priceUsd ?? null,
      priceEur: item.priceEur ?? null,
      priceJpy: item.priceJpy ?? null,
    });
  };

  if (input.mount !== undefined && input.mount !== null) {
    pushCatalogEntry("mount", input.mount);
  }
  pushCatalogEntry("ota", input.ota);
  if (input.reducerOrFlattener !== undefined && input.reducerOrFlattener !== null) {
    pushCatalogEntry("reducer_flattener", input.reducerOrFlattener);
  }
  for (const acc of input.fixedAccessories ?? []) {
    pushCatalogEntry("fixed_accessory", acc);
  }
  for (const spacer of solvedSpacers) {
    pushCatalogEntry("solved_spacer", spacer);
  }
  for (const filterItem of filters) {
    pushCatalogEntry("filter", filterItem);
  }
  pushCatalogEntry("camera", input.camera);

  const grouped = new Map<string, BomLineItem>();
  const missingPriceSet = new Set<string>();

  for (const entry of entries) {
    const key = `${entry.role}:${entry.slug}`;
    if (entry.priceUsd === null) {
      missingPriceSet.add(entry.slug);
    }
    const existing = grouped.get(key);
    if (existing === undefined) {
      grouped.set(key, {
        role: entry.role,
        slug: entry.slug,
        name: entry.name,
        quantity: 1,
        unitWeightKg: entry.weightKg,
        totalWeightKg: entry.weightKg,
        unitPriceUsd: entry.priceUsd,
        totalPriceUsd: entry.priceUsd,
        unitPriceEur: entry.priceEur,
        totalPriceEur: entry.priceEur,
        unitPriceJpy: entry.priceJpy,
        totalPriceJpy: entry.priceJpy,
      });
    } else {
      const nextQty = existing.quantity + 1;
      grouped.set(key, {
        ...existing,
        quantity: nextQty,
        totalWeightKg: existing.unitWeightKg !== null ? roundTo(existing.unitWeightKg * nextQty, 3) : null,
        totalPriceUsd: existing.unitPriceUsd !== null ? roundTo(existing.unitPriceUsd * nextQty, 2) : null,
        totalPriceEur: existing.unitPriceEur !== null ? roundTo(existing.unitPriceEur * nextQty, 2) : null,
        totalPriceJpy: existing.unitPriceJpy !== null ? roundTo(existing.unitPriceJpy * nextQty, 0) : null,
      });
    }
  }

  const items = Array.from(grouped.values());
  let imagingPayloadKg = input.extraPayloadKg !== undefined && input.extraPayloadKg > 0 ? input.extraPayloadKg : 0;
  let totalWeightKg = imagingPayloadKg;
  let totalPriceUsd = 0;
  let totalPriceEur = 0;
  let totalPriceJpy = 0;

  for (const line of items) {
    if (line.totalWeightKg !== null) {
      totalWeightKg += line.totalWeightKg;
      if (line.role !== "mount") {
        imagingPayloadKg += line.totalWeightKg;
      }
    }
    if (line.totalPriceUsd !== null) {
      totalPriceUsd += line.totalPriceUsd;
    }
    if (line.totalPriceEur !== null) {
      totalPriceEur += line.totalPriceEur;
    }
    if (line.totalPriceJpy !== null) {
      totalPriceJpy += line.totalPriceJpy;
    }
  }

  return {
    items,
    imagingPayloadKg: roundTo(imagingPayloadKg, 3),
    totalWeightKg: roundTo(totalWeightKg, 3),
    totalPriceUsd: roundTo(totalPriceUsd, 2),
    totalPriceEur: roundTo(totalPriceEur, 2),
    totalPriceJpy: roundTo(totalPriceJpy, 0),
    missingPriceItemSlugs: Array.from(missingPriceSet),
  };
}

function searchShortestAdapterBridge(
  startPort: InterfacePort,
  endPort: InterfacePort,
  candidates: readonly SpacerCandidate[],
  maxDepth: number,
  allowReuse: boolean,
): readonly OpticalAccessoryItem[] | null {
  if (checkPortConnection(startPort, endPort).compatible) {
    return [];
  }

  let frontier: SearchPathState[] = [
    {
      portId: startPort.id,
      lengthTenths: 0,
      items: [],
      totalPriceUsd: 0,
      slugKey: "",
      usedIndices: new Set<number>(),
    },
  ];
  const visitedPorts = new Set<string>([startPort.id]);

  for (let depth = 1; depth <= maxDepth; depth += 1) {
    const nextByPort = new Map<string, SearchPathState>();
    let bestFinish: SearchPathState | null = null;

    for (const state of frontier) {
      const currentPort =
        state.items.length === 0 ? startPort : candidates.find((c) => c.rearPort.id === state.portId)?.rearPort;
      if (currentPort === undefined) {
        continue;
      }

      for (let i = 0; i < candidates.length; i += 1) {
        if (!allowReuse && state.usedIndices.has(i)) {
          continue;
        }
        const cand = candidates[i];
        if (cand === undefined) {
          continue;
        }
        if (!checkPortConnection(currentPort, cand.frontPort).compatible) {
          continue;
        }

        const nextUsed = new Set(state.usedIndices);
        nextUsed.add(i);
        const nextState: SearchPathState = {
          portId: cand.rearPort.id,
          lengthTenths: state.lengthTenths + cand.lengthTenths,
          items: [...state.items, cand.item],
          totalPriceUsd: state.totalPriceUsd + cand.priceUsd,
          slugKey: state.slugKey === "" ? cand.item.slug : `${state.slugKey}|${cand.item.slug}`,
          usedIndices: nextUsed,
        };

        if (checkPortConnection(cand.rearPort, endPort).compatible) {
          if (
            bestFinish === null ||
            nextState.lengthTenths < bestFinish.lengthTenths ||
            (nextState.lengthTenths === bestFinish.lengthTenths && nextState.slugKey < bestFinish.slugKey)
          ) {
            bestFinish = nextState;
          }
        } else if (!visitedPorts.has(nextState.portId)) {
          const existing = nextByPort.get(nextState.portId);
          if (existing === undefined || nextState.lengthTenths < existing.lengthTenths) {
            nextByPort.set(nextState.portId, nextState);
          }
        }
      }
    }

    if (bestFinish !== null) {
      return bestFinish.items;
    }

    for (const portId of nextByPort.keys()) {
      visitedPorts.add(portId);
    }
    frontier = Array.from(nextByPort.values());
    if (frontier.length === 0) {
      break;
    }
  }

  return null;
}

function searchOptimalSpacerStack(
  startPort: InterfacePort,
  endPort: InterfacePort,
  neededMm: number,
  toleranceMm: number,
  candidates: readonly SpacerCandidate[],
  portMap: ReadonlyMap<string, InterfacePort>,
  maxSpacers: number,
  allowReuse: boolean,
): { readonly items: readonly OpticalAccessoryItem[]; readonly totalLengthMm: number } | null {
  const maxLengthTenths = Math.ceil((neededMm + toleranceMm) * 10) + 1;

  let best: {
    readonly items: readonly OpticalAccessoryItem[];
    readonly totalLengthMm: number;
    readonly count: number;
    readonly absResidualMm: number;
    readonly priceUsd: number;
    readonly slugKey: string;
  } | null = null;

  // Depth 0: direct connection without any spacers
  if (checkPortConnection(startPort, endPort).compatible && Math.abs(0 - neededMm) <= toleranceMm + 1e-6) {
    best = {
      items: [],
      totalLengthMm: 0,
      count: 0,
      absResidualMm: Math.abs(0 - neededMm),
      priceUsd: 0,
      slugKey: "",
    };
    if (best.absResidualMm <= EXACT_MATCH_EPSILON_MM) {
      return { items: [], totalLengthMm: 0 };
    }
  }

  let currentLayer = new Map<string, SearchPathState>();
  currentLayer.set(`${startPort.id}:0`, {
    portId: startPort.id,
    lengthTenths: 0,
    items: [],
    totalPriceUsd: 0,
    slugKey: "",
    usedIndices: new Set<number>(),
  });

  // Track the best depth already reached for each (portId, lengthTenths) to avoid dominated states.
  const bestPriceByState = new Map<string, number>();
  bestPriceByState.set(`${startPort.id}:0`, 0);

  for (let depth = 1; depth <= maxSpacers; depth += 1) {
    // If an exact match was already found at a strictly smaller depth, no deeper chain can beat it.
    if (best !== null && best.absResidualMm <= EXACT_MATCH_EPSILON_MM) {
      break;
    }

    const nextLayer = new Map<string, SearchPathState>();

    for (const state of currentLayer.values()) {
      const currentPort = portMap.get(state.portId);
      if (currentPort === undefined) {
        continue;
      }

      for (let i = 0; i < candidates.length; i += 1) {
        if (!allowReuse && state.usedIndices.has(i)) {
          continue;
        }
        const cand = candidates[i];
        if (cand === undefined) {
          continue;
        }
        const nextLengthTenths = state.lengthTenths + cand.lengthTenths;
        if (nextLengthTenths > maxLengthTenths) {
          continue;
        }
        if (!checkPortConnection(currentPort, cand.frontPort).compatible) {
          continue;
        }

        const nextPrice = state.totalPriceUsd + cand.priceUsd;
        const nextSlugKey = state.slugKey === "" ? cand.item.slug : `${state.slugKey}|${cand.item.slug}`;
        const nextItems = [...state.items, cand.item];
        const nextLengthMm = nextLengthTenths / 10;

        if (checkPortConnection(cand.rearPort, endPort).compatible) {
          const absResidualMm = Math.abs(nextLengthMm - neededMm);
          if (absResidualMm <= toleranceMm + 1e-6) {
            const candidateSolution = {
              items: nextItems,
              totalLengthMm: nextLengthMm,
              count: depth,
              absResidualMm,
              priceUsd: nextPrice,
              slugKey: nextSlugKey,
            };
            if (best === null || compareSolutions(candidateSolution, best) < 0) {
              best = candidateSolution;
            }
          }
        }

        const stateKey = `${cand.rearPort.id}:${String(nextLengthTenths)}`;
        const prevBestPrice = bestPriceByState.get(stateKey);
        if (allowReuse && prevBestPrice !== undefined && prevBestPrice <= nextPrice) {
          continue;
        }

        const existingInLayer = nextLayer.get(stateKey);
        if (
          existingInLayer === undefined ||
          nextPrice < existingInLayer.totalPriceUsd ||
          (nextPrice === existingInLayer.totalPriceUsd && nextSlugKey < existingInLayer.slugKey)
        ) {
          const nextUsed = new Set(state.usedIndices);
          nextUsed.add(i);
          nextLayer.set(stateKey, {
            portId: cand.rearPort.id,
            lengthTenths: nextLengthTenths,
            items: nextItems,
            totalPriceUsd: nextPrice,
            slugKey: nextSlugKey,
            usedIndices: nextUsed,
          });
          if (allowReuse) {
            bestPriceByState.set(stateKey, nextPrice);
          }
        }
      }
    }

    currentLayer = nextLayer;
    if (currentLayer.size === 0) {
      break;
    }
  }

  return best !== null ? { items: best.items, totalLengthMm: roundTo(best.totalLengthMm, 2) } : null;
}

export function solveBackfocusRig(input: SolveBackfocusRigInput): BackfocusRigSolution {
  const portMap = buildPortLookup(input.ports);
  const toleranceMm = input.toleranceMm ?? DEFAULT_TOLERANCE_MM;
  const maxSpacers = input.maxSpacers ?? DEFAULT_MAX_SPACERS;
  const allowReuse = input.allowReuseSameSpacer ?? true;

  const filters: FilterItem[] = [];
  if (input.filters !== undefined) {
    filters.push(...input.filters);
  }
  if (input.filter !== undefined && input.filter !== null) {
    filters.push(input.filter);
  }

  const target = resolveBackfocusTarget({
    ota: input.ota,
    camera: input.camera,
    reducerOrFlattener: input.reducerOrFlattener,
    filters,
    customFilterThicknessMm: input.customFilterThicknessMm,
    customFilterRefractiveIndex: input.customFilterRefractiveIndex,
    removeTiltPlate: input.removeTiltPlate,
    ruleOverrides: input.ruleOverrides,
  });

  const otaRearPort = getPortOrThrow(portMap, input.ota.specs.rearPortId, `OTA "${input.ota.slug}"`);
  const cameraFrontPort = getPortOrThrow(portMap, input.camera.specs.frontPortId, `Camera "${input.camera.slug}"`);

  const nodesBeforeGap: OpticalTrainNode[] = [
    {
      role: "ota",
      itemId: input.ota.id,
      slug: input.ota.slug,
      name: input.ota.name,
      opticalLengthMm: 0,
      frontPort: null,
      rearPort: otaRearPort,
      incomingConnection: null,
      weightKg: input.ota.weightKg ?? null,
      priceUsd: input.ota.priceUsd ?? null,
      priceEur: input.ota.priceEur ?? null,
      priceJpy: input.ota.priceJpy ?? null,
    },
  ];

  const threadIssues: PortConnectionCheckResult[] = [];
  let currentUpstreamPort: InterfacePort = otaRearPort;

  const reducer = input.reducerOrFlattener ?? null;
  if (reducer !== null) {
    const reducerFront = getPortOrThrow(portMap, reducer.specs.frontPortId, `Reducer "${reducer.slug}"`);
    const reducerRear = getPortOrThrow(portMap, reducer.specs.rearPortId, `Reducer "${reducer.slug}"`);
    const dedicated = isDedicatedOtaReducer(input.ota, reducer);
    const conn = dedicated ? null : checkPortConnection(currentUpstreamPort, reducerFront);
    if (conn?.blocking) {
      threadIssues.push(conn);
    }

    nodesBeforeGap.push({
      role: "reducer_flattener",
      itemId: reducer.id,
      slug: reducer.slug,
      name: reducer.name,
      opticalLengthMm: reducer.specs.opticalLengthMm,
      frontPort: reducerFront,
      rearPort: reducerRear,
      incomingConnection: conn,
      weightKg: reducer.weightKg ?? null,
      priceUsd: reducer.priceUsd ?? null,
      priceEur: reducer.priceEur ?? null,
      priceJpy: reducer.priceJpy ?? null,
    });
    currentUpstreamPort = reducerRear;
  }

  let fixedAccessoriesLengthMm = 0;
  for (const accessory of input.fixedAccessories ?? []) {
    const accFront = getPortOrThrow(portMap, accessory.specs.frontPortId, `Accessory "${accessory.slug}"`);
    const accRear = getPortOrThrow(portMap, accessory.specs.rearPortId, `Accessory "${accessory.slug}"`);
    const conn = checkPortConnection(currentUpstreamPort, accFront);
    if (conn.blocking) {
      threadIssues.push(conn);
    }

    fixedAccessoriesLengthMm += accessory.specs.opticalLengthMm;
    nodesBeforeGap.push({
      role: "fixed_accessory",
      itemId: accessory.id,
      slug: accessory.slug,
      name: accessory.name,
      opticalLengthMm: accessory.specs.opticalLengthMm,
      frontPort: accFront,
      rearPort: accRear,
      incomingConnection: conn,
      weightKg: accessory.weightKg ?? null,
      priceUsd: accessory.priceUsd ?? null,
      priceEur: accessory.priceEur ?? null,
      priceJpy: accessory.priceJpy ?? null,
    });
    currentUpstreamPort = accRear;
  }

  const eligibleSpacers: SpacerCandidate[] = [];
  for (const item of input.spacerLibrary) {
    if (!item.specs.isSpacerLibraryItem && !SPACER_ELIGIBLE_TYPES.has(item.specs.accessoryType)) {
      continue;
    }
    const frontPort = portMap.get(item.specs.frontPortId);
    const rearPort = portMap.get(item.specs.rearPortId);
    if (frontPort === undefined || rearPort === undefined) {
      continue;
    }
    eligibleSpacers.push({
      item,
      frontPort,
      rearPort,
      lengthTenths: Math.round(item.specs.opticalLengthMm * 10),
      priceUsd: item.priceUsd ?? 0,
    });
  }

  const buildFinalNodes = (spacers: readonly OpticalAccessoryItem[]): OpticalTrainNode[] => {
    const allNodes: OpticalTrainNode[] = [...nodesBeforeGap];
    let upstream = currentUpstreamPort;
    for (const spacer of spacers) {
      const sFront = getPortOrThrow(portMap, spacer.specs.frontPortId, `Spacer "${spacer.slug}"`);
      const sRear = getPortOrThrow(portMap, spacer.specs.rearPortId, `Spacer "${spacer.slug}"`);
      const conn = checkPortConnection(upstream, sFront);
      allNodes.push({
        role: "solved_spacer",
        itemId: spacer.id,
        slug: spacer.slug,
        name: spacer.name,
        opticalLengthMm: spacer.specs.opticalLengthMm,
        frontPort: sFront,
        rearPort: sRear,
        incomingConnection: conn,
        weightKg: spacer.weightKg ?? null,
        priceUsd: spacer.priceUsd ?? null,
        priceEur: spacer.priceEur ?? null,
        priceJpy: spacer.priceJpy ?? null,
      });
      upstream = sRear;
    }

    const camConn = checkPortConnection(upstream, cameraFrontPort);
    allNodes.push({
      role: "camera",
      itemId: input.camera.id,
      slug: input.camera.slug,
      name: input.camera.name,
      opticalLengthMm: target.cameraFlangeMm,
      frontPort: cameraFrontPort,
      rearPort: null,
      incomingConnection: camConn,
      weightKg: input.camera.weightKg ?? null,
      priceUsd: input.camera.priceUsd ?? null,
      priceEur: input.camera.priceEur ?? null,
      priceJpy: input.camera.priceJpy ?? null,
    });
    return allNodes;
  };

  const hints: string[] = [];

  // Hard block if any fixed optical train junction has a thread/gender/pitch violation.
  if (threadIssues.length > 0) {
    const nodes = buildFinalNodes([]);
    const camNode = nodes[nodes.length - 1];
    if (camNode?.incomingConnection?.blocking === true) {
      threadIssues.push(camNode.incomingConnection);
    }
    const achievedBackfocusMm = roundTo(fixedAccessoriesLengthMm + target.cameraFlangeMm, 2);
    const bom = buildBomSummary(input, [], filters);
    return {
      status: "thread_blocked",
      target,
      toleranceMm,
      requiredSpacerLengthMm:
        target.effectiveTargetMm !== null
          ? roundTo(target.effectiveTargetMm - fixedAccessoriesLengthMm - target.cameraFlangeMm, 2)
          : null,
      solvedSpacers: [],
      achievedBackfocusMm,
      residualMm: target.effectiveTargetMm !== null ? roundTo(achievedBackfocusMm - target.effectiveTargetMm, 2) : null,
      shortfallMm:
        target.effectiveTargetMm !== null ? roundTo(target.effectiveTargetMm - achievedBackfocusMm, 2) : null,
      shimRecommendation: {
        action: "none",
        suggestedShimMm: null,
        noteKey: "backfocus.shim.resolve_thread_conflict_first",
      },
      nodes,
      threadIssues,
      bom,
      hints: ["backfocus.hint.fix_blocking_thread_mismatch"],
    };
  }

  // Case 1: Petzval / non-strict backfocus — focus is free, still verify or bridge thread connection cleanly.
  if (!target.isStrict || target.effectiveTargetMm === null) {
    const adapterBridge = searchShortestAdapterBridge(
      currentUpstreamPort,
      cameraFrontPort,
      eligibleSpacers,
      3,
      allowReuse,
    );
    if (adapterBridge === null) {
      const directCheck = checkPortConnection(currentUpstreamPort, cameraFrontPort);
      const blockingList = directCheck.blocking ? [directCheck] : [];
      const achieved = roundTo(fixedAccessoriesLengthMm + target.cameraFlangeMm, 2);
      return {
        status: "thread_blocked",
        target,
        toleranceMm,
        requiredSpacerLengthMm: null,
        solvedSpacers: [],
        achievedBackfocusMm: achieved,
        residualMm: null,
        shortfallMm: null,
        shimRecommendation: {
          action: "none",
          suggestedShimMm: null,
          noteKey: "backfocus.shim.resolve_thread_conflict_first",
        },
        nodes: buildFinalNodes([]),
        threadIssues: blockingList,
        bom: buildBomSummary(input, [], filters),
        hints: ["backfocus.hint.add_thread_adapter_for_petzval"],
      };
    }

    const spacerLen = adapterBridge.reduce((sum, s) => sum + s.specs.opticalLengthMm, 0);
    const achieved = roundTo(fixedAccessoriesLengthMm + spacerLen + target.cameraFlangeMm, 2);
    return {
      status: "petzval_exempt",
      target,
      toleranceMm,
      requiredSpacerLengthMm: null,
      solvedSpacers: adapterBridge,
      achievedBackfocusMm: achieved,
      residualMm: null,
      shortfallMm: null,
      shimRecommendation: buildShimRecommendation(false, null, "petzval_exempt"),
      nodes: buildFinalNodes(adapterBridge),
      threadIssues: [],
      bom: buildBomSummary(input, adapterBridge, filters),
      hints:
        adapterBridge.length > 0
          ? ["backfocus.hint.petzval_adapter_added_for_threads"]
          : ["backfocus.hint.petzval_free_focus"],
    };
  }

  // Case 2: Strict backfocus target
  const requiredSpacerLengthMm = roundTo(
    target.effectiveTargetMm - fixedAccessoriesLengthMm - target.cameraFlangeMm,
    2,
  );

  if (requiredSpacerLengthMm < -toleranceMm) {
    if (input.camera.specs.hasRemovableTiltPlate && !target.tiltPlateRemoved) {
      hints.push("backfocus.hint.try_removing_camera_tilt_plate");
    }
    const achieved = roundTo(fixedAccessoriesLengthMm + target.cameraFlangeMm, 2);
    const residualMm = roundTo(achieved - target.effectiveTargetMm, 2);
    const shortfallMm = roundTo(target.effectiveTargetMm - achieved, 2);
    return {
      status: "insufficient_backfocus",
      target,
      toleranceMm,
      requiredSpacerLengthMm,
      solvedSpacers: [],
      achievedBackfocusMm: achieved,
      residualMm,
      shortfallMm,
      shimRecommendation: buildShimRecommendation(true, shortfallMm, "insufficient_backfocus"),
      nodes: buildFinalNodes([]),
      threadIssues: [],
      bom: buildBomSummary(input, [], filters),
      hints,
    };
  }

  const solved = searchOptimalSpacerStack(
    currentUpstreamPort,
    cameraFrontPort,
    requiredSpacerLengthMm,
    toleranceMm,
    eligibleSpacers,
    portMap,
    maxSpacers,
    allowReuse,
  );

  if (solved === null) {
    const directCheck = checkPortConnection(currentUpstreamPort, cameraFrontPort);
    const canBridgeThreads =
      searchShortestAdapterBridge(
        currentUpstreamPort,
        cameraFrontPort,
        eligibleSpacers,
        Math.min(4, maxSpacers),
        allowReuse,
      ) !== null;
    const status: SpacerSolverStatus = canBridgeThreads ? "no_solution_within_tolerance" : "thread_blocked";
    const finalThreadIssues = !canBridgeThreads && directCheck.blocking ? [directCheck] : [];
    const achieved = roundTo(fixedAccessoriesLengthMm + target.cameraFlangeMm, 2);
    const residualMm = roundTo(achieved - target.effectiveTargetMm, 2);
    const shortfallMm = roundTo(target.effectiveTargetMm - achieved, 2);

    return {
      status,
      target,
      toleranceMm,
      requiredSpacerLengthMm,
      solvedSpacers: [],
      achievedBackfocusMm: achieved,
      residualMm,
      shortfallMm,
      shimRecommendation: buildShimRecommendation(true, shortfallMm, status),
      nodes: buildFinalNodes([]),
      threadIssues: finalThreadIssues,
      bom: buildBomSummary(input, [], filters),
      hints: [
        status === "thread_blocked"
          ? "backfocus.hint.missing_thread_adapter_in_library"
          : "backfocus.hint.expand_spacer_library_or_tolerance",
      ],
    };
  }

  const achievedBackfocusMm = roundTo(fixedAccessoriesLengthMm + solved.totalLengthMm + target.cameraFlangeMm, 2);
  const residualMm = roundTo(achievedBackfocusMm - target.effectiveTargetMm, 2);
  const shortfallMm = roundTo(target.effectiveTargetMm - achievedBackfocusMm, 2);
  const status: SpacerSolverStatus =
    Math.abs(residualMm) <= EXACT_MATCH_EPSILON_MM ? "solved_exact" : "solved_within_tolerance";
  const shimRecommendation = buildShimRecommendation(true, shortfallMm, status);

  if (shimRecommendation.action === "add_shim") {
    hints.push("backfocus.hint.use_fine_tuning_shim");
  }

  return {
    status,
    target,
    toleranceMm,
    requiredSpacerLengthMm,
    solvedSpacers: solved.items,
    achievedBackfocusMm,
    residualMm,
    shortfallMm,
    shimRecommendation,
    nodes: buildFinalNodes(solved.items),
    threadIssues: [],
    bom: buildBomSummary(input, solved.items, filters),
    hints,
  };
}
