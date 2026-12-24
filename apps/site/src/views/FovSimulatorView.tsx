import type { Metadata } from "next";
import { JsonLd } from "@/components/shell";
import { FovSimulatorClient } from "@/features/fov-simulator/FovSimulatorClient";
import type {
  CleanCameraDto,
  CleanOtaDto,
  CleanReducerDto,
  CleanSmartScopeDto,
  FovSimulatorLabels,
} from "@/features/fov-simulator/fov-types";
import { getBrandById, getGearPath, getItemsByCategory, getTranslator, localizePath } from "@/lib/data";
import { buildBreadcrumbJsonLd, buildPageMetadata, buildWebApplicationJsonLd } from "@/lib/seo";
import type { CameraItem, Locale, OpticalAccessoryItem, OtaItem, SmartTelescopeItem } from "@/lib/types";

const MICRO_UI_LABELS: Readonly<
  Record<
    Locale,
    {
      readonly customInputOption: string;
      readonly zoomLabel: string;
      readonly fitView: string;
      readonly dragToRotate: string;
      readonly targetIc1805: string;
      readonly targetM51: string;
    }
  >
> = {
  en: {
    customInputOption: "Custom specs...",
    zoomLabel: "Zoom",
    fitView: "Fit",
    dragToRotate: "Drag handle to rotate framing",
    targetIc1805: "IC 1805 Heart Nebula",
    targetM51: "M51 Whirlpool Galaxy",
  },
  de: {
    customInputOption: "Benutzerdefinierte Werte...",
    zoomLabel: "Zoom",
    fitView: "Anpassen",
    dragToRotate: "Griff zum Drehen ziehen",
    targetIc1805: "IC 1805 Herznebel",
    targetM51: "M51 Whirlpool-Galaxie",
  },
  fr: {
    customInputOption: "Paramètres personnalisés...",
    zoomLabel: "Zoom",
    fitView: "Ajuster",
    dragToRotate: "Glisser pour pivoter le cadrage",
    targetIc1805: "IC 1805 Nébuleuse du Cœur",
    targetM51: "M51 Galaxie du Tourbillon",
  },
  es: {
    customInputOption: "Parámetros personalizados...",
    zoomLabel: "Zoom",
    fitView: "Ajustar",
    dragToRotate: "Arrastra para rotar el encuadre",
    targetIc1805: "IC 1805 Nebulosa del Corazón",
    targetM51: "M51 Galaxia del Remolino",
  },
  ja: {
    customInputOption: "カスタム入力...",
    zoomLabel: "ズーム",
    fitView: "自動調整",
    dragToRotate: "ドラッグして構図を回転",
    targetIc1805: "IC 1805 ハート星雲",
    targetM51: "M51 子持ち銀河",
  },
  zh: {
    customInputOption: "自定义光学参数...",
    zoomLabel: "缩放",
    fitView: "适配",
    dragToRotate: "拖动手柄旋转构图",
    targetIc1805: "IC 1805 心脏星云",
    targetM51: "M51 涡状星系",
  },
};

export function buildFovSimulatorMetadata(locale: Locale): Metadata {
  const { t } = getTranslator(locale);
  return buildPageMetadata({
    locale,
    pathname: "/fov-simulator",
    title: `${t("fov.pageTitle")} | ${t("site.title")}`,
    description: t("fov.pageSubtitle"),
  });
}

function buildCleanSmartScopes(locale: Locale): CleanSmartScopeDto[] {
  const items = getItemsByCategory("smart_telescope") as SmartTelescopeItem[];
  return items
    .map((item) => ({
      id: item.id,
      slug: item.slug,
      name: item.name,
      brandName: getBrandById(item.brandId)?.name ?? "",
      href: getGearPath(item, locale),
      lifecycleStatus: item.lifecycleStatus,
      specs: item.specs,
    }))
    .sort((a, b) => {
      const aActive = a.lifecycleStatus === "active" ? 0 : 1;
      const bActive = b.lifecycleStatus === "active" ? 0 : 1;
      if (aActive !== bActive) {
        return aActive - bActive;
      }
      return a.name.localeCompare(b.name);
    });
}

