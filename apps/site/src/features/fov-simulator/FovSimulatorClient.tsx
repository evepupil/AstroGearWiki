"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  ExternalLinkIcon,
  FileCodeIcon,
  PlusIcon,
  RotateCcwIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react";
import {
  DEEP_SKY_TARGETS,
  MAX_SMART_COMPARE_ITEMS,
  SEEING_PRESETS_ARCSEC,
  calculateOpticalFov,
  compareSmartTelescopes,
  decodeFovShareParams,
  encodeFovShareParams,
  exportOpticalFovMarkdown,
  exportSmartCompareMarkdown,
  getDeepSkyTargetById,
  type BinningFactor,
  type DeepSkyTarget,
  type FovSimulatorShareState,
  type OpticalMathResult,
  type SmartCompareResult,
  type SmartFramingVerdict,
} from "@astrogear/astro-core/clean";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Separator,
  Slider,
  StatusPill,
  Switch,
  Tabs,
  TabsList,
  TabsTrigger,
  cn,
  type OpticalStatusTone,
} from "@/components/ui";
import { useSitePreferences } from "@/components/shell/SitePreferencesProvider";
import {
  FOV_CHANNEL_CSS_VARS,
  FovSkyViewport,
  formatFovCompact,
  type FovChannelIndex,
  type FovOverlayFrame,
} from "@/components/optics/FovSkyViewport";
import { ImageCircleGauge } from "@/components/optics/ImageCircleGauge";
import { exportFovCanvasPng } from "@/components/optics/fov-png-export";
import { formatWeightValue } from "@/lib/format";
import type { SmartTelescopeItem } from "@/lib/types";
import { SamplingRuler } from "./SamplingRuler";
import type {
  CleanCameraDto,
  CleanOtaDto,
  CleanReducerDto,
  CleanSmartScopeDto,
  FovSimulatorClientProps,
} from "./fov-types";

const DEFAULT_SMART_PRESET_SLUGS: readonly string[] = ["zwo-seestar-s50", "dwarflab-dwarf-3", "vaonis-vespera-ii"];
const DEFAULT_OTA_SLUG = "william-optics-redcat-51-wifd";
const DEFAULT_CAMERA_SLUG = "zwo-asi2600mc-pro";
const CUSTOM_OPTION_VALUE = "__custom__";
const NONE_REDUCER_VALUE = "__none__";
const BINNING_OPTIONS: readonly BinningFactor[] = [1, 2, 3, 4];

const CHANNEL_DOT_CLASSES: readonly [string, string, string, string] = [
  "bg-[var(--fov-ch-1)]",
  "bg-[var(--fov-ch-2)]",
  "bg-[var(--fov-ch-3)]",
  "bg-[var(--fov-ch-4)]",
];

function toSmartItemAdapter(dto: CleanSmartScopeDto): SmartTelescopeItem {
  return {
    id: dto.id,
    slug: dto.slug,
    brandId: dto.brandName.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "brand",
    category: "smart_telescope",
    name: dto.name,
    lifecycleStatus: dto.lifecycleStatus,
    replacementSlugs: [],
    provenance: {
      sourceUrl: "https://astrogearwiki.com",
      sourceType: "manual_verified",
      verifiedAt: "2026-12-24",
      confidence: "high",
    },
    specs: dto.specs,
  };
}

function mapVerdictToTone(verdict: SmartFramingVerdict): OpticalStatusTone {
  switch (verdict) {
    case "fits_comfortably":
      return "safe";
    case "fits_tight":
    case "cropped_use_mosaic":
      return "caution";
    case "too_wide_small_target":
      return "adapter";
    case "cropped_even_in_mosaic":
      return "danger";
  }
}

function parsePositiveFloat(raw: string, min: number, max: number): number | null {
  const n = Number(raw);
  if (!Number.isFinite(n) || n < min || n > max) {
    return null;
  }
  return n;
}

