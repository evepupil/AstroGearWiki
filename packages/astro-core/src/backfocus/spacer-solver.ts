import {
  roundTo,
  type CameraItem,
  type FilterItem,
  type InterfacePort,
  type MountItem,
  type OpticalAccessoryItem,
  type OpticalRuleOverride,
  type OtaItem,
} from "@astrogear/catalog/runtime";
import { deduplicateFilters, resolveBackfocusTarget, type ResolvedBackfocusTarget } from "./target-resolver";
import { buildPortLookup, checkPortConnection, type PortConnectionCheckResult } from "./thread-checker";

export type SpacerSolverStatus =
  | "solved_exact"
  | "solved_within_tolerance"
  | "petzval_exempt"
  | "thread_blocked"
  | "insufficient_backfocus"
  | "no_solution_within_tolerance";

export type SpacerBlockReason =
  "pitch_mismatch" | "gender_conflict" | "diameter_mismatch" | "no_adapter_path" | "insufficient_backfocus";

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
  readonly blockReason: SpacerBlockReason | null;
  readonly target: ResolvedBackfocusTarget;
  readonly effectiveCameraFrontPort: InterfacePort;
  readonly effectiveCameraFrontPortId: string;
  readonly cameraFrontPortChangedByTiltRemoval: boolean;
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
const EXACT_MATCH_EPSILON_MM = 0.005;
const MAX_SHIM_SUGGESTION_MM = 2.0;
const PRECISION_SCALE = 100; // 0.01 mm integer DP precision
const SPACER_ELIGIBLE_TYPES = new Set<OpticalAccessoryItem["specs"]["accessoryType"]>(["spacer", "adapter", "t_ring"]);

interface SpacerCandidate {
  readonly item: OpticalAccessoryItem;
  readonly frontPort: InterfacePort;
  readonly rearPort: InterfacePort;
  readonly lengthHundredths: number;
  readonly priceUsd: number;
}