function buildCleanOtas(locale: Locale): CleanOtaDto[] {
  const items = getItemsByCategory("ota") as OtaItem[];
  return items
    .map((item) => ({
      id: item.id,
      slug: item.slug,
      name: item.name,
      brandName: getBrandById(item.brandId)?.name ?? "",
      href: getGearPath(item, locale),
      lifecycleStatus: item.lifecycleStatus,
      specs: {
        opticalDesign: item.specs.opticalDesign,
        apertureMm: item.specs.apertureMm,
        focalLengthMm: item.specs.focalLengthMm,
        focalRatio: item.specs.focalRatio,
        imageCircleMm: item.specs.imageCircleMm,
        conditionalReducerSlugs: item.specs.conditionalReducerSlugs,
      },
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

function buildCleanReducers(locale: Locale): CleanReducerDto[] {
  const items = getItemsByCategory("optical_accessory") as OpticalAccessoryItem[];
  return items
    .filter(
      (item) =>
        (item.specs.accessoryType === "reducer_flattener" || item.specs.accessoryType === "barlow") &&
        item.specs.magnificationFactor !== undefined &&
        item.specs.magnificationFactor !== null,
    )
    .map((item) => ({
      id: item.id,
      slug: item.slug,
      name: item.name,
      brandName: getBrandById(item.brandId)?.name ?? "",
      href: getGearPath(item, locale),
      accessoryType: item.specs.accessoryType,
      magnificationFactor: item.specs.magnificationFactor ?? 1,
      compatibleOtaSlugs: item.specs.compatibleOtaSlugs,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

function buildCleanCameras(locale: Locale): CleanCameraDto[] {
  const items = getItemsByCategory("camera") as CameraItem[];
  return items
    .map((item) => ({
      id: item.id,
      slug: item.slug,
      name: item.name,
      brandName: getBrandById(item.brandId)?.name ?? "",
      href: getGearPath(item, locale),
      lifecycleStatus: item.lifecycleStatus,
      specs: {
        cameraType: item.specs.cameraType,
        colorType: item.specs.colorType,
        sensorName: item.specs.sensorName,
        sensorWidthMm: item.specs.sensorWidthMm,
        sensorHeightMm: item.specs.sensorHeightMm,
        diagonalMm: item.specs.diagonalMm,
        resolutionW: item.specs.resolutionW,
        resolutionH: item.specs.resolutionH,
        pixelSizeUm: item.specs.pixelSizeUm,
      },
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export interface FovSimulatorViewProps {
  readonly locale: Locale;
}

export function FovSimulatorView({ locale }: FovSimulatorViewProps) {
  const { t } = getTranslator(locale);
  const micro = MICRO_UI_LABELS[locale];

  const smartTelescopes = buildCleanSmartScopes(locale);
  const otas = buildCleanOtas(locale);
  const reducers = buildCleanReducers(locale);
  const cameras = buildCleanCameras(locale);

  const labels: FovSimulatorLabels = {
    pageTitle: t("fov.pageTitle"),
    pageSubtitle: t("fov.pageSubtitle"),
    cleanBadge: t("fov.cleanBadge"),
    rigBuilderLinkLabel: t("nav.rigBuilder"),
    tabSmart: t("fov.tabSmart"),
    tabCustom: t("fov.tabCustom"),
    targetLabel: t("fov.targetLabel"),
    targetNames: {
      m31: t("fov.targetM31"),
      m42: t("fov.targetM42"),
      m45: t("fov.targetM45"),
      ngc7000: t("fov.targetNgc7000"),
      ngc2244: t("fov.targetNgc2244"),
      "full-moon": t("fov.targetMoon"),
      ic1805: micro.targetIc1805,
      m51: micro.targetM51,
    },
    equipmentListTemplate: t("fov.equipmentList", { count: "{count}" }),
    addEquipment: t("fov.addEquipment"),
    removeEquipment: t("fov.removeEquipment"),
    maxEquipmentHint: t("fov.maxEquipmentHint"),
    mosaicMode: t("fov.mosaicMode"),
    mosaicOff: t("fov.mosaicOff"),
    mosaic2x2: t("fov.mosaic2x2"),
    nativeFov: t("fov.nativeFov"),
    mosaicFov: t("fov.mosaicFov"),
    rotationLabel: t("fov.rotationLabel"),
    resetRotation: t("fov.resetRotation"),
    coverageLabel: t("fov.coverageLabel"),
    fitsTarget: t("fov.fitsTarget"),
    croppedTarget: t("fov.croppedTarget"),
    customOta: t("fov.customOta"),
    customCamera: t("fov.customCamera"),
    reducerLabel: t("rig.reducerLabel"),
    noReducer: t("rig.noReducer"),
    customInputOption: micro.customInputOption,
    focalLengthMm: t("fov.focalLengthMm"),
    apertureMm: t("fov.apertureMm"),
    imageCircleMmLabel: `${t("spec.imageCircle")} (mm)`,
    magnificationFactor: t("fov.magnificationFactor"),
    effectiveFocalLength: t("fov.effectiveFocalLength"),
    effectiveFocalRatio: t("fov.effectiveFocalRatio"),
    sensorWidthMm: t("fov.sensorWidthMm"),
    sensorHeightMm: t("fov.sensorHeightMm"),
    sensorDiagonalMm: t("fov.sensorDiagonalMm"),
    pixelSizeUm: t("fov.pixelSizeUm"),
    resolution: t("fov.resolution"),
    binning: t("fov.binning"),
    seeingLabel: t("fov.seeingLabel"),
    seeingExcellent: t("fov.seeingExcellent"),
    seeingAverage: t("fov.seeingAverage"),
    seeingCity: t("fov.seeingCity"),
    imageScale: t("fov.imageScale"),
    imageScaleUnit: t("fov.imageScaleUnit"),
    samplingHeading: t("fov.samplingHeading"),
    samplingTiers: {
      severely_oversampled: t("fov.sampling.severely_oversampled"),
      oversampled: t("fov.sampling.oversampled"),
      optimal: t("fov.sampling.optimal"),
      undersampled: t("fov.sampling.undersampled"),
      severely_undersampled: t("fov.sampling.severely_undersampled"),
    },
    imageCircleLabel: t("fov.imageCircleLabel"),
    vignetteHeading: t("fov.vignetteHeading"),
    vignetteStatus: {
      safe: t("fov.vignette.safe"),
      caution: t("fov.vignette.caution"),
      danger: t("fov.vignette.danger"),
    },
    smartVerdictHeading: t("fov.smartVerdictHeading"),
    verdictFitsNative: t("fov.verdict.fitsNative"),
    verdictFitsMosaic: t("fov.verdict.fitsMosaic"),
    verdictTightCrop: t("fov.verdict.tightCrop"),
    verdictEqReady: t("fov.verdict.eqReady"),
    verdictPortable: t("fov.verdict.portable"),
    viewSpecs: t("common.viewDetails"),
    openInRig: t("common.openInRig"),
    copyShareLink: t("common.copyShareLink"),
    copyMarkdown: t("common.copyMarkdown"),
    exportPng: t("common.exportPng"),
    exporting: t("common.exporting"),
    copied: t("common.copied"),
    shareLinkCopied: t("rig.shareLinkCopied"),
    markdownCopied: t("rig.markdownCopied"),
    pngExported: t("rig.pngExported"),
    errorRecoveredFallback: t("common.errorRecoveredFallback"),
    errorExportFailed: t("common.errorExportFailed"),
    undisclosed: t("missing.undisclosed"),
    weightLabel: t("common.weight"),
    batteryLabel: t("spec.batteryHours"),
    dismiss: t("common.close"),
    viewport: {
      gridToggle: t("fov.gridToggle"),
      skyBgToggle: t("fov.skyBgToggle"),
      rotationLabel: t("fov.rotationLabel"),
      resetRotation: t("fov.resetRotation"),
      zoomLabel: micro.zoomLabel,
      fitView: micro.fitView,
      mosaicShort: "2×2",
      dragToRotate: micro.dragToRotate,
    },
  };

  const webAppJsonLd = buildWebApplicationJsonLd({
    name: t("fov.pageTitle"),
    description: t("fov.pageSubtitle"),
    locale,
    pathname: "/fov-simulator",
    applicationCategory: "ScienceApplication",
  });

  const breadcrumbJsonLd = buildBreadcrumbJsonLd(
    [
      { name: t("nav.home"), pathname: "/" },
      { name: t("nav.fovSimulator"), pathname: "/fov-simulator" },
    ],
    locale,
  );

  return (
    <>
      <JsonLd data={[webAppJsonLd, breadcrumbJsonLd]} />
      <FovSimulatorClient
        locale={locale}
        rigBuilderHref={localizePath(locale, "/rig-builder")}
        smartTelescopes={smartTelescopes}
        otas={otas}
        reducers={reducers}
        cameras={cameras}
        labels={labels}
      />
    </>
  );
}