export function FovSimulatorClient({
  rigBuilderHref,
  smartTelescopes,
  otas,
  reducers,
  cameras,
  labels,
}: FovSimulatorClientProps) {
  const { unitSystem } = useSitePreferences();

  // Fast lookup maps
  const smartBySlug = React.useMemo(
    () => new Map<string, CleanSmartScopeDto>(smartTelescopes.map((item) => [item.slug, item])),
    [smartTelescopes],
  );
  const otaBySlug = React.useMemo(() => new Map<string, CleanOtaDto>(otas.map((item) => [item.slug, item])), [otas]);
  const reducerBySlug = React.useMemo(
    () => new Map<string, CleanReducerDto>(reducers.map((item) => [item.slug, item])),
    [reducers],
  );
  const cameraBySlug = React.useMemo(
    () => new Map<string, CleanCameraDto>(cameras.map((item) => [item.slug, item])),
    [cameras],
  );

  // Resolve valid default slugs from catalog
  const initialSmartSlugs = React.useMemo(() => {
    const valid = DEFAULT_SMART_PRESET_SLUGS.filter((slug) => smartBySlug.has(slug));
    if (valid.length > 0) {
      return valid;
    }
    return smartTelescopes.slice(0, 3).map((s) => s.slug);
  }, [smartBySlug, smartTelescopes]);

  const defaultOtaSlug = otaBySlug.has(DEFAULT_OTA_SLUG) ? DEFAULT_OTA_SLUG : (otas[0]?.slug ?? "");
  const defaultCameraSlug = cameraBySlug.has(DEFAULT_CAMERA_SLUG) ? DEFAULT_CAMERA_SLUG : (cameras[0]?.slug ?? "");

  // Core Dual-Track State
  const [mode, setMode] = React.useState<"smart" | "custom">("smart");
  const [targetId, setTargetId] = React.useState<string>("m31");
  const [rotationDeg, setRotationDeg] = React.useState<number>(0);
  const [showGrid, setShowGrid] = React.useState<boolean>(true);
  const [showSkyBackground, setShowSkyBackground] = React.useState<boolean>(true);

  // Track A state
  const [smartSlugs, setSmartSlugs] = React.useState<readonly string[]>(initialSmartSlugs);
  const [mosaicMode, setMosaicMode] = React.useState<"native" | "2x2">("native");
  const [addSmartSelectValue, setAddSmartSelectValue] = React.useState<string>("");

  // Track B state
  const [otaMode, setOtaMode] = React.useState<"catalog" | "custom">("catalog");
  const [otaSlug, setOtaSlug] = React.useState<string>(defaultOtaSlug);
  const [customApertureStr, setCustomApertureStr] = React.useState<string>("80");
  const [customFocalLengthStr, setCustomFocalLengthStr] = React.useState<string>("480");
  const [customImageCircleStr, setCustomImageCircleStr] = React.useState<string>("44");

  const [reducerMode, setReducerMode] = React.useState<"none" | "catalog" | "custom">("none");
  const [reducerSlug, setReducerSlug] = React.useState<string>("");
  const [customMagStr, setCustomMagStr] = React.useState<string>("0.8");

  const [cameraMode, setCameraMode] = React.useState<"catalog" | "custom">("catalog");
  const [cameraSlug, setCameraSlug] = React.useState<string>(defaultCameraSlug);
  const [customSensorWStr, setCustomSensorWStr] = React.useState<string>("23.5");
  const [customSensorHStr, setCustomSensorHStr] = React.useState<string>("15.7");
  const [customPixelUmStr, setCustomPixelUmStr] = React.useState<string>("3.76");

  const [binning, setBinning] = React.useState<BinningFactor>(1);
  const [seeingArcsec, setSeeingArcsec] = React.useState<number>(2.5);

  // Notices & Action Feedback
  const [urlNotice, setUrlNotice] = React.useState<string | null>(null);
  const [exportError, setExportError] = React.useState<string | null>(null);
  const [copiedAction, setCopiedAction] = React.useState<"link" | "markdown" | null>(null);
  const [isExportingPng, setIsExportingPng] = React.useState<boolean>(false);
  const hydratedRef = React.useRef<boolean>(false);

  const applySearchParams = React.useCallback(
    (search: string) => {
      if (search.length === 0 || search === "?") {
        hydratedRef.current = true;
        return;
      }

      const decoded = decodeFovShareParams(search, {
        smartTelescopes: new Set(smartTelescopes.map((s) => s.slug)),
        otas: new Set(otas.map((o) => o.slug)),
        accessories: new Set(reducers.map((r) => r.slug)),
        cameras: new Set(cameras.map((c) => c.slug)),
      });

      if (decoded.recoveredFromInvalidInput) {
        setUrlNotice(labels.errorRecoveredFallback);
      } else {
        setUrlNotice(null);
      }

      const st = decoded.state;
      setTargetId(st.targetId);
      setRotationDeg(st.rotationDeg);

      if (st.mode === "smart") {
        setMode("smart");
        setMosaicMode(st.mosaic);
        const validSlugs = st.smartSlugs.filter((slug) => smartBySlug.has(slug));
        setSmartSlugs(validSlugs.length > 0 ? validSlugs : initialSmartSlugs);
      } else {
        setMode("custom");
        setBinning(st.binning);
        setSeeingArcsec(st.seeingArcsec);

        if (st.otaSlug !== undefined && otaBySlug.has(st.otaSlug)) {
          setOtaMode("catalog");
          setOtaSlug(st.otaSlug);
        } else if (st.customApertureMm !== undefined && st.customFocalLengthMm !== undefined) {
          setOtaMode("custom");
          setCustomApertureStr(String(st.customApertureMm));
          setCustomFocalLengthStr(String(st.customFocalLengthMm));
          if (st.customImageCircleMm !== undefined) {
            setCustomImageCircleStr(String(st.customImageCircleMm));
          }
        }

        if (st.reducerSlug !== undefined && reducerBySlug.has(st.reducerSlug)) {
          setReducerMode("catalog");
          setReducerSlug(st.reducerSlug);
        } else if (st.customMagnificationFactor !== undefined) {
          setReducerMode("custom");
          setCustomMagStr(String(st.customMagnificationFactor));
        } else {
          setReducerMode("none");
          setReducerSlug("");
        }

        if (st.cameraSlug !== undefined && cameraBySlug.has(st.cameraSlug)) {
          setCameraMode("catalog");
          setCameraSlug(st.cameraSlug);
        } else if (
          st.customSensorWidthMm !== undefined &&
          st.customSensorHeightMm !== undefined &&
          st.customPixelSizeUm !== undefined
        ) {
          setCameraMode("custom");
          setCustomSensorWStr(String(st.customSensorWidthMm));
          setCustomSensorHStr(String(st.customSensorHeightMm));
          setCustomPixelUmStr(String(st.customPixelSizeUm));
        }
      }

      hydratedRef.current = true;
    },
    [
      smartTelescopes,
      otas,
      reducers,
      cameras,
      smartBySlug,
      otaBySlug,
      reducerBySlug,
      cameraBySlug,
      initialSmartSlugs,
      labels.errorRecoveredFallback,
    ],
  );

  // Hydrate initial state from window.location.search & respond to browser popstate
  React.useEffect(() => {
    const initialSearch = window.location.search;
    let rafId: number | null = null;
    if (initialSearch.length === 0 || initialSearch === "?") {
      hydratedRef.current = true;
    } else {
      rafId = window.requestAnimationFrame(() => {
        applySearchParams(initialSearch);
      });
    }

    const onPopState = () => {
      applySearchParams(window.location.search);
    };
    window.addEventListener("popstate", onPopState);
    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      window.removeEventListener("popstate", onPopState);
    };
  }, [applySearchParams]);

  // Build current shareable state object
  const currentShareState = React.useMemo<FovSimulatorShareState>(() => {
    if (mode === "smart") {
      return {
        mode: "smart",
        smartSlugs,
        targetId,
        mosaic: mosaicMode,
        rotationDeg,
      };
    }

    const customAperture = parsePositiveFloat(customApertureStr, 10, 1500);
    const customFocalLength = parsePositiveFloat(customFocalLengthStr, 10, 15000);
    const customImageCircle = parsePositiveFloat(customImageCircleStr, 5, 150);
    const customMag = parsePositiveFloat(customMagStr, 0.2, 10);
    const customSensorW = parsePositiveFloat(customSensorWStr, 1, 100);
    const customSensorH = parsePositiveFloat(customSensorHStr, 1, 100);
    const customPixelUm = parsePositiveFloat(customPixelUmStr, 0.5, 30);

    return {
      mode: "custom",
      ...(otaMode === "catalog" && otaSlug !== "" ? { otaSlug } : {}),
      ...(otaMode === "custom" && customAperture !== null ? { customApertureMm: customAperture } : {}),
      ...(otaMode === "custom" && customFocalLength !== null ? { customFocalLengthMm: customFocalLength } : {}),
      ...(otaMode === "custom" && customImageCircle !== null ? { customImageCircleMm: customImageCircle } : {}),
      ...(reducerMode === "catalog" && reducerSlug !== "" ? { reducerSlug } : {}),
      ...(reducerMode === "custom" && customMag !== null ? { customMagnificationFactor: customMag } : {}),
      ...(cameraMode === "catalog" && cameraSlug !== "" ? { cameraSlug } : {}),
      ...(cameraMode === "custom" && customSensorW !== null ? { customSensorWidthMm: customSensorW } : {}),
      ...(cameraMode === "custom" && customSensorH !== null ? { customSensorHeightMm: customSensorH } : {}),
      ...(cameraMode === "custom" && customPixelUm !== null ? { customPixelSizeUm: customPixelUm } : {}),
      binning,
      seeingArcsec,
      targetId,
      rotationDeg,
    };
  }, [
    mode,
    smartSlugs,
    targetId,
    mosaicMode,
    rotationDeg,
    otaMode,
    otaSlug,
    customApertureStr,
    customFocalLengthStr,
    customImageCircleStr,
    reducerMode,
    reducerSlug,
    customMagStr,
    cameraMode,
    cameraSlug,
    customSensorWStr,
    customSensorHStr,
    customPixelUmStr,
    binning,
    seeingArcsec,
  ]);

  // Bidirectional URL Sync (silent replaceState after initial hydration)
  React.useEffect(() => {
    if (!hydratedRef.current) {
      return;
    }
    const encoded = encodeFovShareParams(currentShareState);
    const nextUrl = `${window.location.pathname}?${encoded}`;
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    if (nextUrl !== currentUrl) {
      window.history.replaceState(null, "", nextUrl);
    }
  }, [currentShareState]);

  // Active Celestial Target
  const activeTarget: DeepSkyTarget = React.useMemo(() => {
    return getDeepSkyTargetById(targetId) ?? DEEP_SKY_TARGETS[0]!;
  }, [targetId]);

  const activeTargetName = labels.targetNames[activeTarget.id] ?? activeTarget.defaultName;

  // Track A Computation (pure L2 engine)
  const smartCompareResult = React.useMemo<SmartCompareResult | null>(() => {
    if (mode !== "smart") {
      return null;
    }
    const items = smartSlugs
      .map((slug) => smartBySlug.get(slug))
      .filter((dto): dto is CleanSmartScopeDto => dto !== undefined)
      .slice(0, MAX_SMART_COMPARE_ITEMS)
      .map(toSmartItemAdapter);

    if (items.length === 0) {
      return null;
    }
    return compareSmartTelescopes(items, activeTarget, {
      mode: mosaicMode === "2x2" ? "mosaic_2x2" : "native",
    });
  }, [mode, smartSlugs, smartBySlug, activeTarget, mosaicMode]);

  // Track B Validation & Computation (pure L2 engine)
  const customApertureVal = parsePositiveFloat(customApertureStr, 10, 1500);
  const customFocalLengthVal = parsePositiveFloat(customFocalLengthStr, 10, 15000);
  const customImageCircleVal =
    customImageCircleStr.trim() === "" ? null : parsePositiveFloat(customImageCircleStr, 5, 150);
  const customMagVal = parsePositiveFloat(customMagStr, 0.2, 10);
  const customSensorWVal = parsePositiveFloat(customSensorWStr, 1, 100);
  const customSensorHVal = parsePositiveFloat(customSensorHStr, 1, 100);
  const customPixelUmVal = parsePositiveFloat(customPixelUmStr, 0.5, 30);

  const selectedOtaDto = otaMode === "catalog" ? otaBySlug.get(otaSlug) : undefined;
  const selectedReducerDto = reducerMode === "catalog" ? reducerBySlug.get(reducerSlug) : undefined;
  const selectedCameraDto = cameraMode === "catalog" ? cameraBySlug.get(cameraSlug) : undefined;

  const customOpticalResult = React.useMemo<OpticalMathResult | null>(() => {
    if (mode !== "custom") {
      return null;
    }
    const otaInput =
      otaMode === "catalog" && selectedOtaDto !== undefined
        ? {
            apertureMm: selectedOtaDto.specs.apertureMm,
            focalLengthMm: selectedOtaDto.specs.focalLengthMm,
            imageCircleMm: selectedOtaDto.specs.imageCircleMm,
          }
        : customApertureVal !== null && customFocalLengthVal !== null
          ? {
              apertureMm: customApertureVal,
              focalLengthMm: customFocalLengthVal,
              imageCircleMm: customImageCircleVal,
            }
          : null;

    const cameraInput =
      cameraMode === "catalog" && selectedCameraDto !== undefined
        ? {
            sensorWidthMm: selectedCameraDto.specs.sensorWidthMm,
            sensorHeightMm: selectedCameraDto.specs.sensorHeightMm,
            pixelSizeUm: selectedCameraDto.specs.pixelSizeUm,
            diagonalMm: selectedCameraDto.specs.diagonalMm,
          }
        : customSensorWVal !== null && customSensorHVal !== null && customPixelUmVal !== null
          ? {
              sensorWidthMm: customSensorWVal,
              sensorHeightMm: customSensorHVal,
              pixelSizeUm: customPixelUmVal,
            }
          : null;

    if (otaInput === null || cameraInput === null) {
      return null;
    }

    const magFactor =
      reducerMode === "catalog" && selectedReducerDto !== undefined
        ? selectedReducerDto.magnificationFactor
        : reducerMode === "custom" && customMagVal !== null
          ? customMagVal
          : 1.0;

    return calculateOpticalFov({
      ota: otaInput,
      camera: cameraInput,
      magnificationFactor: magFactor,
      binning,
      seeingArcsec,
      target: activeTarget,
    });
  }, [
    mode,
    otaMode,
    selectedOtaDto,
    customApertureVal,
    customFocalLengthVal,
    customImageCircleVal,
    cameraMode,
    selectedCameraDto,
    customSensorWVal,
    customSensorHVal,
    customPixelUmVal,
    reducerMode,
    selectedReducerDto,
    customMagVal,
    binning,
    seeingArcsec,
    activeTarget,
  ]);

  // Build Viewport Overlay Frames
  const overlayFrames = React.useMemo<readonly FovOverlayFrame[]>(() => {
    if (mode === "smart" && smartCompareResult !== null) {
      return smartCompareResult.entries.map((entry, idx) => ({
        id: entry.item.slug,
        label: entry.item.name,
        shortLabel: entry.item.name,
        channelIndex: (idx % 4) as FovChannelIndex,
        widthDeg: entry.nativeFrame.widthDeg,
        heightDeg: entry.nativeFrame.heightDeg,
        ...(entry.mosaic2x2Frame !== null
          ? {
              mosaicWidthDeg: entry.mosaic2x2Frame.widthDeg,
              mosaicHeightDeg: entry.mosaic2x2Frame.heightDeg,
            }
          : {}),
        showMosaic: mosaicMode === "2x2" && entry.mosaic2x2Frame !== null,
        pixelScaleArcsecPerPx: entry.pixelScaleArcsecPerPx,
      }));
    }

    if (mode === "custom" && customOpticalResult !== null) {
      const otaLabel =
        otaMode === "catalog" && selectedOtaDto !== undefined
          ? selectedOtaDto.name
          : `${customOpticalResult.apertureMm.toFixed(0)}/${customOpticalResult.nativeFocalLengthMm.toFixed(0)}mm`;
      const camLabel =
        cameraMode === "catalog" && selectedCameraDto !== undefined
          ? selectedCameraDto.name
          : `${customOpticalResult.sensorWidthMm.toFixed(1)}×${customOpticalResult.sensorHeightMm.toFixed(1)}mm`;
      return [
        {
          id: "custom-optical-train",
          label: `${otaLabel} + ${camLabel}`,
          shortLabel: `${otaLabel} + ${camLabel}`,
          channelIndex: 0,
          widthDeg: customOpticalResult.fovWidthDeg,
          heightDeg: customOpticalResult.fovHeightDeg,
          showMosaic: false,
          pixelScaleArcsecPerPx: customOpticalResult.imageScaleArcsecPerPx,
        },
      ];
    }

    return [];
  }, [
    mode,
    smartCompareResult,
    mosaicMode,
    customOpticalResult,
    otaMode,
    selectedOtaDto,
    cameraMode,
    selectedCameraDto,
  ]);

  // Dynamic Accessibility Conclusion Summary for Viewport SVG
  const viewportAriaSummary = React.useMemo(() => {
    if (mode === "smart" && smartCompareResult !== null) {
      const perDevice = smartCompareResult.entries
        .map(
          (entry) =>
            `${entry.item.name}: ${formatFovCompact(entry.activeFrame.widthDeg, entry.activeFrame.heightDeg)}, ${entry.activeFrame.targetCapturedPct.toFixed(0)}% target captured`,
        )
        .join("; ");
      return `${activeTargetName} (${activeTarget.angularWidthArcmin}'×${activeTarget.angularHeightArcmin}'), ${mosaicMode === "2x2" ? labels.mosaic2x2 : labels.mosaicOff}, ${String(rotationDeg)}°. ${perDevice}.`;
    }

    if (mode === "custom" && customOpticalResult !== null) {
      const framingText =
        customOpticalResult.targetFraming !== null
          ? `${customOpticalResult.targetFraming.targetCapturedPct.toFixed(0)}% target captured`
          : "";
      return `${activeTargetName}, FOV ${formatFovCompact(customOpticalResult.fovWidthDeg, customOpticalResult.fovHeightDeg)}, scale ${customOpticalResult.imageScaleArcsecPerPx.toFixed(2)}"/px (${labels.samplingTiers[customOpticalResult.sampling.tier] ?? customOpticalResult.sampling.tier}), ${framingText}.`;
    }
    return `${activeTargetName} FOV simulator viewport`;
  }, [
    mode,
    smartCompareResult,
    customOpticalResult,
    activeTargetName,
    activeTarget,
    mosaicMode,
    rotationDeg,
    labels.mosaic2x2,
    labels.mosaicOff,
    labels.samplingTiers,
  ]);

  // Sorted reducers putting compatible reducers for current OTA at top
  const sortedReducers = React.useMemo(() => {
    if (otaMode !== "catalog" || otaSlug === "") {
      return reducers;
    }
    return [...reducers].sort((a, b) => {
      const aCompat = a.compatibleOtaSlugs.includes(otaSlug) ? 0 : 1;
      const bCompat = b.compatibleOtaSlugs.includes(otaSlug) ? 0 : 1;
      if (aCompat !== bCompat) {
        return aCompat - bCompat;
      }
      return a.name.localeCompare(b.name);
    });
  }, [reducers, otaMode, otaSlug]);

  const activeSmartTelescopes = React.useMemo(
    () => smartTelescopes.filter((s) => s.lifecycleStatus === "active"),
    [smartTelescopes],
  );
  const activeOtas = React.useMemo(() => otas.filter((o) => o.lifecycleStatus === "active"), [otas]);
  const activeCameras = React.useMemo(() => cameras.filter((c) => c.lifecycleStatus === "active"), [cameras]);

  // Available active smart scopes not yet in selection
  const availableSmartToAdd = React.useMemo(
    () => activeSmartTelescopes.filter((s) => !smartSlugs.includes(s.slug)),
    [activeSmartTelescopes, smartSlugs],
  );

  // Handlers
  const handleReplaceSmartScope = (index: number, nextSlug: string) => {
    if (smartSlugs.includes(nextSlug)) {
      return;
    }
    setSmartSlugs((prev) => prev.map((slug, i) => (i === index ? nextSlug : slug)));
  };

  const handleRemoveSmartScope = (index: number) => {
    setSmartSlugs((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== index) : prev));
  };

  const handleAddSmartScope = (slug: string) => {
    if (!slug || smartSlugs.length >= MAX_SMART_COMPARE_ITEMS || smartSlugs.includes(slug)) {
      return;
    }
    setSmartSlugs((prev) => [...prev, slug]);
    setAddSmartSelectValue("");
  };

  const triggerCopiedBadge = (kind: "link" | "markdown") => {
    setCopiedAction(kind);
    window.setTimeout(() => {
      setCopiedAction((current) => (current === kind ? null : current));
    }, 2200);
  };

  const handleCopyShareLink = async () => {
    try {
      const encoded = encodeFovShareParams(currentShareState);
      const url = `${window.location.origin}${window.location.pathname}?${encoded}`;
      await navigator.clipboard.writeText(url);
      triggerCopiedBadge("link");
    } catch {
      // Clipboard blocked in restricted browser context
    }
  };

  const handleCopyMarkdown = async () => {
    let md = "";
    if (mode === "smart" && smartCompareResult !== null) {
      md = exportSmartCompareMarkdown(smartCompareResult);
    } else if (mode === "custom" && customOpticalResult !== null) {
      md = exportOpticalFovMarkdown(customOpticalResult, {
        title: `Optical Chain FOV & Sampling — ${activeTargetName}`,
        otaName:
          otaMode === "catalog" && selectedOtaDto !== undefined
            ? selectedOtaDto.name
            : `Custom ${customOpticalResult.apertureMm.toFixed(0)}mm f/${(customOpticalResult.nativeFocalLengthMm / customOpticalResult.apertureMm).toFixed(1)}`,
        ...(reducerMode === "catalog" && selectedReducerDto !== undefined
          ? { reducerName: selectedReducerDto.name }
          : reducerMode === "custom"
            ? { reducerName: `Custom ×${customOpticalResult.magnificationFactor.toFixed(2)}` }
            : {}),
        cameraName:
          cameraMode === "catalog" && selectedCameraDto !== undefined
            ? selectedCameraDto.name
            : `Custom ${customOpticalResult.sensorWidthMm.toFixed(1)}×${customOpticalResult.sensorHeightMm.toFixed(1)}mm`,
      });
    }
    if (md === "") {
      return;
    }
    try {
      await navigator.clipboard.writeText(md);
      triggerCopiedBadge("markdown");
    } catch {
      // Clipboard blocked
    }
  };

  const handleExportPng = async () => {
    setExportError(null);
    setIsExportingPng(true);
    try {
      await exportFovCanvasPng({
        mode,
        title: labels.pageTitle,
        modeLabel: mode === "smart" ? labels.tabSmart : labels.tabCustom,
        target: activeTarget,
        targetName: activeTargetName,
        frames: overlayFrames,
        rotationDeg,
        showGrid,
        showSkyBackground,
        smartResult: smartCompareResult,
        customResult: customOpticalResult,
        ...(mode === "custom" && customOpticalResult !== null
          ? {
              customSummary: {
                otaName:
                  otaMode === "catalog" && selectedOtaDto !== undefined
                    ? selectedOtaDto.name
                    : `Custom ${customOpticalResult.apertureMm.toFixed(0)}mm / ${customOpticalResult.nativeFocalLengthMm.toFixed(0)}mm`,
                ...(reducerMode === "catalog" && selectedReducerDto !== undefined
                  ? { reducerName: selectedReducerDto.name }
                  : reducerMode === "custom"
                    ? { reducerName: `×${customOpticalResult.magnificationFactor.toFixed(2)}` }
                    : {}),
                cameraName:
                  cameraMode === "catalog" && selectedCameraDto !== undefined
                    ? selectedCameraDto.name
                    : `Custom ${customOpticalResult.sensorWidthMm.toFixed(1)}×${customOpticalResult.sensorHeightMm.toFixed(1)}mm`,
                samplingLabel:
                  labels.samplingTiers[customOpticalResult.sampling.tier] ?? customOpticalResult.sampling.tier,
                ...(customOpticalResult.vignetting !== null
                  ? {
                      vignettingLabel:
                        labels.vignetteStatus[customOpticalResult.vignetting.status] ??
                        customOpticalResult.vignetting.status,
                    }
                  : {}),
              },
            }
          : {}),
      });
    } catch {
      setExportError(labels.errorExportFailed);
    } finally {
      setIsExportingPng(false);
    }
  };

  // Build deep-link to Rig & Backfocus Builder carrying current Track B selections
  const rigBuilderDeepLink = React.useMemo(() => {
    if (mode !== "custom") {
      return rigBuilderHref;
    }
    const params = new URLSearchParams();
    if (otaMode === "catalog" && otaSlug) {
      params.set("o", otaSlug);
    }
    if (cameraMode === "catalog" && cameraSlug) {
      params.set("c", cameraSlug);
    }
    if (reducerMode === "catalog" && reducerSlug) {
      params.set("rd", reducerSlug);
    }
    const qs = params.toString();
    return qs.length > 0 ? `${rigBuilderHref}?${qs}` : rigBuilderHref;
  }, [mode, rigBuilderHref, otaMode, otaSlug, cameraMode, cameraSlug, reducerMode, reducerSlug]);

  const formatVerdictLabel = (verdict: SmartFramingVerdict): string => {
    switch (verdict) {
      case "fits_comfortably":
      case "fits_tight":
        return labels.verdictFitsNative;
      case "cropped_use_mosaic":
        return labels.verdictFitsMosaic;
      case "too_wide_small_target":
      case "cropped_even_in_mosaic":
        return labels.verdictTightCrop;
    }
  };

  const quickScenarios = React.useMemo(
    () => [
      {
        id: "m31-smart",
        label: labels.presetM31Smart,
        active: mode === "smart" && targetId === "m31" && mosaicMode === "native",
        apply: () => {
          setMode("smart");
          setTargetId("m31");
          setMosaicMode("native");
          setSmartSlugs(initialSmartSlugs);
          setRotationDeg(0);
        },
      },
      {
        id: "m42-orion",
        label: labels.presetM42Orion,
        active: mode === "smart" && targetId === "m42" && mosaicMode === "native",
        apply: () => {
          setMode("smart");
          setTargetId("m42");
          setMosaicMode("native");
          setSmartSlugs(initialSmartSlugs);
          setRotationDeg(0);
        },
      },
      {
        id: "ngc7000-wide",
        label: labels.presetNgc7000Wide,
        active: mode === "smart" && targetId === "ngc7000" && mosaicMode === "2x2",
        apply: () => {
          setMode("smart");
          setTargetId("ngc7000");
          setMosaicMode("2x2");
          setSmartSlugs(initialSmartSlugs);
          setRotationDeg(0);
        },
      },
      {
        id: "redcat-custom",
        label: labels.presetCustomWide,
        active:
          mode === "custom" && otaMode === "catalog" && otaSlug === defaultOtaSlug && cameraSlug === defaultCameraSlug,
        apply: () => {
          setMode("custom");
          setTargetId("m31");
          setOtaMode("catalog");
          setOtaSlug(defaultOtaSlug);
          setReducerMode("none");
          setReducerSlug("");
          setCameraMode("catalog");
          setCameraSlug(defaultCameraSlug);
          setRotationDeg(0);
        },
      },
    ],
    [
      labels.presetM31Smart,
      labels.presetM42Orion,
      labels.presetNgc7000Wide,
      labels.presetCustomWide,
      mode,
      targetId,
      mosaicMode,
      initialSmartSlugs,
      otaMode,
      otaSlug,
      defaultOtaSlug,
      cameraSlug,
      defaultCameraSlug,
    ],
  );

  return (
    <div className="container-wiki py-6 md:py-8">
      {/* Top Compact Workbench Header */}
      <div className="mb-5 flex flex-col gap-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-[28px] leading-tight font-semibold tracking-tight text-foreground">
              {labels.pageTitle}
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground md:text-[15px]">{labels.pageSubtitle}</p>
          </div>

          <Button asChild variant="outline" size="pill" className="shrink-0">
            <Link href={rigBuilderDeepLink}>
              <span>{labels.rigBuilderLinkLabel}</span>
              <ArrowRightIcon className="size-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>

        {/* Centered Segmented Track Switcher */}
        <div className="flex justify-center pt-1">
          <Tabs
            value={mode}
            onValueChange={(next) => {
              if (next === "smart" || next === "custom") {
                setMode(next);
              }
            }}
          >
            <TabsList className="w-full max-w-md border-border bg-secondary">
              <TabsTrigger
                value="smart"
                className="data-[state=active]:bg-primary! data-[state=active]:text-primary-foreground! data-[state=active]:shadow-xs"
              >
                {labels.tabSmart}
              </TabsTrigger>
              <TabsTrigger
                value="custom"
                className="data-[state=active]:bg-primary! data-[state=active]:text-primary-foreground! data-[state=active]:shadow-xs"
              >
                {labels.tabCustom}
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {/* URL Fallback Notice Banner */}
        {urlNotice !== null ? (
          <div
            role="status"
            className="flex items-center justify-between gap-3 rounded-lg border border-dashed border-status-caution-stroke bg-status-caution-bg px-4 py-2.5 text-sm text-status-caution-fg"
          >
            <div className="flex items-center gap-2">
              <AlertTriangleIcon className="size-4 shrink-0" aria-hidden="true" />
              <span>{urlNotice}</span>
            </div>
            <Button
              variant="ghost"
              size="icon-sm"
              className="size-7 text-status-caution-fg hover:bg-status-caution-stroke/15"
              aria-label={labels.dismiss}
              onClick={() => setUrlNotice(null)}
            >
              <XIcon className="size-4" aria-hidden="true" />
            </Button>
          </div>
        ) : null}

        {/* Export Error Banner */}
        {exportError !== null ? (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-lg border border-status-danger-stroke bg-status-danger-bg px-4 py-2.5 text-sm text-status-danger-fg"
          >
            <span>{exportError}</span>
            <Button
              variant="ghost"
              size="icon-sm"
              className="size-7 text-status-danger-fg"
              aria-label={labels.dismiss}
              onClick={() => setExportError(null)}
            >
              <XIcon className="size-4" aria-hidden="true" />
            </Button>
          </div>
        ) : null}
      </div>

      {/* Main Dual-Column Workbench Grid (Mobile Results-First: order-1 viewport, order-2 controls) */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
        {/* Right Column (Rendered First on Mobile <1024px): Sky Viewport + Diagnostics + Export Bar */}
        <section className="order-1 flex min-w-0 flex-col gap-4 lg:order-2">
          <Card variant="workbench" className="overflow-hidden">
            <CardContent className="flex flex-col gap-4 p-4 sm:p-5">
              {/* Scaled Deep-Space Sky Viewport */}
              <FovSkyViewport
                target={activeTarget}
                targetName={activeTargetName}
                frames={overlayFrames}
                rotationDeg={rotationDeg}
                onRotationChange={setRotationDeg}
                showGrid={showGrid}
                onShowGridChange={setShowGrid}
                showSkyBackground={showSkyBackground}
                onShowSkyBackgroundChange={setShowSkyBackground}
                ariaSummary={viewportAriaSummary}
                labels={labels.viewport}
              />

              {/* Track A: Per-Device Human-Readable Comparison Readout Strips */}
              {mode === "smart" && smartCompareResult !== null ? (
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold text-foreground">{labels.smartVerdictHeading}</h2>
                    <span className="font-mono text-xs text-muted-foreground tabular-nums">
                      {mosaicMode === "2x2" ? labels.mosaic2x2 : labels.mosaicOff}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5">
                    {smartCompareResult.entries.map((entry, idx) => {
                      const chIdx = (idx % 4) as FovChannelIndex;
                      const dto = smartBySlug.get(entry.item.slug);
                      const activeFovStr = formatFovCompact(entry.activeFrame.widthDeg, entry.activeFrame.heightDeg);
                      const isMosaicApplied = entry.activeModeApplied === "mosaic_2x2";

                      return (
                        <div
                          key={entry.item.slug}
                          className="flex flex-col gap-2 rounded-lg border border-border bg-secondary/35 p-3 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="flex min-w-0 items-start gap-2.5">
                            <span
                              className={cn("mt-1.5 size-3 shrink-0 rounded-full", CHANNEL_DOT_CLASSES[chIdx])}
                              style={{ backgroundColor: FOV_CHANNEL_CSS_VARS[chIdx] }}
                              aria-hidden="true"
                            />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                {dto ? (
                                  <Link
                                    href={dto.href}
                                    className="line-clamp-2 text-sm font-semibold text-foreground underline-offset-4 hover:text-brand hover:underline"
                                  >
                                    {entry.item.name}
                                  </Link>
                                ) : (
                                  <span className="line-clamp-2 text-sm font-semibold text-foreground">
                                    {entry.item.name}
                                  </span>
                                )}
                                <Badge variant="outline" className="font-mono text-[11px] tabular-nums">
                                  {entry.item.specs.apertureMm}mm f/{entry.item.specs.focalRatio.toFixed(1)}
                                </Badge>
                                {entry.item.specs.eqModeSupported ? (
                                  <Badge variant="secondary" className="text-[11px]">
                                    {labels.verdictEqReady}
                                  </Badge>
                                ) : null}
                                {entry.item.specs.totalWeightKg <= 2.2 ? (
                                  <Badge variant="secondary" className="text-[11px]">
                                    {labels.verdictPortable}
                                  </Badge>
                                ) : null}
                              </div>

                              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono text-xs text-muted-foreground tabular-nums">
                                <span>
                                  {isMosaicApplied ? labels.mosaicFov : labels.nativeFov}:{" "}
                                  <strong className="font-semibold text-foreground">{activeFovStr}</strong>
                                </span>
                                <span>
                                  {entry.pixelScaleArcsecPerPx.toFixed(2)}
                                  {labels.imageScaleUnit}
                                </span>
                                <span>
                                  {entry.item.specs.resolutionW}×{entry.item.specs.resolutionH}
                                </span>
                                <span>{formatWeightValue(entry.item.specs.totalWeightKg, unitSystem, 2)}</span>
                                {entry.item.specs.batteryHours != null ? (
                                  <span>
                                    {labels.batteryLabel}: {entry.item.specs.batteryHours.toFixed(1)}h
                                  </span>
                                ) : null}
                              </div>
                            </div>
                          </div>

                          <div className="flex shrink-0 flex-wrap items-center gap-2 pl-5 sm:flex-col sm:items-end sm:pl-0">
                            <StatusPill tone={mapVerdictToTone(entry.framingVerdict)} size="sm">
                              {`${entry.activeFrame.targetCapturedPct.toFixed(0)}% · ${
                                entry.activeFrame.isCropped ? labels.croppedTarget : labels.fitsTarget
                              }`}
                            </StatusPill>
                            <span className="text-xs text-muted-foreground">
                              {formatVerdictLabel(entry.framingVerdict)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              {/* Track B: Optical Telemetry + 5-Tier Nyquist Sampling Ruler + Image Circle Gauge */}
              {mode === "custom" && customOpticalResult !== null ? (
                <div className="flex flex-col gap-4">
                  {/* Compact Core Telemetry Metrics Strip */}
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    <div className="rounded-lg border border-border bg-secondary/35 p-3">
                      <div className="text-xs text-muted-foreground">{labels.effectiveFocalLength}</div>
                      <div className="mt-0.5 font-mono text-base font-bold text-foreground tabular-nums">
                        {customOpticalResult.effectiveFocalLengthMm.toFixed(0)} mm
                      </div>
                      <div className="font-mono text-xs text-muted-foreground tabular-nums">
                        f/{customOpticalResult.effectiveFocalRatio.toFixed(2)} (×
                        {customOpticalResult.magnificationFactor.toFixed(2)})
                      </div>
                    </div>

                    <div className="rounded-lg border border-border bg-secondary/35 p-3">
                      <div className="text-xs text-muted-foreground">{labels.nativeFov}</div>
                      <div className="mt-0.5 font-mono text-base font-bold text-foreground tabular-nums">
                        {formatFovCompact(customOpticalResult.fovWidthDeg, customOpticalResult.fovHeightDeg)}
                      </div>
                      <div className="font-mono text-xs text-muted-foreground tabular-nums">
                        {customOpticalResult.fovWidthArcmin.toFixed(1)}&prime; ×{" "}
                        {customOpticalResult.fovHeightArcmin.toFixed(1)}&prime;
                      </div>
                    </div>

                    <div className="rounded-lg border border-border bg-secondary/35 p-3">
                      <div className="text-xs text-muted-foreground">{labels.imageScale}</div>
                      <div className="mt-0.5 font-mono text-base font-bold text-foreground tabular-nums">
                        {customOpticalResult.imageScaleArcsecPerPx.toFixed(2)}
                        {labels.imageScaleUnit}
                      </div>
                      <div className="font-mono text-xs text-muted-foreground tabular-nums">
                        Bin {customOpticalResult.binning}×{customOpticalResult.binning} ·{" "}
                        {customOpticalResult.effectivePixelSizeUm.toFixed(2)} μm
                      </div>
                    </div>

                    <div className="rounded-lg border border-border bg-secondary/35 p-3">
                      <div className="text-xs text-muted-foreground">{labels.coverageLabel}</div>
                      <div className="mt-0.5 font-mono text-base font-bold text-foreground tabular-nums">
                        {customOpticalResult.targetFraming !== null
                          ? `${customOpticalResult.targetFraming.targetCapturedPct.toFixed(0)}%`
                          : "—"}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {customOpticalResult.targetFraming?.isCropped ? labels.croppedTarget : labels.fitsTarget}
                      </div>
                    </div>
                  </div>

                  {/* Neutral Internal Links to Selected Gear Specs */}
                  {selectedOtaDto || selectedReducerDto || selectedCameraDto ? (
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      {selectedOtaDto ? (
                        <Link
                          href={selectedOtaDto.href}
                          className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2.5 py-1 text-foreground transition-colors hover:border-foreground/50 hover:bg-secondary/60"
                        >
                          <span className="truncate max-w-[200px]">{selectedOtaDto.name}</span>
                          <ExternalLinkIcon className="size-3 shrink-0 text-muted-foreground" aria-hidden="true" />
                        </Link>
                      ) : null}
                      {selectedReducerDto ? (
                        <Link
                          href={selectedReducerDto.href}
                          className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2.5 py-1 text-foreground transition-colors hover:border-foreground/50 hover:bg-secondary/60"
                        >
                          <span className="truncate max-w-[200px]">{selectedReducerDto.name}</span>
                          <ExternalLinkIcon className="size-3 shrink-0 text-muted-foreground" aria-hidden="true" />
                        </Link>
                      ) : null}
                      {selectedCameraDto ? (
                        <Link
                          href={selectedCameraDto.href}
                          className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2.5 py-1 text-foreground transition-colors hover:border-foreground/50 hover:bg-secondary/60"
                        >
                          <span className="truncate max-w-[200px]">{selectedCameraDto.name}</span>
                          <ExternalLinkIcon className="size-3 shrink-0 text-muted-foreground" aria-hidden="true" />
                        </Link>
                      ) : null}
                    </div>
                  ) : null}

                  {/* 5-Tier Nyquist Sampling Ruler + Concentric Image Circle Gauge */}
                  <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                    <SamplingRuler
                      sampling={customOpticalResult.sampling}
                      currentBinning={binning}
                      onApplyBinning={setBinning}
                      heading={labels.samplingHeading}
                      tierLabels={labels.samplingTiers}
                      imageScaleLabel={labels.imageScale}
                    />

                    <ImageCircleGauge
                      sensorWidthMm={customOpticalResult.sensorWidthMm}
                      sensorHeightMm={customOpticalResult.sensorHeightMm}
                      sensorDiagonalMm={customOpticalResult.sensorDiagonalMm}
                      vignetting={customOpticalResult.vignetting}
                      labels={{
                        heading: labels.vignetteHeading,
                        imageCircleLabel: labels.imageCircleLabel,
                        sensorDiagonalLabel: labels.sensorDiagonalMm,
                        coveragePctText: labels.coverageLabel,
                        statusLabel:
                          customOpticalResult.vignetting !== null
                            ? (labels.vignetteStatus[customOpticalResult.vignetting.status] ??
                              customOpticalResult.vignetting.status)
                            : labels.undisclosed,
                        marginText:
                          customOpticalResult.vignetting !== null
                            ? `${customOpticalResult.vignetting.marginMm >= 0 ? "+" : ""}${customOpticalResult.vignetting.marginMm.toFixed(1)} mm`
                            : labels.undisclosed,
                        undisclosedNote: labels.undisclosed,
                        ariaLabel:
                          customOpticalResult.vignetting !== null
                            ? `${labels.imageCircleLabel}: ${customOpticalResult.vignetting.sensorDiagonalMm.toFixed(1)} mm / ${customOpticalResult.vignetting.imageCircleMm.toFixed(1)} mm (${customOpticalResult.vignetting.coverageRatioPct.toFixed(1)}%)`
                            : labels.undisclosed,
                      }}
                    />
                  </div>
                </div>
              ) : null}

              <Separator />

              {/* Export & Zero-Backend Share Action Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="text-xs text-muted-foreground">
                  {copiedAction === "link"
                    ? labels.shareLinkCopied
                    : copiedAction === "markdown"
                      ? labels.markdownCopied
                      : `${activeTarget.catalogCode} · ${overlayFrames.length} ${
                          mode === "smart" ? labels.tabSmart : labels.tabCustom
                        }`}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="outline" size="sm" onClick={() => void handleCopyShareLink()}>
                    {copiedAction === "link" ? (
                      <CheckIcon className="size-4 text-status-safe-fg" aria-hidden="true" />
                    ) : (
                      <CopyIcon className="size-4" aria-hidden="true" />
                    )}
                    <span>{copiedAction === "link" ? labels.copied : labels.copyShareLink}</span>
                  </Button>

                  <Button variant="outline" size="sm" onClick={() => void handleCopyMarkdown()}>
                    {copiedAction === "markdown" ? (
                      <CheckIcon className="size-4 text-status-safe-fg" aria-hidden="true" />
                    ) : (
                      <FileCodeIcon className="size-4" aria-hidden="true" />
                    )}
                    <span>{copiedAction === "markdown" ? labels.copied : labels.copyMarkdown}</span>
                  </Button>

                  <Button
                    variant="brand"
                    size="sm"
                    loading={isExportingPng}
                    className="min-w-[126px]"
                    onClick={() => void handleExportPng()}
                  >
                    {!isExportingPng ? <DownloadIcon className="size-4" aria-hidden="true" /> : null}
                    <span>{isExportingPng ? labels.exporting : labels.exportPng}</span>
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </section>

        {/* Left Sticky Control Column (360px on Desktop >=1024px, Below Results on Mobile) */}
        <aside className="order-2 flex flex-col gap-4 lg:sticky lg:top-[88px] lg:order-1">
          <Card variant="workbench">
            <CardHeader className="px-4 py-3.5">
              <CardTitle className="text-base leading-snug font-semibold">
                {mode === "smart" ? labels.tabSmart : labels.tabCustom}
              </CardTitle>
            </CardHeader>

            <CardContent className="flex flex-col gap-4 p-4">
              {/* Quick Scene Presets */}
              <div className="flex flex-col gap-2">
                <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  {labels.quickPresetsLabel}
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {quickScenarios.map((scenario) => (
                    <button
                      key={scenario.id}
                      type="button"
                      onClick={scenario.apply}
                      className={cn(
                        "truncate rounded-lg border px-2.5 py-1.5 text-left text-xs transition-colors",
                        scenario.active
                          ? "border-primary bg-primary font-semibold text-primary-foreground"
                          : "border-border bg-secondary/45 font-medium text-foreground hover:border-foreground/40 hover:bg-secondary",
                      )}
                    >
                      {scenario.label}
                    </button>
                  ))}
                </div>
              </div>

              <Separator />

              {/* Celestial Target Capsule Picker */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    {labels.targetLabel}
                  </label>
                  <span className="font-mono text-xs text-muted-foreground tabular-nums">
                    {activeTarget.angularWidthArcmin}&prime; × {activeTarget.angularHeightArcmin}&prime;
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5" role="group" aria-label={labels.targetLabel}>
                  {DEEP_SKY_TARGETS.map((target) => {
                    const active = target.id === activeTarget.id;
                    return (
                      <button
                        key={target.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setTargetId(target.id)}
                        className={cn(
                          "rounded-full border px-2.5 py-1 text-xs transition-colors",
                          active
                            ? "border-primary bg-primary font-semibold text-primary-foreground"
                            : "border-input bg-card font-medium text-foreground hover:border-foreground/50 hover:bg-secondary/60",
                        )}
                      >
                        {target.catalogCode}
                      </button>
                    );
                  })}
                </div>
              </div>

              <Separator />

              {/* Track A Controls: Smart Telescopes + 2x2 Mosaic */}
              {mode === "smart" ? (
                <>
                  <div className="flex flex-col gap-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                        {labels.equipmentListTemplate.replace("{count}", String(smartSlugs.length))}
                      </span>
                      <span className="font-mono text-xs text-muted-foreground tabular-nums">
                        {smartSlugs.length}/{MAX_SMART_COMPARE_ITEMS}
                      </span>
                    </div>

                    <div className="flex flex-col gap-2">
                      {smartSlugs.map((slug, idx) => {
                        const chIdx = (idx % 4) as FovChannelIndex;
                        return (
                          <div key={`${slug}-${String(idx)}`} className="flex items-center gap-1.5">
                            <span
                              className={cn("size-3 shrink-0 rounded-full", CHANNEL_DOT_CLASSES[chIdx])}
                              style={{ backgroundColor: FOV_CHANNEL_CSS_VARS[chIdx] }}
                              aria-hidden="true"
                            />
                            <Select value={slug} onValueChange={(next) => handleReplaceSmartScope(idx, next)}>
                              <SelectTrigger size="sm" className="w-full min-w-0 flex-1">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {(() => {
                                  const currentScope = smartBySlug.get(slug);
                                  const options =
                                    currentScope !== undefined && currentScope.lifecycleStatus !== "active"
                                      ? [currentScope, ...activeSmartTelescopes]
                                      : activeSmartTelescopes;
                                  return options.map((scope) => {
                                    const usedElsewhere = smartSlugs.includes(scope.slug) && scope.slug !== slug;
                                    return (
                                      <SelectItem key={scope.slug} value={scope.slug} disabled={usedElsewhere}>
                                        {scope.name} ({scope.specs.nativeFovWdeg.toFixed(2)}°×
                                        {scope.specs.nativeFovHdeg.toFixed(2)}°)
                                      </SelectItem>
                                    );
                                  });
                                })()}
                              </SelectContent>
                            </Select>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              className="size-8 shrink-0 text-muted-foreground hover:text-status-danger-fg"
                              aria-label={labels.removeEquipment}
                              disabled={smartSlugs.length <= 1}
                              onClick={() => handleRemoveSmartScope(idx)}
                            >
                              <Trash2Icon className="size-3.5" aria-hidden="true" />
                            </Button>
                          </div>
                        );
                      })}
                    </div>

                    {smartSlugs.length < MAX_SMART_COMPARE_ITEMS ? (
                      <div className="flex items-center gap-1.5 pt-0.5">
                        <PlusIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                        <Select value={addSmartSelectValue} onValueChange={handleAddSmartScope}>
                          <SelectTrigger size="sm" className="w-full flex-1 border-dashed">
                            <SelectValue placeholder={labels.addEquipment} />
                          </SelectTrigger>
                          <SelectContent>
                            {availableSmartToAdd.map((scope) => (
                              <SelectItem key={scope.slug} value={scope.slug}>
                                {scope.name} ({scope.specs.apertureMm}mm)
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground">{labels.maxEquipmentHint}</p>
                    )}
                  </div>

                  <Separator />

                  {/* 2x2 Mosaic Mode Switch */}
                  <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-secondary/40 px-3 py-2.5">
                    <div className="min-w-0">
                      <label htmlFor="fov-mosaic-switch" className="text-sm font-medium text-foreground">
                        {labels.mosaicMode}
                      </label>
                      <p className="text-xs text-muted-foreground">
                        {mosaicMode === "2x2" ? labels.mosaic2x2 : labels.mosaicOff}
                      </p>
                    </div>
                    <Switch
                      id="fov-mosaic-switch"
                      checked={mosaicMode === "2x2"}
                      onCheckedChange={(checked) => setMosaicMode(checked ? "2x2" : "native")}
                    />
                  </div>
                </>
              ) : (
                /* Track B Controls: OTA + Reducer + Camera + Binning + Seeing */
                <>
                  {/* Telescope (OTA) Picker or Custom Inputs */}
                  <div className="flex flex-col gap-2">
                    <label className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                      {labels.customOta}
                    </label>
                    <Select
                      value={otaMode === "custom" ? CUSTOM_OPTION_VALUE : otaSlug}
                      onValueChange={(val) => {
                        if (val === CUSTOM_OPTION_VALUE) {
                          setOtaMode("custom");
                        } else {
                          setOtaMode("catalog");
                          setOtaSlug(val);
                        }
                      }}
                    >
                      <SelectTrigger size="sm" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={CUSTOM_OPTION_VALUE}>{labels.customInputOption}</SelectItem>
                        {(() => {
                          const currentOta = otaMode === "catalog" ? otaBySlug.get(otaSlug) : undefined;
                          const options =
                            currentOta !== undefined && currentOta.lifecycleStatus !== "active"
                              ? [currentOta, ...activeOtas]
                              : activeOtas;
                          return options.map((ota) => (
                            <SelectItem key={ota.slug} value={ota.slug}>
                              {ota.name} ({ota.specs.apertureMm}/{ota.specs.focalLengthMm}mm)
                            </SelectItem>
                          ));
                        })()}
                      </SelectContent>
                    </Select>

                    {otaMode === "custom" ? (
                      <div className="grid grid-cols-3 gap-2 pt-1">
                        <div className="flex flex-col gap-1">
                          <label className="text-[11px] text-muted-foreground">{labels.apertureMm}</label>
                          <Input
                            type="number"
                            min={10}
                            max={1500}
                            step="1"
                            value={customApertureStr}
                            aria-invalid={customApertureVal === null}
                            onChange={(e) => setCustomApertureStr(e.target.value)}
                          />
                        </div>
                        <div className="flex flex-col gap-1">
                          <label className="text-[11px] text-muted-foreground">{labels.focalLengthMm}</label>
                          <Input
                            type="number"
                            min={10}
                            max={15000}
                            step="1"
                            value={customFocalLengthStr}
                            aria-invalid={customFocalLengthVal === null}
                            onChange={(e) => setCustomFocalLengthStr(e.target.value)}
                          />
                        </div>
                        <div className="flex flex-col gap-1">
                          <label className="text-[11px] text-muted-foreground">{labels.imageCircleMmLabel}</label>
                          <Input
                            type="number"
                            min={5}
                            max={150}
                            step="1"
                            value={customImageCircleStr}
                            aria-invalid={customImageCircleStr.trim() !== "" && customImageCircleVal === null}
                            onChange={(e) => setCustomImageCircleStr(e.target.value)}
                          />
                        </div>
                      </div>
                    ) : null}
                  </div>

                  {/* Reducer / Barlow Selector or Custom Multiplier */}
                  <div className="flex flex-col gap-2">
                    <label className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                      {labels.reducerLabel}
                    </label>
                    <Select
                      value={
                        reducerMode === "none"
                          ? NONE_REDUCER_VALUE
                          : reducerMode === "custom"
                            ? CUSTOM_OPTION_VALUE
                            : reducerSlug
                      }
                      onValueChange={(val) => {
                        if (val === NONE_REDUCER_VALUE) {
                          setReducerMode("none");
                          setReducerSlug("");
                        } else if (val === CUSTOM_OPTION_VALUE) {
                          setReducerMode("custom");
                        } else {
                          setReducerMode("catalog");
                          setReducerSlug(val);
                        }
                      }}
                    >
                      <SelectTrigger size="sm" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NONE_REDUCER_VALUE}>{labels.noReducer}</SelectItem>
                        <SelectItem value={CUSTOM_OPTION_VALUE}>{labels.customInputOption}</SelectItem>
                        {sortedReducers.map((red) => (
                          <SelectItem key={red.slug} value={red.slug}>
                            {red.name} (×{red.magnificationFactor.toFixed(2)})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>

                    {reducerMode === "custom" ? (
                      <div className="flex flex-col gap-1 pt-1">
                        <label className="text-[11px] text-muted-foreground">{labels.magnificationFactor}</label>
                        <Input
                          type="number"
                          min={0.2}
                          max={10}
                          step="0.05"
                          value={customMagStr}
                          aria-invalid={customMagVal === null}
                          onChange={(e) => setCustomMagStr(e.target.value)}
                        />
                      </div>
                    ) : null}
                  </div>

                  {/* Camera Selector or Custom Sensor Inputs */}
                  <div className="flex flex-col gap-2">
                    <label className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                      {labels.customCamera}
                    </label>
                    <Select
                      value={cameraMode === "custom" ? CUSTOM_OPTION_VALUE : cameraSlug}
                      onValueChange={(val) => {
                        if (val === CUSTOM_OPTION_VALUE) {
                          setCameraMode("custom");
                        } else {
                          setCameraMode("catalog");
                          setCameraSlug(val);
                        }
                      }}
                    >
                      <SelectTrigger size="sm" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={CUSTOM_OPTION_VALUE}>{labels.customInputOption}</SelectItem>
                        {(() => {
                          const currentCam = cameraMode === "catalog" ? cameraBySlug.get(cameraSlug) : undefined;
                          const options =
                            currentCam !== undefined && currentCam.lifecycleStatus !== "active"
                              ? [currentCam, ...activeCameras]
                              : activeCameras;
                          return options.map((cam) => (
                            <SelectItem key={cam.slug} value={cam.slug}>
                              {cam.name} ({cam.specs.sensorWidthMm.toFixed(1)}×{cam.specs.sensorHeightMm.toFixed(1)}mm,{" "}
                              {cam.specs.pixelSizeUm}μm)
                            </SelectItem>
                          ));
                        })()}
                      </SelectContent>
                    </Select>

                    {cameraMode === "custom" ? (
                      <div className="grid grid-cols-3 gap-2 pt-1">
                        <div className="flex flex-col gap-1">
                          <label className="text-[11px] text-muted-foreground">{labels.sensorWidthMm}</label>
                          <Input
                            type="number"
                            min={1}
                            max={100}
                            step="0.1"
                            value={customSensorWStr}
                            aria-invalid={customSensorWVal === null}
                            onChange={(e) => setCustomSensorWStr(e.target.value)}
                          />
                        </div>
                        <div className="flex flex-col gap-1">
                          <label className="text-[11px] text-muted-foreground">{labels.sensorHeightMm}</label>
                          <Input
                            type="number"
                            min={1}
                            max={100}
                            step="0.1"
                            value={customSensorHStr}
                            aria-invalid={customSensorHVal === null}
                            onChange={(e) => setCustomSensorHStr(e.target.value)}
                          />
                        </div>
                        <div className="flex flex-col gap-1">
                          <label className="text-[11px] text-muted-foreground">{labels.pixelSizeUm}</label>
                          <Input
                            type="number"
                            min={0.5}
                            max={30}
                            step="0.01"
                            value={customPixelUmStr}
                            aria-invalid={customPixelUmVal === null}
                            onChange={(e) => setCustomPixelUmStr(e.target.value)}
                          />
                        </div>
                      </div>
                    ) : null}
                  </div>

                  {/* Binning & Seeing Controls */}
                  <div className="grid grid-cols-1 gap-3">
                    <div className="flex flex-col gap-1.5">
                      <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                        {labels.binning}
                      </span>
                      <div className="grid grid-cols-4 gap-1.5" role="group" aria-label={labels.binning}>
                        {BINNING_OPTIONS.map((factor) => {
                          const active = binning === factor;
                          return (
                            <button
                              key={factor}
                              type="button"
                              aria-pressed={active}
                              onClick={() => setBinning(factor)}
                              className={cn(
                                "rounded-md border py-1.5 font-mono text-xs font-semibold tabular-nums transition-colors",
                                active
                                  ? "border-primary bg-primary text-primary-foreground"
                                  : "border-input bg-card text-foreground hover:border-foreground/50 hover:bg-secondary/60",
                              )}
                            >
                              {factor}×{factor}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                        {labels.seeingLabel}
                      </span>
                      <div className="grid grid-cols-3 gap-1.5" role="group" aria-label={labels.seeingLabel}>
                        {SEEING_PRESETS_ARCSEC.map((preset) => {
                          const active = Math.abs(seeingArcsec - preset) < 0.05;
                          const presetLabel =
                            preset === 1.5
                              ? labels.seeingExcellent
                              : preset === 2.5
                                ? labels.seeingAverage
                                : labels.seeingCity;
                          return (
                            <button
                              key={preset}
                              type="button"
                              aria-pressed={active}
                              onClick={() => setSeeingArcsec(preset)}
                              className={cn(
                                "rounded-md border px-2 py-1.5 text-center text-xs transition-colors",
                                active
                                  ? "border-primary bg-primary font-semibold text-primary-foreground"
                                  : "border-input bg-card font-medium text-foreground hover:border-foreground/50 hover:bg-secondary/60",
                              )}
                            >
                              {presetLabel}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </>
              )}

              <Separator />

              {/* Framing Rotation Slider (0-359 deg, 0ms instant SVG sync) */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    {labels.rotationLabel}
                  </label>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-xs font-semibold text-foreground tabular-nums">{rotationDeg}°</span>
                    {rotationDeg !== 0 ? (
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="size-6 rounded-full"
                        aria-label={labels.resetRotation}
                        onClick={() => setRotationDeg(0)}
                      >
                        <RotateCcwIcon className="size-3" aria-hidden="true" />
                      </Button>
                    ) : null}
                  </div>
                </div>
                <Slider
                  value={[rotationDeg]}
                  min={0}
                  max={359}
                  step={1}
                  aria-label={labels.rotationLabel}
                  onValueChange={(vals) => {
                    const first = vals[0];
                    if (first !== undefined) {
                      setRotationDeg(first);
                    }
                  }}
                />
              </div>
            </CardContent>
          </Card>

          {/* Compact Target Quick-Reference Card (Balances Left & Right Column Height) */}
          <Card variant="workbench">
            <CardHeader className="flex-row items-center justify-between gap-2 px-4 py-3">
              <CardTitle className="text-sm leading-snug font-semibold">{labels.targetOverviewHeading}</CardTitle>
              <span className="rounded-full border border-border bg-secondary px-2 py-0.5 font-mono text-[11px] font-semibold text-foreground">
                {activeTarget.catalogCode}
              </span>
            </CardHeader>
            <CardContent className="space-y-2.5 p-4 pt-3 text-xs">
              <div className="font-medium text-foreground">{activeTargetName}</div>
              <dl className="divide-y divide-border/70">
                <div className="flex items-baseline justify-between gap-3 py-1.5">
                  <dt className="text-muted-foreground">{labels.targetTypeLabel}</dt>
                  <dd className="text-right font-medium text-foreground">
                    {labels.targetCategories[activeTarget.category] ?? activeTarget.category.replace(/_/g, " ")}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-3 py-1.5">
                  <dt className="text-muted-foreground">{labels.targetSizeLabel}</dt>
                  <dd className="font-mono font-semibold text-foreground tabular-nums">
                    {activeTarget.angularWidthArcmin}&prime; × {activeTarget.angularHeightArcmin}&prime; (
                    {activeTarget.angularWidthDeg.toFixed(2)}° × {activeTarget.angularHeightDeg.toFixed(2)}°)
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-3 py-1.5">
                  <dt className="text-muted-foreground">{labels.targetMagLabel}</dt>
                  <dd className="font-mono font-semibold text-foreground tabular-nums">
                    {activeTarget.magnitude.toFixed(1)} mag
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-3 py-1.5">
                  <dt className="text-muted-foreground">{labels.targetCoordsLabel}</dt>
                  <dd className="font-mono text-right text-foreground tabular-nums">
                    {activeTarget.raDisplay === "Ephemeris"
                      ? activeTarget.raDisplay
                      : `${activeTarget.raDisplay} · ${activeTarget.decDisplay}`}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-3 pt-1.5">
                  <dt className="text-muted-foreground">{labels.targetFocalRangeLabel}</dt>
                  <dd className="font-mono font-semibold text-foreground tabular-nums">
                    {activeTarget.recommendedFocalLengthMm.min}–{activeTarget.recommendedFocalLengthMm.max} mm
                  </dd>
                </div>
              </dl>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