interface SearchPathState {
  readonly portId: string;
  readonly lengthHundredths: number;
  readonly exactLengthMm: number;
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

function isDisallowedAutoSpacer(
  item: OpticalAccessoryItem,
  frontPort: InterfacePort,
  rearPort: InterfacePort,
): boolean {
  if (!item.specs.isSpacerLibraryItem) {
    return true;
  }
  if (!SPACER_ELIGIBLE_TYPES.has(item.specs.accessoryType)) {
    return true;
  }
  // Never allow non-standard M42x1.0 pitch trap adapters into automatic spacer search.
  if (frontPort.threadStandard === "M42x1.0" || rearPort.threadStandard === "M42x1.0") {
    return true;
  }
  if (item.slug.includes("-trap")) {
    return true;
  }
  return false;
}

function classifyBlockReason(
  status: SpacerSolverStatus,
  threadIssues: readonly PortConnectionCheckResult[],
): SpacerBlockReason | null {
  if (status === "solved_exact" || status === "solved_within_tolerance" || status === "petzval_exempt") {
    return null;
  }
  if (status === "insufficient_backfocus") {
    return "insufficient_backfocus";
  }
  if (threadIssues.some((issue) => issue.code === "THREAD_PITCH_MISMATCH")) {
    return "pitch_mismatch";
  }
  if (threadIssues.some((issue) => issue.code === "GENDER_CONFLICT")) {
    return "gender_conflict";
  }
  if (threadIssues.some((issue) => issue.code === "DIAMETER_MISMATCH_NEEDS_ADAPTER")) {
    return "diameter_mismatch";
  }
  return "no_adapter_path";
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
  if (status === "thread_blocked") {
    return {
      action: "none",
      suggestedShimMm: null,
      noteKey: "backfocus.shim.resolve_thread_conflict_first",
    };
  }
  if (status === "no_solution_within_tolerance") {
    return {
      action: "none",
      suggestedShimMm: null,
      noteKey: "backfocus.shim.no_solution_within_tolerance",
    };
  }
  if (status === "insufficient_backfocus") {
    return {
      action: "remove_length",
      suggestedShimMm: null,
      noteKey: "backfocus.shim.remove_train_length",
    };
  }
  if (status === "solved_exact" || Math.abs(shortfallMm) <= 0.05) {
    return {
      action: "none",
      suggestedShimMm: null,
      noteKey: "backfocus.shim.exact_match",
    };
  }
  if (status === "solved_within_tolerance" && shortfallMm > 0.05 && shortfallMm <= MAX_SHIM_SUGGESTION_MM) {
    const suggestedShimMm = roundTo(Math.round(shortfallMm * 10) / 10, 1);
    return {
      action: "add_shim",
      suggestedShimMm: Math.max(0.1, suggestedShimMm),
      noteKey: "backfocus.shim.add_fine_shim",
    };
  }
  if (status === "solved_within_tolerance" && shortfallMm < -0.05) {
    return {
      action: "within_tolerance_slightly_long",
      suggestedShimMm: null,
      noteKey: "backfocus.shim.within_tolerance_slightly_long",
    };
  }
  return {
    action: "none",
    suggestedShimMm: null,
    noteKey: "backfocus.shim.exact_match",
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
  portMap: ReadonlyMap<string, InterfacePort>,
  maxDepth: number,
  allowReuse: boolean,
  blockedIndices?: ReadonlySet<number>,
): readonly OpticalAccessoryItem[] | null {
  if (checkPortConnection(startPort, endPort).compatible) {
    return [];
  }

  let frontier: SearchPathState[] = [
    {
      portId: startPort.id,
      lengthHundredths: 0,
      exactLengthMm: 0,
      items: [],
      totalPriceUsd: 0,
      slugKey: "",
      usedIndices: new Set<number>(blockedIndices),
    },
  ];
  const visitedPorts = new Set<string>([startPort.id]);

  for (let depth = 1; depth <= maxDepth; depth += 1) {
    const nextByPort = new Map<string, SearchPathState>();
    let bestFinish: SearchPathState | null = null;

    for (const state of frontier) {
      const currentPort = state.items.length === 0 ? startPort : portMap.get(state.portId);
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
          lengthHundredths: state.lengthHundredths + cand.lengthHundredths,
          exactLengthMm: state.exactLengthMm + cand.item.specs.opticalLengthMm,
          items: [...state.items, cand.item],
          totalPriceUsd: state.totalPriceUsd + cand.priceUsd,
          slugKey: state.slugKey === "" ? cand.item.slug : `${state.slugKey}|${cand.item.slug}`,
          usedIndices: nextUsed,
        };

        if (checkPortConnection(cand.rearPort, endPort).compatible) {
          if (
            bestFinish === null ||
            nextState.lengthHundredths < bestFinish.lengthHundredths ||
            (nextState.lengthHundredths === bestFinish.lengthHundredths && nextState.slugKey < bestFinish.slugKey)
          ) {
            bestFinish = nextState;
          }
        } else if (!visitedPorts.has(nextState.portId)) {
          const existing = nextByPort.get(nextState.portId);
          if (existing === undefined || nextState.lengthHundredths < existing.lengthHundredths) {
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

function serializeUsedIndices(indices: ReadonlySet<number>): string {
  if (indices.size === 0) {
    return "";
  }
  return Array.from(indices)
    .sort((a, b) => a - b)
    .join(",");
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
  blockedIndices?: ReadonlySet<number>,
): { readonly items: readonly OpticalAccessoryItem[]; readonly totalLengthMm: number } | null {
  const maxLengthHundredths = Math.ceil((neededMm + toleranceMm) * PRECISION_SCALE) + 1;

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

  const initialUsed = new Set<number>(blockedIndices);
  let currentLayer = new Map<string, SearchPathState>();
  const initialKey = allowReuse ? `${startPort.id}:0` : `${startPort.id}:0:${serializeUsedIndices(initialUsed)}`;
  currentLayer.set(initialKey, {
    portId: startPort.id,
    lengthHundredths: 0,
    exactLengthMm: 0,
    items: [],
    totalPriceUsd: 0,
    slugKey: "",
    usedIndices: initialUsed,
  });

  // Track best price reached for each (portId, lengthHundredths) when reuse is allowed.
  const bestPriceByState = new Map<string, number>();
  if (allowReuse) {
    bestPriceByState.set(`${startPort.id}:0`, 0);
  }

  for (let depth = 1; depth <= maxSpacers; depth += 1) {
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
        const nextLengthHundredths = state.lengthHundredths + cand.lengthHundredths;
        if (nextLengthHundredths > maxLengthHundredths) {
          continue;
        }
        if (!checkPortConnection(currentPort, cand.frontPort).compatible) {
          continue;
        }

        const nextPrice = state.totalPriceUsd + cand.priceUsd;
        const nextSlugKey = state.slugKey === "" ? cand.item.slug : `${state.slugKey}|${cand.item.slug}`;
        const nextItems = [...state.items, cand.item];
        const nextExactLengthMm = state.exactLengthMm + cand.item.specs.opticalLengthMm;

        if (checkPortConnection(cand.rearPort, endPort).compatible) {
          const absResidualMm = Math.abs(nextExactLengthMm - neededMm);
          if (absResidualMm <= toleranceMm + 1e-6) {
            const candidateSolution = {
              items: nextItems,
              totalLengthMm: nextExactLengthMm,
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

        const nextUsed = new Set(state.usedIndices);
        nextUsed.add(i);

        if (allowReuse) {
          const stateKey = `${cand.rearPort.id}:${String(nextLengthHundredths)}`;
          const prevBestPrice = bestPriceByState.get(stateKey);
          if (prevBestPrice !== undefined && prevBestPrice <= nextPrice) {
            continue;
          }

          const existingInLayer = nextLayer.get(stateKey);
          if (
            existingInLayer === undefined ||
            nextPrice < existingInLayer.totalPriceUsd ||
            (nextPrice === existingInLayer.totalPriceUsd && nextSlugKey < existingInLayer.slugKey)
          ) {
            nextLayer.set(stateKey, {
              portId: cand.rearPort.id,
              lengthHundredths: nextLengthHundredths,
              exactLengthMm: nextExactLengthMm,
              items: nextItems,
              totalPriceUsd: nextPrice,
              slugKey: nextSlugKey,
              usedIndices: nextUsed,
            });
            bestPriceByState.set(stateKey, nextPrice);
          }
        } else {
          // When reuse is disallowed, include the used-index set in the DP key to prevent false pruning.
          const stateKey = `${cand.rearPort.id}:${String(nextLengthHundredths)}:${serializeUsedIndices(nextUsed)}`;
          const existingInLayer = nextLayer.get(stateKey);
          if (
            existingInLayer === undefined ||
            nextPrice < existingInLayer.totalPriceUsd ||
            (nextPrice === existingInLayer.totalPriceUsd && nextSlugKey < existingInLayer.slugKey)
          ) {
            nextLayer.set(stateKey, {
              portId: cand.rearPort.id,
              lengthHundredths: nextLengthHundredths,
              exactLengthMm: nextExactLengthMm,
              items: nextItems,
              totalPriceUsd: nextPrice,
              slugKey: nextSlugKey,
              usedIndices: nextUsed,
            });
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

function makeAccessoryNode(
  role: OpticalTrainNodeRole,
  item: OpticalAccessoryItem,
  frontPort: InterfacePort,
  rearPort: InterfacePort,
  incomingConnection: PortConnectionCheckResult | null,
): OpticalTrainNode {
  return {
    role,
    itemId: item.id,
    slug: item.slug,
    name: item.name,
    opticalLengthMm: item.specs.opticalLengthMm,
    frontPort,
    rearPort,
    incomingConnection,
    weightKg: item.weightKg ?? null,
    priceUsd: item.priceUsd ?? null,
    priceEur: item.priceEur ?? null,
    priceJpy: item.priceJpy ?? null,
  };
}

interface PreGapTrainBuild {
  readonly nodes: readonly OpticalTrainNode[];
  readonly preGapSpacers: readonly OpticalAccessoryItem[];
  readonly preGapSpacersLengthMm: number;
  readonly fixedAccessoriesLengthMm: number;
  readonly upstreamPort: InterfacePort;
  readonly threadIssues: readonly PortConnectionCheckResult[];
  readonly usedCandidateIndices: ReadonlySet<number>;
  readonly insertedTransitionAdapter: boolean;
}

function buildPreGapTrain(
  input: SolveBackfocusRigInput,
  otaRearPort: InterfacePort,
  eligibleSpacers: readonly SpacerCandidate[],
  portMap: ReadonlyMap<string, InterfacePort>,
  allowReuse: boolean,
  overrideFirstBridge?: readonly OpticalAccessoryItem[] | null,
): PreGapTrainBuild {
  const nodes: OpticalTrainNode[] = [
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
  const preGapSpacers: OpticalAccessoryItem[] = [];
  const usedCandidateIndices = new Set<number>();
  let preGapSpacersLengthMm = 0;
  let fixedAccessoriesLengthMm = 0;
  let insertedTransitionAdapter = false;
  let currentUpstreamPort: InterfacePort = otaRearPort;

  const markUsed = (spacer: OpticalAccessoryItem): void => {
    if (allowReuse) {
      return;
    }
    const idx = eligibleSpacers.findIndex(
      (c) => c.item.slug === spacer.slug && !usedCandidateIndices.has(eligibleSpacers.indexOf(c)),
    );
    if (idx >= 0) {
      usedCandidateIndices.add(idx);
    }
  };

  const insertBridge = (bridge: readonly OpticalAccessoryItem[]): void => {
    for (const adapter of bridge) {
      const aFront = getPortOrThrow(portMap, adapter.specs.frontPortId, `Adapter "${adapter.slug}"`);
      const aRear = getPortOrThrow(portMap, adapter.specs.rearPortId, `Adapter "${adapter.slug}"`);
      const conn = checkPortConnection(currentUpstreamPort, aFront);
      nodes.push(makeAccessoryNode("solved_spacer", adapter, aFront, aRear, conn));
      preGapSpacers.push(adapter);
      preGapSpacersLengthMm += adapter.specs.opticalLengthMm;
      markUsed(adapter);
      currentUpstreamPort = aRear;
      insertedTransitionAdapter = true;
    }
  };

  const reducer = input.reducerOrFlattener ?? null;
  if (reducer !== null) {
    const reducerFront = getPortOrThrow(portMap, reducer.specs.frontPortId, `Reducer "${reducer.slug}"`);
    const reducerRear = getPortOrThrow(portMap, reducer.specs.rearPortId, `Reducer "${reducer.slug}"`);
    const dedicated = isDedicatedOtaReducer(input.ota, reducer);
    let conn = dedicated ? null : checkPortConnection(currentUpstreamPort, reducerFront);

    if (conn?.blocking && conn.code !== "THREAD_PITCH_MISMATCH") {
      const bridge = searchShortestAdapterBridge(
        currentUpstreamPort,
        reducerFront,
        eligibleSpacers,
        portMap,
        3,
        allowReuse,
        usedCandidateIndices,
      );
      if (bridge !== null && bridge.length > 0) {
        insertBridge(bridge);
        conn = checkPortConnection(currentUpstreamPort, reducerFront);
      }
    }

    if (conn?.blocking) {
      threadIssues.push(conn);
    }

    nodes.push(makeAccessoryNode("reducer_flattener", reducer, reducerFront, reducerRear, conn));
    currentUpstreamPort = reducerRear;
  }

  const fixedList = input.fixedAccessories ?? [];
  for (let accIdx = 0; accIdx < fixedList.length; accIdx += 1) {
    const accessory = fixedList[accIdx];
    if (accessory === undefined) {
      continue;
    }
    const accFront = getPortOrThrow(portMap, accessory.specs.frontPortId, `Accessory "${accessory.slug}"`);
    const accRear = getPortOrThrow(portMap, accessory.specs.rearPortId, `Accessory "${accessory.slug}"`);
    let conn = checkPortConnection(currentUpstreamPort, accFront);

    if (conn.blocking && conn.code !== "THREAD_PITCH_MISMATCH") {
      const bridge =
        accIdx === 0 && overrideFirstBridge !== undefined && overrideFirstBridge !== null
          ? overrideFirstBridge
          : searchShortestAdapterBridge(
              currentUpstreamPort,
              accFront,
              eligibleSpacers,
              portMap,
              3,
              allowReuse,
              usedCandidateIndices,
            );
      if (bridge !== null && bridge.length > 0) {
        insertBridge(bridge);
        conn = checkPortConnection(currentUpstreamPort, accFront);
      }
    }

    if (conn.blocking) {
      threadIssues.push(conn);
    }

    fixedAccessoriesLengthMm += accessory.specs.opticalLengthMm;
    nodes.push(makeAccessoryNode("fixed_accessory", accessory, accFront, accRear, conn));
    currentUpstreamPort = accRear;
  }

  return {
    nodes,
    preGapSpacers,
    preGapSpacersLengthMm,
    fixedAccessoriesLengthMm,
    upstreamPort: currentUpstreamPort,
    threadIssues,
    usedCandidateIndices,
    insertedTransitionAdapter,
  };
}

export function solveBackfocusRig(input: SolveBackfocusRigInput): BackfocusRigSolution {
  const portMap = buildPortLookup(input.ports);
  const toleranceMm = input.toleranceMm ?? DEFAULT_TOLERANCE_MM;
  const maxSpacers = input.maxSpacers ?? DEFAULT_MAX_SPACERS;
  const allowReuse = input.allowReuseSameSpacer ?? true;

  const filters = deduplicateFilters(input.filters, input.filter);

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
  const cameraFrontPort = getPortOrThrow(portMap, target.effectiveCameraFrontPortId, `Camera "${input.camera.slug}"`);

  const eligibleSpacers: SpacerCandidate[] = [];
  for (const item of input.spacerLibrary) {
    const frontPort = portMap.get(item.specs.frontPortId);
    const rearPort = portMap.get(item.specs.rearPortId);
    if (frontPort === undefined || rearPort === undefined) {
      continue;
    }
    if (isDisallowedAutoSpacer(item, frontPort, rearPort)) {
      continue;
    }
    eligibleSpacers.push({
      item,
      frontPort,
      rearPort,
      lengthHundredths: Math.round(item.specs.opticalLengthMm * PRECISION_SCALE),
      priceUsd: item.priceUsd ?? 0,
    });
  }

  const basePreGap = buildPreGapTrain(input, otaRearPort, eligibleSpacers, portMap, allowReuse);

  const buildFinalNodes = (
    preGap: PreGapTrainBuild,
    gapSpacers: readonly OpticalAccessoryItem[],
  ): OpticalTrainNode[] => {
    const allNodes: OpticalTrainNode[] = [...preGap.nodes];
    let upstream = preGap.upstreamPort;
    for (const spacer of gapSpacers) {
      const sFront = getPortOrThrow(portMap, spacer.specs.frontPortId, `Spacer "${spacer.slug}"`);
      const sRear = getPortOrThrow(portMap, spacer.specs.rearPortId, `Spacer "${spacer.slug}"`);
      const conn = checkPortConnection(upstream, sFront);
      allNodes.push(makeAccessoryNode("solved_spacer", spacer, sFront, sRear, conn));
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

  const makeBaseResultMeta = () => ({
    target,
    effectiveCameraFrontPort: cameraFrontPort,
    effectiveCameraFrontPortId: target.effectiveCameraFrontPortId,
    cameraFrontPortChangedByTiltRemoval: target.cameraFrontPortChangedByTiltRemoval,
    toleranceMm,
  });

  // Hard block if any fixed optical train junction still has a blocking thread/gender/pitch violation.
  if (basePreGap.threadIssues.length > 0) {
    const allThreadIssues: PortConnectionCheckResult[] = [...basePreGap.threadIssues];
    const nodes = buildFinalNodes(basePreGap, []);
    const camNode = nodes[nodes.length - 1];
    if (camNode?.incomingConnection?.blocking === true) {
      allThreadIssues.push(camNode.incomingConnection);
    }
    const achievedBackfocusMm = roundTo(
      basePreGap.fixedAccessoriesLengthMm + basePreGap.preGapSpacersLengthMm + target.cameraFlangeMm,
      2,
    );
    const requiredSpacerLengthMm =
      target.effectiveTargetMm !== null
        ? roundTo(target.effectiveTargetMm - basePreGap.fixedAccessoriesLengthMm - target.cameraFlangeMm, 2)
        : null;
    const status: SpacerSolverStatus = "thread_blocked";
    return {
      status,
      blockReason: classifyBlockReason(status, allThreadIssues),
      ...makeBaseResultMeta(),
      requiredSpacerLengthMm,
      solvedSpacers: basePreGap.preGapSpacers,
      achievedBackfocusMm,
      residualMm: target.effectiveTargetMm !== null ? roundTo(achievedBackfocusMm - target.effectiveTargetMm, 2) : null,
      shortfallMm:
        target.effectiveTargetMm !== null ? roundTo(target.effectiveTargetMm - achievedBackfocusMm, 2) : null,
      shimRecommendation: buildShimRecommendation(target.isStrict, null, status),
      nodes,
      threadIssues: allThreadIssues,
      bom: buildBomSummary(input, basePreGap.preGapSpacers, filters),
      hints: ["backfocus.hint.fix_blocking_thread_mismatch"],
    };
  }

  // Case 1: Petzval / non-strict / requires_corrector bare OTA — focus is free or corrector needed,
  // still verify or bridge thread connection cleanly.
  if (!target.isStrict || target.effectiveTargetMm === null) {
    const adapterBridge = searchShortestAdapterBridge(
      basePreGap.upstreamPort,
      cameraFrontPort,
      eligibleSpacers,
      portMap,
      4,
      allowReuse,
      basePreGap.usedCandidateIndices,
    );
    if (adapterBridge === null) {
      const directCheck = checkPortConnection(basePreGap.upstreamPort, cameraFrontPort);
      const blockingList = directCheck.blocking ? [directCheck] : [];
      const achieved = roundTo(
        basePreGap.fixedAccessoriesLengthMm + basePreGap.preGapSpacersLengthMm + target.cameraFlangeMm,
        2,
      );
      const status: SpacerSolverStatus = "thread_blocked";
      return {
        status,
        blockReason: classifyBlockReason(status, blockingList),
        ...makeBaseResultMeta(),
        requiredSpacerLengthMm: null,
        solvedSpacers: basePreGap.preGapSpacers,
        achievedBackfocusMm: achieved,
        residualMm: null,
        shortfallMm: null,
        shimRecommendation: buildShimRecommendation(false, null, status),
        nodes: buildFinalNodes(basePreGap, []),
        threadIssues: blockingList,
        bom: buildBomSummary(input, basePreGap.preGapSpacers, filters),
        hints: ["backfocus.hint.add_thread_adapter_for_petzval"],
      };
    }

    const allSolvedSpacers = [...basePreGap.preGapSpacers, ...adapterBridge];
    const gapLen = adapterBridge.reduce((sum, s) => sum + s.specs.opticalLengthMm, 0);
    const achieved = roundTo(
      basePreGap.fixedAccessoriesLengthMm + basePreGap.preGapSpacersLengthMm + gapLen + target.cameraFlangeMm,
      2,
    );
    const nonStrictHints: string[] = [];
    if (target.resolutionReason === "needs_flattener_or_reducer") {
      nonStrictHints.push("backfocus.hint.add_flattener_or_reducer");
    } else if (allSolvedSpacers.length > 0) {
      nonStrictHints.push("backfocus.hint.petzval_adapter_added_for_threads");
    } else {
      nonStrictHints.push("backfocus.hint.petzval_free_focus");
    }
    return {
      status: "petzval_exempt",
      blockReason: null,
      ...makeBaseResultMeta(),
      requiredSpacerLengthMm: null,
      solvedSpacers: allSolvedSpacers,
      achievedBackfocusMm: achieved,
      residualMm: null,
      shortfallMm: null,
      shimRecommendation: buildShimRecommendation(false, null, "petzval_exempt"),
      nodes: buildFinalNodes(basePreGap, adapterBridge),
      threadIssues: [],
      bom: buildBomSummary(input, allSolvedSpacers, filters),
      hints: nonStrictHints,
    };
  }

  // Case 2: Strict backfocus target
  const totalRequiredSpacerLengthMm = roundTo(
    target.effectiveTargetMm - basePreGap.fixedAccessoriesLengthMm - target.cameraFlangeMm,
    2,
  );
  const remainingNeededMm = roundTo(totalRequiredSpacerLengthMm - basePreGap.preGapSpacersLengthMm, 2);

  if (remainingNeededMm < -toleranceMm) {
    const hints: string[] = [];
    if (input.camera.specs.hasRemovableTiltPlate && !target.tiltPlateRemoved) {
      hints.push("backfocus.hint.try_removing_camera_tilt_plate");
    }
    const nodes = buildFinalNodes(basePreGap, []);
    const finalThreadIssues: PortConnectionCheckResult[] = [];
    for (const node of nodes) {
      if (node.incomingConnection?.blocking === true) {
        finalThreadIssues.push(node.incomingConnection);
      }
    }
    const achieved = roundTo(
      basePreGap.fixedAccessoriesLengthMm + basePreGap.preGapSpacersLengthMm + target.cameraFlangeMm,
      2,
    );
    const residualMm = roundTo(achieved - target.effectiveTargetMm, 2);
    const shortfallMm = roundTo(target.effectiveTargetMm - achieved, 2);
    const status: SpacerSolverStatus = "insufficient_backfocus";
    return {
      status,
      blockReason: classifyBlockReason(status, finalThreadIssues),
      ...makeBaseResultMeta(),
      requiredSpacerLengthMm: totalRequiredSpacerLengthMm,
      solvedSpacers: basePreGap.preGapSpacers,
      achievedBackfocusMm: achieved,
      residualMm,
      shortfallMm,
      shimRecommendation: buildShimRecommendation(true, shortfallMm, status),
      nodes,
      threadIssues: finalThreadIssues,
      bom: buildBomSummary(input, basePreGap.preGapSpacers, filters),
      hints,
    };
  }

  // Try solving the final gap with the default shortest pre-gap bridge, and if a pre-gap bridge was inserted
  // before the first fixed accessory (e.g. M48->M42 before ZWO EFW), also evaluate single-piece alternative
  // bridges (e.g. ZWO 16.5mm M48->M42 spacer before EFW) to achieve exact match with fewer pieces!
  interface CandidateFullSolution {
    readonly preGap: PreGapTrainBuild;
    readonly gapSpacers: readonly OpticalAccessoryItem[];
    readonly totalSpacerLengthMm: number;
    readonly count: number;
    readonly absResidualMm: number;
    readonly priceUsd: number;
    readonly slugKey: string;
  }

  const evaluateAttempt = (preGap: PreGapTrainBuild): CandidateFullSolution | null => {
    const neededAfterPre = roundTo(totalRequiredSpacerLengthMm - preGap.preGapSpacersLengthMm, 2);
    if (neededAfterPre < -toleranceMm) {
      return null;
    }
    const remainingBudget = Math.max(0, maxSpacers - preGap.preGapSpacers.length);
    const solved = searchOptimalSpacerStack(
      preGap.upstreamPort,
      cameraFrontPort,
      neededAfterPre,
      toleranceMm,
      eligibleSpacers,
      portMap,
      remainingBudget,
      allowReuse,
      preGap.usedCandidateIndices,
    );
    if (solved === null) {
      return null;
    }
    const combinedSpacers = [...preGap.preGapSpacers, ...solved.items];
    const totalSpacerLengthMm = roundTo(
      combinedSpacers.reduce((sum, s) => sum + s.specs.opticalLengthMm, 0),
      2,
    );
    const absResidualMm = Math.abs(totalSpacerLengthMm - totalRequiredSpacerLengthMm);
    const priceUsd = combinedSpacers.reduce((sum, s) => sum + (s.priceUsd ?? 0), 0);
    return {
      preGap,
      gapSpacers: solved.items,
      totalSpacerLengthMm,
      count: combinedSpacers.length,
      absResidualMm,
      priceUsd,
      slugKey: combinedSpacers.map((s) => s.slug).join("|"),
    };
  };

  let bestAttempt = evaluateAttempt(basePreGap);

  const firstFixed = (input.fixedAccessories ?? [])[0];
  if (
    firstFixed !== undefined &&
    basePreGap.preGapSpacers.length > 0 &&
    (bestAttempt === null || bestAttempt.absResidualMm > EXACT_MATCH_EPSILON_MM || bestAttempt.count > 2)
  ) {
    const upstreamBeforeFirst =
      input.reducerOrFlattener !== undefined && input.reducerOrFlattener !== null
        ? getPortOrThrow(
            portMap,
            input.reducerOrFlattener.specs.rearPortId,
            `Reducer "${input.reducerOrFlattener.slug}"`,
          )
        : otaRearPort;
    const firstFront = getPortOrThrow(portMap, firstFixed.specs.frontPortId, `Accessory "${firstFixed.slug}"`);

    for (const cand of eligibleSpacers) {
      if (cand.item.specs.opticalLengthMm > totalRequiredSpacerLengthMm + toleranceMm) {
        continue;
      }
      if (
        checkPortConnection(upstreamBeforeFirst, cand.frontPort).compatible &&
        checkPortConnection(cand.rearPort, firstFront).compatible
      ) {
        const altPreGap = buildPreGapTrain(input, otaRearPort, eligibleSpacers, portMap, allowReuse, [cand.item]);
        if (altPreGap.threadIssues.length > 0) {
          continue;
        }
        const altAttempt = evaluateAttempt(altPreGap);
        if (altAttempt !== null && (bestAttempt === null || compareSolutions(altAttempt, bestAttempt) < 0)) {
          bestAttempt = altAttempt;
        }
      }
    }
  }

  if (bestAttempt === null) {
    const directCheck = checkPortConnection(basePreGap.upstreamPort, cameraFrontPort);
    const canBridgeThreads =
      searchShortestAdapterBridge(
        basePreGap.upstreamPort,
        cameraFrontPort,
        eligibleSpacers,
        portMap,
        Math.min(4, maxSpacers),
        allowReuse,
        basePreGap.usedCandidateIndices,
      ) !== null;
    const status: SpacerSolverStatus = canBridgeThreads ? "no_solution_within_tolerance" : "thread_blocked";
    const finalThreadIssues = !canBridgeThreads && directCheck.blocking ? [directCheck] : [];
    const achieved = roundTo(
      basePreGap.fixedAccessoriesLengthMm + basePreGap.preGapSpacersLengthMm + target.cameraFlangeMm,
      2,
    );
    const residualMm = roundTo(achieved - target.effectiveTargetMm, 2);
    const shortfallMm = roundTo(target.effectiveTargetMm - achieved, 2);

    return {
      status,
      blockReason: classifyBlockReason(status, finalThreadIssues),
      ...makeBaseResultMeta(),
      requiredSpacerLengthMm: totalRequiredSpacerLengthMm,
      solvedSpacers: basePreGap.preGapSpacers,
      achievedBackfocusMm: achieved,
      residualMm,
      shortfallMm,
      shimRecommendation: buildShimRecommendation(true, shortfallMm, status),
      nodes: buildFinalNodes(basePreGap, []),
      threadIssues: finalThreadIssues,
      bom: buildBomSummary(input, basePreGap.preGapSpacers, filters),
      hints: [
        status === "thread_blocked"
          ? "backfocus.hint.missing_thread_adapter_in_library"
          : "backfocus.hint.expand_spacer_library_or_tolerance",
      ],
    };
  }

  const allSolvedSpacers = [...bestAttempt.preGap.preGapSpacers, ...bestAttempt.gapSpacers];
  const achievedBackfocusMm = roundTo(
    bestAttempt.preGap.fixedAccessoriesLengthMm + bestAttempt.totalSpacerLengthMm + target.cameraFlangeMm,
    2,
  );
  const residualMm = roundTo(achievedBackfocusMm - target.effectiveTargetMm, 2);
  const shortfallMm = roundTo(target.effectiveTargetMm - achievedBackfocusMm, 2);
  const status: SpacerSolverStatus =
    Math.abs(residualMm) <= EXACT_MATCH_EPSILON_MM ? "solved_exact" : "solved_within_tolerance";
  const shimRecommendation = buildShimRecommendation(true, shortfallMm, status);

  const hints: string[] = [];
  if (bestAttempt.preGap.insertedTransitionAdapter) {
    hints.push("backfocus.hint.auto_inserted_transition_adapter");
  }
  if (shimRecommendation.action === "add_shim") {
    hints.push("backfocus.hint.use_fine_tuning_shim");
  }

  return {
    status,
    blockReason: null,
    ...makeBaseResultMeta(),
    requiredSpacerLengthMm: totalRequiredSpacerLengthMm,
    solvedSpacers: allSolvedSpacers,
    achievedBackfocusMm,
    residualMm,
    shortfallMm,
    shimRecommendation,
    nodes: buildFinalNodes(bestAttempt.preGap, bestAttempt.gapSpacers),
    threadIssues: [],
    bom: buildBomSummary(input, allSolvedSpacers, filters),
    hints,
  };
}
