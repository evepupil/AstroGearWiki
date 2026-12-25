"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangleIcon,
  ArrowUpRightIcon,
  CheckCircle2Icon,
  CheckIcon,
  ClipboardCopyIcon,
  DownloadIcon,
  FileTextIcon,
  RotateCcwIcon,
  Share2Icon,
  SlidersHorizontalIcon,
  WrenchIcon,
  XCircleIcon,
  XIcon,
} from "lucide-react";
import {
  DEFAULT_RIG_BUILDER_STATE,
  calculateFilterBackfocusOffsetMm,
  calculateOpticalFov,
  decodeRigShareParams,
  encodeRigShareParams,
  evaluateMountPayload,
  exportRigBuilderMarkdown,
  solveBackfocusRig,
  type RigBuilderShareState,
  type SlugAllowlist,
} from "@astrogear/astro-core/clean";
import { isLegacyOrClosed } from "@astrogear/catalog/runtime";
import { OpticalTrainSvg } from "@/components/optics/OpticalTrainSvg";
import { PayloadMeter } from "@/components/optics/PayloadMeter";
import { exportRigToPng } from "@/components/optics/rig-png-export";
import { useSitePreferences } from "@/components/shell/SitePreferencesProvider";
import {
  Badge,
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
  Separator,
  Slider,
  StatusPill,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
  cn,
} from "@/components/ui";
import {
  computeRigBudgetDisplay,
  formatItemReferencePrice,
  formatMillimetersExact,
  formatWeightValue,
} from "@/lib/format";
import { localizePath } from "@/lib/routes";
import type {
  CameraItem,
  CatalogItem,
  EquipmentCategory,
  FilterItem,
  InterfacePort,
  Locale,
  MountItem,
  OpticalAccessoryItem,
  OpticalRuleOverride,
  OtaItem,
} from "@/lib/types";
import { RIG_BUILDER_PRESETS } from "./presets";
import type { RigBuilderLabels } from "./rig-labels";

const NONE_VALUE = "__none__";
const INITIAL_RIG_STATE: RigBuilderShareState = RIG_BUILDER_PRESETS[0]?.state ?? DEFAULT_RIG_BUILDER_STATE;

const urlSearchListeners = new Set<() => void>();

function notifyUrlSearchListeners(): void {
  for (const listener of urlSearchListeners) {
    listener();
  }
}

function subscribeUrlSearch(listener: () => void): () => void {
  urlSearchListeners.add(listener);
  if (typeof window === "undefined") {
    return () => {
      urlSearchListeners.delete(listener);
    };
  }
  window.addEventListener("popstate", listener);
  return () => {
    urlSearchListeners.delete(listener);
    window.removeEventListener("popstate", listener);
  };
}

function getClientUrlSearch(): string {
  return typeof window !== "undefined" ? window.location.search : "";
}

function getServerUrlSearch(): string {
  return "";
}

const GEAR_SEGMENT_MAP: Readonly<Record<EquipmentCategory, string>> = {
  smart_telescope: "smart-telescopes",
  ota: "telescopes",
  mount: "mounts",
  camera: "cameras",
  optical_accessory: "accessories",
  filter: "filters",
};

function buildInternalGearHref(locale: Locale, category: EquipmentCategory, slug: string): string {
  return localizePath(locale, `/gear/${GEAR_SEGMENT_MAP[category]}/${slug}`);
}

export interface RigBuilderClientProps {
  readonly locale: Locale;
  readonly mounts: readonly MountItem[];
  readonly otas: readonly OtaItem[];
  readonly cameras: readonly CameraItem[];
  readonly accessories: readonly OpticalAccessoryItem[];
  readonly filters: readonly FilterItem[];
  readonly interfacePorts: readonly InterfacePort[];
  readonly ruleOverrides: readonly OpticalRuleOverride[];
  readonly labels: RigBuilderLabels;
}

function isSameRigState(a: RigBuilderShareState, b: RigBuilderShareState): boolean {
  return (
    a.otaSlug === b.otaSlug &&
    a.mountSlug === b.mountSlug &&
    a.cameraSlug === b.cameraSlug &&
    (a.reducerSlug ?? "") === (b.reducerSlug ?? "") &&
    a.removeTiltPlate === b.removeTiltPlate &&
    a.useCounterweight === b.useCounterweight &&
    a.counterweightKg === b.counterweightKg &&
    a.extraPayloadKg === b.extraPayloadKg &&
    a.accessorySlugs.join(",") === b.accessorySlugs.join(",") &&
    a.filterSlugs.join(",") === b.filterSlugs.join(",")
  );
}

export function RigBuilderClient({
  locale,
  mounts,
  otas,
  cameras,
  accessories,
  filters,
  interfacePorts,
  ruleOverrides,
  labels,
}: RigBuilderClientProps) {
  const { unitSystem, region } = useSitePreferences();

  const urlSearch = React.useSyncExternalStore(subscribeUrlSearch, getClientUrlSearch, getServerUrlSearch);
  const [showLegacyGear, setShowLegacyGear] = React.useState(false);
  const [dismissedRecoverySearch, setDismissedRecoverySearch] = React.useState<string | null>(null);
  const [feedbackToast, setFeedbackToast] = React.useState<{
    readonly kind: "ok" | "error";
    readonly text: string;
  } | null>(null);
  const [copiedAction, setCopiedAction] = React.useState<"share" | "markdown" | null>(null);
  const [exportingPng, setExportingPng] = React.useState(false);

  // Fast lookup maps
  const lookups = React.useMemo(() => {
    const mountMap = new Map(mounts.map((m) => [m.slug, m]));
    const otaMap = new Map(otas.map((o) => [o.slug, o]));
    const cameraMap = new Map(cameras.map((c) => [c.slug, c]));
    const accMap = new Map(accessories.map((a) => [a.slug, a]));
    const filterMap = new Map(filters.map((f) => [f.slug, f]));
    const portMap = new Map(interfacePorts.map((p) => [p.id, p]));
    const allBySlug = new Map<string, CatalogItem>();
    for (const item of [...mounts, ...otas, ...cameras, ...accessories, ...filters]) {
      allBySlug.set(item.slug, item);
    }
    const allowlist: SlugAllowlist = {
      mounts: new Set(mountMap.keys()),
      otas: new Set(otaMap.keys()),
      cameras: new Set(cameraMap.keys()),
      accessories: new Set(accMap.keys()),
      filters: new Set(filterMap.keys()),
    };
    return { mountMap, otaMap, cameraMap, accMap, filterMap, portMap, allBySlug, allowlist };
  }, [accessories, cameras, filters, interfacePorts, mounts, otas]);

  const decodedUrl = React.useMemo(() => {
    if (urlSearch.length <= 1) {
      return {
        state: INITIAL_RIG_STATE,
        recoveredFromInvalidInput: false,
        issues: [] as readonly string[],
      };
    }
    return decodeRigShareParams(urlSearch, lookups.allowlist);
  }, [lookups.allowlist, urlSearch]);

  const state = decodedUrl.state;
  const recoveryNotice =
    decodedUrl.recoveredFromInvalidInput && dismissedRecoverySearch !== urlSearch
      ? labels.errorRecoveredFallback
      : null;

  const setState = React.useCallback(
    (updater: RigBuilderShareState | ((prev: RigBuilderShareState) => RigBuilderShareState)) => {
      if (typeof window === "undefined") {
        return;
      }
      const currentDecoded =
        window.location.search.length > 1
          ? decodeRigShareParams(window.location.search, lookups.allowlist).state
          : INITIAL_RIG_STATE;
      const nextState = typeof updater === "function" ? updater(currentDecoded) : updater;
      const encoded = encodeRigShareParams(nextState);
      const nextUrl = `${window.location.pathname}?${encoded}`;
      if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
        window.history.replaceState(null, "", nextUrl);
      }
      notifyUrlSearchListeners();
    },
    [lookups.allowlist],
  );

  const hasSelectedArchivedGear = React.useMemo(() => {
    const m = lookups.mountMap.get(state.mountSlug);
    const o = lookups.otaMap.get(state.otaSlug);
    return (
      (m !== undefined && (isLegacyOrClosed(m.lifecycleStatus) || m.lifecycleStatus === "discontinued")) ||
      (o !== undefined && (isLegacyOrClosed(o.lifecycleStatus) || o.lifecycleStatus === "discontinued"))
    );
  }, [lookups.mountMap, lookups.otaMap, state.mountSlug, state.otaSlug]);

  const effectiveShowLegacyGear = showLegacyGear || hasSelectedArchivedGear;

  // Categorized accessory lists for left-column dropdowns
  const accessoryGroups = React.useMemo(() => {
    const reducers = accessories.filter((a) => a.specs.accessoryType === "reducer_flattener");
    const oags = accessories.filter((a) => a.specs.accessoryType === "oag");
    const filterWheels = accessories.filter(
      (a) => a.specs.accessoryType === "filter_wheel" || a.specs.accessoryType === "filter_drawer",
    );
    const testAdapters = accessories.filter(
      (a) =>
        a.slug === "baader-vintage-m42x1-adapter-trap" ||
        a.specs.accessoryType === "rotator" ||
        (a.specs.accessoryType === "adapter" && !a.specs.isSpacerLibraryItem) ||
        a.slug === "baader-m48-to-m42-adapter" ||
        a.slug === "baader-m54-to-m48-adapter" ||
        a.slug === "baader-m68-to-m54-adapter",
    );
    // Keep the M42x1.0 pitch trap prominently first for quick verification
    testAdapters.sort((a, b) => {
      if (a.slug === "baader-vintage-m42x1-adapter-trap") return -1;
      if (b.slug === "baader-vintage-m42x1-adapter-trap") return 1;
      return a.name.localeCompare(b.name);
    });
    return { reducers, oags, filterWheels, testAdapters };
  }, [accessories]);

  // Visible mounts / OTAs honoring archived-legacy toggle
  const visibleMounts = React.useMemo(() => {
    return mounts.filter((m) => {
      if (m.slug === state.mountSlug) {
        return true;
      }
      if (effectiveShowLegacyGear) {
        return true;
      }
      return m.lifecycleStatus === "active";
    });
  }, [effectiveShowLegacyGear, mounts, state.mountSlug]);

  const visibleOtas = React.useMemo(() => {
    return otas.filter((o) => {
      if (o.slug === state.otaSlug) {
        return true;
      }
      if (effectiveShowLegacyGear) {
        return true;
      }
      return o.lifecycleStatus === "active";
    });
  }, [effectiveShowLegacyGear, otas, state.otaSlug]);

  // Resolve current catalog objects safely
  const selectedMount = lookups.mountMap.get(state.mountSlug) ?? mounts[0];
  const selectedOta = lookups.otaMap.get(state.otaSlug) ?? otas[0];
  const selectedCamera = lookups.cameraMap.get(state.cameraSlug) ?? cameras[0];
  const selectedReducer = state.reducerSlug !== undefined ? (lookups.accMap.get(state.reducerSlug) ?? null) : null;

  // Split state.accessorySlugs into OAG / Filter Wheel-Drawer / Test Adapter
  const selectedOagSlug = React.useMemo(() => {
    return state.accessorySlugs.find((slug) => lookups.accMap.get(slug)?.specs.accessoryType === "oag") ?? NONE_VALUE;
  }, [lookups.accMap, state.accessorySlugs]);

  const selectedWheelSlug = React.useMemo(() => {
    return (
      state.accessorySlugs.find((slug) => {
        const t = lookups.accMap.get(slug)?.specs.accessoryType;
        return t === "filter_wheel" || t === "filter_drawer";
      }) ?? NONE_VALUE
    );
  }, [lookups.accMap, state.accessorySlugs]);

  const selectedTestAdapterSlug = React.useMemo(() => {
    return (
      state.accessorySlugs.find((slug) => {
        const t = lookups.accMap.get(slug)?.specs.accessoryType;
        return t !== "oag" && t !== "filter_wheel" && t !== "filter_drawer";
      }) ?? NONE_VALUE
    );
  }, [lookups.accMap, state.accessorySlugs]);

  const selectedFilterSlug = state.filterSlugs[0] ?? NONE_VALUE;

  const updateInlineAccessories = React.useCallback(
    (nextOag: string, nextWheel: string, nextAdapter: string) => {
      const nextList: string[] = [];
      if (nextOag !== NONE_VALUE) nextList.push(nextOag);
      if (nextWheel !== NONE_VALUE) nextList.push(nextWheel);
      if (nextAdapter !== NONE_VALUE) nextList.push(nextAdapter);
      setState((prev) => ({
        ...prev,
        accessorySlugs: nextList,
      }));
    },
    [setState],
  );

  const compatibleAndOtherReducers = React.useMemo(() => {
    if (selectedOta === undefined) {
      return { compatible: [] as OpticalAccessoryItem[], other: accessoryGroups.reducers };
    }
    const compatible: OpticalAccessoryItem[] = [];
    const other: OpticalAccessoryItem[] = [];
    for (const red of accessoryGroups.reducers) {
      const isCompat =
        selectedOta.specs.conditionalReducerSlugs.includes(red.slug) ||
        red.specs.compatibleOtaSlugs.includes(selectedOta.slug);
      if (isCompat) {
        compatible.push(red);
      } else {
        other.push(red);
      }
    }
    return { compatible, other };
  }, [accessoryGroups.reducers, selectedOta]);

  // Resolve fixed accessories & filter objects
  const selectedFixedAccessories = React.useMemo(() => {
    const result: OpticalAccessoryItem[] = [];
    for (const slug of state.accessorySlugs) {
      const item = lookups.accMap.get(slug);
      if (item !== undefined) {
        result.push(item);
      }
    }
    return result;
  }, [lookups.accMap, state.accessorySlugs]);

  const selectedFilters = React.useMemo(() => {
    const result: FilterItem[] = [];
    for (const slug of state.filterSlugs) {
      const item = lookups.filterMap.get(slug);
      if (item !== undefined) {
        result.push(item);
      }
    }
    return result;
  }, [lookups.filterMap, state.filterSlugs]);

  // Run astro-core pure optical & mechanical engines (0ms synchronous)
  const solution = React.useMemo(() => {
    if (selectedOta === undefined || selectedCamera === undefined) {
      return null;
    }
    return solveBackfocusRig({
      ota: selectedOta,
      camera: selectedCamera,
      mount: selectedMount ?? null,
      reducerOrFlattener: selectedReducer,
      fixedAccessories: selectedFixedAccessories,
      filters: selectedFilters,
      removeTiltPlate: state.removeTiltPlate,
      spacerLibrary: accessories,
      ports: lookups.portMap,
      ruleOverrides,
      extraPayloadKg: state.extraPayloadKg,
    });
  }, [
    accessories,
    lookups.portMap,
    ruleOverrides,
    selectedCamera,
    selectedFilters,
    selectedFixedAccessories,
    selectedMount,
    selectedOta,
    selectedReducer,
    state.extraPayloadKg,
    state.removeTiltPlate,
  ]);

  const mountEvaluation = React.useMemo(() => {
    if (selectedMount === undefined || selectedOta === undefined || solution === null) {
      return null;
    }
    const effectiveFocalMm =
      selectedReducer?.specs.magnificationFactor != null
        ? selectedOta.specs.focalLengthMm * selectedReducer.specs.magnificationFactor
        : selectedOta.specs.focalLengthMm;

    return evaluateMountPayload({
      mount: selectedMount,
      payloadKg: solution.bom.imagingPayloadKg,
      useCounterweight: state.useCounterweight,
      counterweightKg: state.counterweightKg,
      tubeLengthMm: selectedOta.specs.tubeLengthMm,
      focalLengthMm: effectiveFocalMm,
    });
  }, [selectedMount, selectedOta, selectedReducer, solution, state.counterweightKg, state.useCounterweight]);

  const opticalResult = React.useMemo(() => {
    if (selectedOta === undefined || selectedCamera === undefined) {
      return null;
    }
    return calculateOpticalFov({
      ota: selectedOta,
      camera: selectedCamera,
      reducerOrBarlow: selectedReducer,
    });
  }, [selectedCamera, selectedOta, selectedReducer]);

  const showToast = React.useCallback((kind: "ok" | "error", text: string) => {
    setFeedbackToast({ kind, text });
    window.setTimeout(() => {
      setFeedbackToast((current) => (current?.text === text ? null : current));
    }, 3200);
  }, []);

  const handleCopyShareLink = React.useCallback(async () => {
    if (typeof window === "undefined") {
      return;
    }
    const shareUrl = `${window.location.origin}${window.location.pathname}?${encodeRigShareParams(state)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedAction("share");
      showToast("ok", labels.shareLinkCopied);
      window.setTimeout(() => setCopiedAction((curr) => (curr === "share" ? null : curr)), 2000);
    } catch {
      showToast("error", labels.errorExportFailed);
    }
  }, [labels.errorExportFailed, labels.shareLinkCopied, showToast, state]);

  const handleCopyMarkdown = React.useCallback(async () => {
    if (solution === null || selectedMount === undefined) {
      return;
    }
    const markdown = exportRigBuilderMarkdown({
      mountName: selectedMount.name,
      backfocus: solution,
      mountEvaluation,
      opticalResult,
    });
    try {
      await navigator.clipboard.writeText(markdown);
      setCopiedAction("markdown");
      showToast("ok", labels.markdownCopied);
      window.setTimeout(() => setCopiedAction((curr) => (curr === "markdown" ? null : curr)), 2000);
    } catch {
      showToast("error", labels.errorExportFailed);
    }
  }, [
    labels.errorExportFailed,
    labels.markdownCopied,
    mountEvaluation,
    opticalResult,
    selectedMount,
    showToast,
    solution,
  ]);

  const handleExportPng = React.useCallback(async () => {
    if (
      solution === null ||
      mountEvaluation === null ||
      selectedMount === undefined ||
      selectedOta === undefined ||
      selectedCamera === undefined
    ) {
      return;
    }
    setExportingPng(true);
    try {
      await exportRigToPng({
        locale,
        unitSystem,
        region,
        mount: selectedMount,
        ota: selectedOta,
        camera: selectedCamera,
        evaluation: mountEvaluation,
        solution,
        labels: {
          title: labels.pageTitle,
          payloadHeading: labels.payloadMeter.heading,
          backfocusHeading: labels.opticalTrain.heading,
          spacerHeading: labels.spacerSolutionHeading,
          bomHeading: labels.bomHeading,
          totalWeight: labels.bomTotalWeight,
          imagingPayload: labels.bomImagingPayload,
          estimatedTotal: labels.bomTotalPrice,
          watermark: "astrogearwiki.com/rig-builder",
          petzvalExempt: labels.opticalTrain.petzvalExemptTitle,
          solverStatusLabel: labels.opticalTrain.solverStatusLabels[solution.status],
          payloadStatusLabel: labels.payloadMeter.statusLabels[mountEvaluation.status],
        },
      });
      showToast("ok", labels.pngExported);
    } catch {
      showToast("error", labels.errorExportFailed);
    } finally {
      setExportingPng(false);
    }
  }, [
    labels,
    locale,
    mountEvaluation,
    region,
    selectedCamera,
    selectedMount,
    selectedOta,
    showToast,
    solution,
    unitSystem,
  ]);

  const handleOtaChange = React.useCallback(
    (nextOtaSlug: string) => {
      const nextOta = lookups.otaMap.get(nextOtaSlug);
      setState((prev) => {
        const keepReducer =
          prev.reducerSlug !== undefined &&
          nextOta !== undefined &&
          (nextOta.specs.conditionalReducerSlugs.includes(prev.reducerSlug) ||
            lookups.accMap.get(prev.reducerSlug)?.specs.compatibleOtaSlugs.includes(nextOtaSlug) === true);

        const nextState: RigBuilderShareState = {
          otaSlug: nextOtaSlug,
          mountSlug: prev.mountSlug,
          cameraSlug: prev.cameraSlug,
          ...(keepReducer && prev.reducerSlug !== undefined ? { reducerSlug: prev.reducerSlug } : {}),
          accessorySlugs: prev.accessorySlugs,
          filterSlugs: prev.filterSlugs,
          removeTiltPlate: prev.removeTiltPlate,
          useCounterweight: prev.useCounterweight,
          counterweightKg: prev.counterweightKg,
          extraPayloadKg: prev.extraPayloadKg,
        };
        return nextState;
      });
    },
    [lookups.accMap, lookups.otaMap, setState],
  );

  const handleCameraChange = React.useCallback(
    (nextCameraSlug: string) => {
      const nextCam = lookups.cameraMap.get(nextCameraSlug);
      setState((prev) => ({
        ...prev,
        cameraSlug: nextCameraSlug,
        removeTiltPlate: nextCam?.specs.hasRemovableTiltPlate === true ? prev.removeTiltPlate : false,
      }));
    },
    [lookups.cameraMap, setState],
  );

  if (
    selectedMount === undefined ||
    selectedOta === undefined ||
    selectedCamera === undefined ||
    solution === null ||
    mountEvaluation === null
  ) {
    return null;
  }

  const cameraSupportsTiltRemoval =
    selectedCamera.specs.hasRemovableTiltPlate && selectedCamera.specs.flangeWithoutTiltMm !== null;

  const fovLinkParams = new URLSearchParams({
    m: "c",
    o: selectedOta.slug,
    c: selectedCamera.slug,
  });
  if (selectedReducer !== null) {
    fovLinkParams.set("rd", selectedReducer.slug);
  }
  const fovHref = `${localizePath(locale, "/fov-simulator")}?${fovLinkParams.toString()}`;

  const totalBudget = computeRigBudgetDisplay(solution.bom.items, region, locale);

  const roleDisplayMap: Readonly<Record<string, string>> = {
    mount: labels.bomRoleMount,
    ota: labels.opticalTrain.roleLabels.ota,
    reducer_flattener: labels.opticalTrain.roleLabels.reducer_flattener,
    fixed_accessory: labels.opticalTrain.roleLabels.fixed_accessory,
    solved_spacer: labels.opticalTrain.roleLabels.solved_spacer,
    filter: labels.bomRoleFilter,
    camera: labels.opticalTrain.roleLabels.camera,
  };

  return (
    <div className="space-y-4">
      {/* URL Parameter Recovery Light Banner */}
      {recoveryNotice !== null ? (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-lg border border-dashed border-status-caution-stroke bg-status-caution-bg px-4 py-2.5 text-sm text-status-caution-fg"
        >
          <div className="flex items-center gap-2">
            <AlertTriangleIcon className="size-4 shrink-0" aria-hidden="true" />
            <span>{recoveryNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setDismissedRecoverySearch(urlSearch)}
            aria-label={labels.dismiss}
            className="rounded-full p-1 hover:bg-card/40"
          >
            <XIcon className="size-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {/* Feedback Toast Banner */}
      {feedbackToast !== null ? (
        <div
          role="status"
          aria-live="polite"
          className={cn(
            "flex items-center justify-between gap-3 rounded-lg border px-4 py-2.5 text-sm font-medium",
            feedbackToast.kind === "ok"
              ? "border-status-safe-stroke bg-status-safe-bg text-status-safe-fg"
              : "border-status-danger-stroke bg-status-danger-bg text-status-danger-fg",
          )}
        >
          <div className="flex items-center gap-2">
            {feedbackToast.kind === "ok" ? (
              <CheckCircle2Icon className="size-4 shrink-0" aria-hidden="true" />
            ) : (
              <XCircleIcon className="size-4 shrink-0" aria-hidden="true" />
            )}
            <span>{feedbackToast.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedbackToast(null)}
            aria-label={labels.dismiss}
            className="rounded-full p-1 hover:bg-card/40"
          >
            <XIcon className="size-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {/* Quick Preset Capsules Strip */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          {labels.presetsHeading}:
        </span>
        {RIG_BUILDER_PRESETS.map((preset) => {
          const isActive = isSameRigState(state, preset.state);
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                setDismissedRecoverySearch(null);
                setState(preset.state);
              }}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                isActive
                  ? "border-primary bg-primary text-primary-foreground shadow-pill"
                  : "border-input bg-card text-foreground hover:border-foreground/50 hover:bg-secondary/60",
              )}
            >
              <span>{preset.labelByLocale[locale]}</span>
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 font-mono text-[11px] leading-none tabular-nums",
                  isActive ? "bg-primary-foreground/15 text-primary-foreground" : "bg-secondary text-muted-foreground",
                )}
              >
                {preset.badge}
              </span>
            </button>
          );
        })}
      </div>

      {/* Main Responsive Two-Column Workbench (Mobile: Results First, Desktop >=1024px: 380px Left + Results Right) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[380px_minmax(0,1fr)] lg:items-start">
        {/* LEFT CONTROL PANEL (order-2 on mobile, natural full-height flow on desktop so zero text is ever clipped) */}
        <Card variant="workbench" className="order-2 lg:order-1">
          <CardHeader className="flex-row items-center justify-between gap-2 py-3.5">
            <div className="flex items-center gap-2">
              <SlidersHorizontalIcon className="size-4 text-muted-foreground" aria-hidden="true" />
              <CardTitle className="text-base leading-snug font-semibold">{labels.controlsHeading}</CardTitle>
            </div>
            <Button
              variant="ghost"
              size="xs"
              onClick={() => {
                setDismissedRecoverySearch(null);
                setState(INITIAL_RIG_STATE);
              }}
            >
              <RotateCcwIcon className="size-3.5" aria-hidden="true" />
              <span>{labels.resetDefaults}</span>
            </Button>
          </CardHeader>

          <CardContent className="space-y-5 p-4 pb-6">
            {/* Section 1: Mount & Counterweight */}
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  {labels.sectionMount}
                </h2>
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground">
                  <Switch
                    size="sm"
                    checked={effectiveShowLegacyGear}
                    onCheckedChange={setShowLegacyGear}
                    aria-label={labels.includeLegacyToggle}
                  />
                  <span>{labels.includeLegacyToggle}</span>
                </label>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="rig-mount-select" className="text-xs font-medium text-foreground">
                  {labels.mountLabel}
                </label>
                <Select
                  value={state.mountSlug}
                  onValueChange={(nextSlug) => {
                    const nextMount = lookups.mountMap.get(nextSlug);
                    setState((prev) => ({
                      ...prev,
                      mountSlug: nextSlug,
                      useCounterweight: nextMount?.specs.driveType === "harmonic" ? prev.useCounterweight : false,
                      counterweightKg: nextMount?.specs.driveType === "harmonic" ? prev.counterweightKg : 0,
                    }));
                  }}
                >
                  <SelectTrigger id="rig-mount-select" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {visibleMounts.map((mount) => {
                      const isArchived =
                        isLegacyOrClosed(mount.lifecycleStatus) || mount.lifecycleStatus === "discontinued";
                      const noCw = mount.specs.harmonicNoCwKg;
                      const withCw = mount.specs.harmonicWithCwKg;
                      const rated = mount.specs.ratedPayloadKg;
                      const limitHint =
                        mount.specs.driveType === "harmonic" && noCw != null
                          ? `${formatWeightValue(noCw, unitSystem, 0)}/${formatWeightValue(withCw ?? noCw, unitSystem, 0)}`
                          : rated != null
                            ? formatWeightValue(rated, unitSystem, 0)
                            : "";
                      return (
                        <SelectItem key={mount.slug} value={mount.slug}>
                          <span>
                            {mount.name}
                            {limitHint !== "" ? ` (${limitHint})` : ""}
                            {isArchived ? " [Legacy]" : ""}
                          </span>
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              </div>

              {selectedMount.specs.driveType === "harmonic" ? (
                <div className="space-y-2.5 rounded-lg border border-border bg-secondary/40 p-3">
                  <label className="flex cursor-pointer items-center justify-between gap-2 text-xs font-medium text-foreground">
                    <span>{labels.counterweightToggle}</span>
                    <Switch
                      checked={state.useCounterweight}
                      onCheckedChange={(checked) => {
                        setState((prev) => ({
                          ...prev,
                          useCounterweight: checked,
                          counterweightKg: checked ? (prev.counterweightKg > 0 ? prev.counterweightKg : 5) : 0,
                        }));
                      }}
                    />
                  </label>

                  {state.useCounterweight ? (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <label htmlFor="rig-cw-mass">{labels.counterweightMassLabel} (kg)</label>
                        {selectedMount.specs.maxCounterweightKg != null ? (
                          <span className="font-mono tabular-nums">
                            {labels.maxCwHint}:{" "}
                            {formatWeightValue(selectedMount.specs.maxCounterweightKg, unitSystem, 1)}
                          </span>
                        ) : null}
                      </div>
                      <Input
                        id="rig-cw-mass"
                        type="number"
                        min={0}
                        max={30}
                        step={0.5}
                        value={state.counterweightKg}
                        aria-invalid={
                          selectedMount.specs.maxCounterweightKg != null &&
                          state.counterweightKg > selectedMount.specs.maxCounterweightKg
                        }
                        onChange={(event) => {
                          const parsed = Number(event.target.value);
                          setState((prev) => ({
                            ...prev,
                            counterweightKg: Number.isFinite(parsed) && parsed >= 0 ? Math.min(100, parsed) : 0,
                          }));
                        }}
                      />
                    </div>
                  ) : null}
                </div>
              ) : null}
            </section>

            <Separator />

            {/* Section 2: Telescope & Reducer */}
            <section className="space-y-3">
              <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                {labels.sectionOptics}
              </h2>

              <div className="space-y-1.5">
                <label htmlFor="rig-ota-select" className="text-xs font-medium text-foreground">
                  {labels.otaLabel}
                </label>
                <Select value={state.otaSlug} onValueChange={handleOtaChange}>
                  <SelectTrigger id="rig-ota-select" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {visibleOtas.map((ota) => (
                      <SelectItem key={ota.slug} value={ota.slug}>
                        <span>
                          {ota.name} ({ota.specs.apertureMm}mm f/{ota.specs.focalRatio.toFixed(1)})
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="rig-reducer-select" className="text-xs font-medium text-foreground">
                  {labels.reducerLabel}
                </label>
                <Select
                  value={state.reducerSlug ?? NONE_VALUE}
                  onValueChange={(nextVal) => {
                    setState((prev) => {
                      const nextState: RigBuilderShareState = {
                        otaSlug: prev.otaSlug,
                        mountSlug: prev.mountSlug,
                        cameraSlug: prev.cameraSlug,
                        ...(nextVal !== NONE_VALUE ? { reducerSlug: nextVal } : {}),
                        accessorySlugs: prev.accessorySlugs,
                        filterSlugs: prev.filterSlugs,
                        removeTiltPlate: prev.removeTiltPlate,
                        useCounterweight: prev.useCounterweight,
                        counterweightKg: prev.counterweightKg,
                        extraPayloadKg: prev.extraPayloadKg,
                      };
                      return nextState;
                    });
                  }}
                >
                  <SelectTrigger id="rig-reducer-select" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE_VALUE}>{labels.noReducer}</SelectItem>
                    {compatibleAndOtherReducers.compatible.length > 0 ? (
                      <>
                        <SelectSeparator />
                        <SelectGroup>
                          <SelectLabel>{labels.compatibleReducersGroup}</SelectLabel>
                          {compatibleAndOtherReducers.compatible.map((red) => (
                            <SelectItem key={red.slug} value={red.slug}>
                              {red.name}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </>
                    ) : null}
                    {compatibleAndOtherReducers.other.length > 0 ? (
                      <>
                        <SelectSeparator />
                        <SelectGroup>
                          <SelectLabel>{labels.otherReducersGroup}</SelectLabel>
                          {compatibleAndOtherReducers.other.map((red) => (
                            <SelectItem key={red.slug} value={red.slug}>
                              {red.name}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </>
                    ) : null}
                  </SelectContent>
                </Select>
              </div>
            </section>

            <Separator />

            {/* Section 3: Inline Optical Train & Filters */}
            <section className="space-y-3">
              <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                {labels.sectionInlineTrain}
              </h2>

              <div className="space-y-1.5">
                <label htmlFor="rig-oag-select" className="text-xs font-medium text-foreground">
                  {labels.oagLabel}
                </label>
                <Select
                  value={selectedOagSlug}
                  onValueChange={(nextVal) =>
                    updateInlineAccessories(nextVal, selectedWheelSlug, selectedTestAdapterSlug)
                  }
                >
                  <SelectTrigger id="rig-oag-select" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE_VALUE}>{labels.noOag}</SelectItem>
                    {accessoryGroups.oags.map((oag) => (
                      <SelectItem key={oag.slug} value={oag.slug}>
                        {oag.name} ({oag.specs.opticalLengthMm.toFixed(1)} mm)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="rig-wheel-select" className="text-xs font-medium text-foreground">
                  {labels.filterWheelLabel}
                </label>
                <Select
                  value={selectedWheelSlug}
                  onValueChange={(nextVal) =>
                    updateInlineAccessories(selectedOagSlug, nextVal, selectedTestAdapterSlug)
                  }
                >
                  <SelectTrigger id="rig-wheel-select" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE_VALUE}>{labels.noFilterWheel}</SelectItem>
                    {accessoryGroups.filterWheels.map((wheel) => (
                      <SelectItem key={wheel.slug} value={wheel.slug}>
                        {wheel.name} ({wheel.specs.opticalLengthMm.toFixed(1)} mm)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="rig-filter-select" className="text-xs font-medium text-foreground">
                  {labels.filterLabel}
                </label>
                <Select
                  value={selectedFilterSlug}
                  onValueChange={(nextVal) => {
                    setState((prev) => ({
                      ...prev,
                      filterSlugs: nextVal === NONE_VALUE ? [] : [nextVal],
                    }));
                  }}
                >
                  <SelectTrigger id="rig-filter-select" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE_VALUE}>{labels.noFilter}</SelectItem>
                    {filters.map((filterItem) => {
                      const shift = calculateFilterBackfocusOffsetMm(
                        filterItem.specs.thicknessMm,
                        filterItem.specs.refractiveIndex,
                      );
                      return (
                        <SelectItem key={filterItem.slug} value={filterItem.slug}>
                          {filterItem.name} ({filterItem.specs.thicknessMm} mm → +{shift.toFixed(2)} mm)
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="rig-test-adapter-select" className="text-xs font-medium text-foreground">
                  {labels.testAdapterLabel}
                </label>
                <Select
                  value={selectedTestAdapterSlug}
                  onValueChange={(nextVal) => updateInlineAccessories(selectedOagSlug, selectedWheelSlug, nextVal)}
                >
                  <SelectTrigger id="rig-test-adapter-select" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE_VALUE}>{labels.noTestAdapter}</SelectItem>
                    {accessoryGroups.testAdapters.map((adapter) => (
                      <SelectItem key={adapter.slug} value={adapter.slug}>
                        {adapter.name} ({adapter.specs.opticalLengthMm.toFixed(1)} mm)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-[11px] leading-4 text-muted-foreground">{labels.testAdapterHint}</p>
              </div>
            </section>

            <Separator />

            {/* Section 4: Camera & Extra Payload */}
            <section className="space-y-3">
              <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                {labels.sectionCamera}
              </h2>

              <div className="space-y-1.5">
                <label htmlFor="rig-camera-select" className="text-xs font-medium text-foreground">
                  {labels.cameraLabel}
                </label>
                <Select value={state.cameraSlug} onValueChange={handleCameraChange}>
                  <SelectTrigger id="rig-camera-select" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {cameras.map((cam) => (
                      <SelectItem key={cam.slug} value={cam.slug}>
                        {cam.name} ({cam.specs.flangeDistanceMm.toFixed(1)} mm)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="rounded-lg border border-border bg-secondary/40 p-3">
                <label
                  className={cn(
                    "flex items-center justify-between gap-2 text-xs font-medium",
                    cameraSupportsTiltRemoval ? "cursor-pointer text-foreground" : "text-muted-foreground",
                  )}
                >
                  <span>{labels.tiltPlateToggle}</span>
                  <Switch
                    disabled={!cameraSupportsTiltRemoval}
                    checked={cameraSupportsTiltRemoval && state.removeTiltPlate}
                    onCheckedChange={(checked) => {
                      setState((prev) => ({
                        ...prev,
                        removeTiltPlate: checked,
                      }));
                    }}
                  />
                </label>
                <p className="mt-1.5 font-mono text-[11px] leading-4 tabular-nums text-muted-foreground">
                  {cameraSupportsTiltRemoval
                    ? state.removeTiltPlate
                      ? labels.tiltPlateRemovedTemplate.replace("{mm}", solution.target.cameraFlangeMm.toFixed(1))
                      : labels.tiltPlateInstalledTemplate.replace("{mm}", solution.target.cameraFlangeMm.toFixed(1))
                    : labels.tiltPlateNotSupported}
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-foreground">{labels.extraWeightLabel}</span>
                  <span className="font-mono font-semibold tabular-nums text-foreground">
                    +{formatWeightValue(state.extraPayloadKg, unitSystem, 2)}
                  </span>
                </div>
                <Slider
                  min={0}
                  max={5}
                  step={0.1}
                  value={[state.extraPayloadKg]}
                  aria-label={labels.extraWeightLabel}
                  onValueChange={(vals) => {
                    const nextVal = vals[0] ?? 0;
                    setState((prev) => ({
                      ...prev,
                      extraPayloadKg: Math.round(nextVal * 10) / 10,
                    }));
                  }}
                />
              </div>
            </section>
          </CardContent>
        </Card>

        {/* RIGHT CONCLUSIONS COLUMN (order-1 on mobile so results appear first, order-2 on desktop) */}
        <div className="order-1 space-y-6 lg:order-2">
          {/* 1. Double-Track Mount Payload Meter */}
          <PayloadMeter
            mount={selectedMount}
            evaluation={mountEvaluation}
            unitSystem={unitSystem}
            labels={labels.payloadMeter}
          />

          {/* 2. Horizontal SVG Optical Train Diagram */}
          <OpticalTrainSvg
            solution={solution}
            ota={selectedOta}
            reducer={selectedReducer}
            filters={selectedFilters}
            camera={selectedCamera}
            labels={labels.opticalTrain}
          />

          {/* 3. Minimum-Part Spacer Stack, Complete BOM & Export Action Bar */}
          <Card variant="workbench" className="overflow-hidden">
            <CardHeader className="flex-row flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <WrenchIcon className="size-4.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <CardTitle className="text-base leading-snug font-semibold">{labels.spacerSolutionHeading}</CardTitle>
                </div>
                <CardDescription>
                  {solution.status === "solved_exact"
                    ? labels.spacerExactMatch
                    : solution.status === "solved_within_tolerance" && solution.residualMm !== null
                      ? labels.spacerWithinToleranceTemplate.replace(
                          "{mm}",
                          `${solution.residualMm > 0 ? "+" : ""}${solution.residualMm.toFixed(2)}`,
                        )
                      : solution.status === "petzval_exempt"
                        ? labels.opticalTrain.petzvalExemptNote
                        : solution.status === "thread_blocked"
                          ? labels.spacerThreadBlockedNote
                          : solution.status === "insufficient_backfocus"
                            ? labels.spacerInsufficientNote
                            : labels.spacerNoSolution}
                </CardDescription>
              </div>

              <CardAction>
                {solution.shimRecommendation.action === "add_shim" &&
                solution.shimRecommendation.suggestedShimMm !== null ? (
                  <StatusPill tone="caution">
                    {labels.spacerAddShimTemplate.replace(
                      "{mm}",
                      solution.shimRecommendation.suggestedShimMm.toFixed(1),
                    )}
                  </StatusPill>
                ) : solution.status === "solved_exact" ? (
                  <StatusPill tone="safe">{labels.spacerExactMatch}</StatusPill>
                ) : null}
              </CardAction>
            </CardHeader>

            <CardContent className="space-y-5">
              {/* Shortfall / Fine Shim Recommendation or Quick Tilt-Plate Action */}
              {solution.shortfallMm !== null &&
              solution.shimRecommendation.action === "add_shim" &&
              solution.shimRecommendation.suggestedShimMm !== null ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed border-status-caution-stroke bg-status-caution-bg px-3.5 py-2.5 text-xs text-status-caution-fg">
                  <div className="flex items-center gap-2 font-medium">
                    <AlertTriangleIcon className="size-4 shrink-0" aria-hidden="true" />
                    <span>
                      {labels.spacerShortfallTemplate.replace("{mm}", solution.shortfallMm.toFixed(2))}{" "}
                      {labels.spacerAddShimTemplate.replace(
                        "{mm}",
                        solution.shimRecommendation.suggestedShimMm.toFixed(1),
                      )}
                      .
                    </span>
                  </div>
                  <span className="opacity-90">{labels.spacerMicroShimNote}</span>
                </div>
              ) : null}

              {solution.status === "insufficient_backfocus" && cameraSupportsTiltRemoval && !state.removeTiltPlate ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-status-danger-stroke bg-status-danger-bg px-3.5 py-2.5 text-xs text-status-danger-fg">
                  <span>{labels.spacerInsufficientNote}</span>
                  <Button
                    size="xs"
                    variant="outline"
                    onClick={() => setState((prev) => ({ ...prev, removeTiltPlate: true }))}
                  >
                    {labels.spacerRemoveTiltAction}
                  </Button>
                </div>
              ) : null}

              {/* Solved Minimum-Part Spacer Pills */}
              {solution.solvedSpacers.length > 0 ? (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {solution.solvedSpacers.map((spacer, index) => {
                    const fPort = lookups.portMap.get(spacer.specs.frontPortId);
                    const rPort = lookups.portMap.get(spacer.specs.rearPortId);
                    const href = buildInternalGearHref(locale, spacer.category, spacer.slug);
                    return (
                      <div
                        key={`${spacer.slug}-${String(index)}`}
                        className="flex items-center justify-between gap-2 rounded-lg border border-border bg-secondary/40 px-3 py-2 text-sm"
                      >
                        <div className="min-w-0">
                          <Link
                            href={href}
                            className="line-clamp-1 font-medium text-foreground underline-offset-4 hover:underline"
                          >
                            {index + 1}. {spacer.name}
                          </Link>
                          <div className="font-mono text-[11px] leading-4 text-muted-foreground">
                            {(fPort?.threadStandard ?? "").replace("x", "×")} →{" "}
                            {(rPort?.threadStandard ?? "").replace("x", "×")}
                          </div>
                        </div>
                        <Badge variant="outline" className="font-mono tabular-nums">
                          {formatMillimetersExact(spacer.specs.opticalLengthMm, 1)}
                        </Badge>
                      </div>
                    );
                  })}
                </div>
              ) : solution.status === "solved_exact" || solution.status === "solved_within_tolerance" ? (
                <p className="text-sm text-muted-foreground">{labels.spacerNoneNeeded}</p>
              ) : null}

              <Separator />

              {/* Complete Kit BOM Table (Strictly Neutral Internal Links Only) */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-semibold text-foreground">{labels.bomHeading}</h3>
                  <span className="text-xs text-muted-foreground">{labels.bomNeutralNote}</span>
                </div>

                <div className="overflow-hidden rounded-lg border border-border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{labels.bomPart}</TableHead>
                        <TableHead>{labels.bomRole}</TableHead>
                        <TableHead className="text-center">{labels.bomQty}</TableHead>
                        <TableHead className="text-right">{labels.bomOpticalLength}</TableHead>
                        <TableHead className="text-right">{labels.bomWeight}</TableHead>
                        <TableHead className="text-right">{labels.bomPrice}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {solution.bom.items.map((line) => {
                        const catalogItem = lookups.allBySlug.get(line.slug);
                        const nodeMatch = solution.nodes.find((n) => n.slug === line.slug);
                        const priceText =
                          catalogItem !== undefined
                            ? formatItemReferencePrice(
                                {
                                  priceUsd: line.totalPriceUsd,
                                  priceEur: line.totalPriceEur,
                                  priceJpy: line.totalPriceJpy,
                                },
                                region,
                                locale,
                              )
                            : null;

                        return (
                          <TableRow key={`${line.role}-${line.slug}`}>
                            <TableCell className="font-medium">
                              {catalogItem !== undefined ? (
                                <Link
                                  href={buildInternalGearHref(locale, catalogItem.category, catalogItem.slug)}
                                  className="text-foreground underline-offset-4 hover:text-brand hover:underline"
                                >
                                  {line.name}
                                </Link>
                              ) : (
                                line.name
                              )}
                            </TableCell>
                            <TableCell>
                              <Badge variant={line.role === "solved_spacer" ? "outline" : "secondary"}>
                                {roleDisplayMap[line.role] ?? line.role}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-center font-mono whitespace-nowrap tabular-nums">
                              {line.quantity}
                            </TableCell>
                            <TableCell className="text-right font-mono whitespace-nowrap tabular-nums text-muted-foreground">
                              {nodeMatch !== undefined && line.role !== "ota"
                                ? formatMillimetersExact(nodeMatch.opticalLengthMm * line.quantity, 1)
                                : "—"}
                            </TableCell>
                            <TableCell className="text-right font-mono whitespace-nowrap tabular-nums">
                              {line.totalWeightKg !== null ? formatWeightValue(line.totalWeightKg, unitSystem, 2) : "—"}
                            </TableCell>
                            <TableCell className="text-right font-mono whitespace-nowrap tabular-nums">
                              {priceText ?? "—"}
                            </TableCell>
                          </TableRow>
                        );
                      })}

                      {state.extraPayloadKg > 0 ? (
                        <TableRow>
                          <TableCell className="text-muted-foreground">{labels.bomExtraPayloadRow}</TableCell>
                          <TableCell>
                            <Badge variant="outline">+</Badge>
                          </TableCell>
                          <TableCell className="text-center font-mono tabular-nums">1</TableCell>
                          <TableCell className="text-right font-mono tabular-nums text-muted-foreground">—</TableCell>
                          <TableCell className="text-right font-mono whitespace-nowrap tabular-nums">
                            {formatWeightValue(state.extraPayloadKg, unitSystem, 2)}
                          </TableCell>
                          <TableCell className="text-right font-mono whitespace-nowrap tabular-nums text-muted-foreground">
                            —
                          </TableCell>
                        </TableRow>
                      ) : null}
                    </TableBody>
                    <TableFooter>
                      <TableRow>
                        <TableCell colSpan={4} className="font-semibold">
                          <span>{labels.bomTotalWeight}</span>
                          <span className="ml-2 font-mono text-xs font-normal text-muted-foreground tabular-nums">
                            ({labels.bomImagingPayload}:{" "}
                            {formatWeightValue(solution.bom.imagingPayloadKg, unitSystem, 2)})
                          </span>
                        </TableCell>
                        <TableCell className="text-right font-mono font-semibold whitespace-nowrap tabular-nums">
                          {formatWeightValue(solution.bom.totalWeightKg, unitSystem, 2)}
                        </TableCell>
                        <TableCell className="text-right font-mono font-semibold whitespace-nowrap tabular-nums text-foreground">
                          <span>{totalBudget.formatted}</span>
                          {totalBudget.fxNote !== null ? (
                            <span className="block text-[10px] font-normal text-muted-foreground">
                              {totalBudget.fxNote}
                            </span>
                          ) : null}
                        </TableCell>
                      </TableRow>
                    </TableFooter>
                  </Table>
                </div>
              </div>

              {/* Export & Cross-Workbench Action Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-border pt-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="brand" size="sm" onClick={() => void handleCopyShareLink()}>
                    {copiedAction === "share" ? (
                      <CheckIcon className="size-4" aria-hidden="true" />
                    ) : (
                      <Share2Icon className="size-4" aria-hidden="true" />
                    )}
                    <span>{labels.copyShareLink}</span>
                  </Button>

                  <Button variant="outline" size="sm" onClick={() => void handleCopyMarkdown()}>
                    {copiedAction === "markdown" ? (
                      <CheckIcon className="size-4" aria-hidden="true" />
                    ) : (
                      <FileTextIcon className="size-4" aria-hidden="true" />
                    )}
                    <span>{labels.copyMarkdown}</span>
                  </Button>

                  <Button variant="outline" size="sm" loading={exportingPng} onClick={() => void handleExportPng()}>
                    {!exportingPng ? <DownloadIcon className="size-4" aria-hidden="true" /> : null}
                    <span>{exportingPng ? labels.exporting : labels.exportPng}</span>
                  </Button>
                </div>

                <Button variant="ghost" size="sm" asChild>
                  <Link href={fovHref}>
                    <ClipboardCopyIcon className="size-4" aria-hidden="true" />
                    <span>{labels.openInFov}</span>
                    <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
