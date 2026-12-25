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
    quickPresetsLabel: "Quick Scenarios",
    presetM31Smart: "M31 Smart Compare",
    presetM42Orion: "M42 Orion",
    presetNgc7000Wide: "NGC 7000 Wide",
    presetCustomWide: "RedCat 51 + ASI2600",
    targetOverviewHeading: "Target Reference",
    targetTypeLabel: "Object Type",
    targetSizeLabel: "Angular Size",
    targetMagLabel: "Magnitude",
    targetCoordsLabel: "Coordinates",
    targetFocalRangeLabel: "Typical Focal",
    targetCategories: {
      galaxy: "Spiral Galaxy",
      emission_nebula: "Emission Nebula",
      reflection_nebula: "Reflection Nebula",
      open_cluster: "Open Cluster",
      globular_cluster: "Globular Cluster",
      supernova_remnant: "Supernova Remnant",
      solar_system: "Solar System",
    },
  },
  de: {
    customInputOption: "Benutzerdefinierte Werte...",
    zoomLabel: "Zoom",
    fitView: "Anpassen",
    dragToRotate: "Griff zum Drehen ziehen",
    targetIc1805: "IC 1805 Herznebel",
    targetM51: "M51 Whirlpool-Galaxie",
    quickPresetsLabel: "Schnell-Szenarien",
    presetM31Smart: "M31 Smart-Vergleich",
    presetM42Orion: "M42 Orion",
    presetNgc7000Wide: "NGC 7000 Weitfeld",
    presetCustomWide: "RedCat 51 + ASI2600",
    targetOverviewHeading: "Objekt-Übersicht",
    targetTypeLabel: "Objekttyp",
    targetSizeLabel: "Winkelgröße",
    targetMagLabel: "Helligkeit",
    targetCoordsLabel: "Koordinaten",
    targetFocalRangeLabel: "Empf. Brennweite",
    targetCategories: {
      galaxy: "Spiralgalaxie",
      emission_nebula: "Emissionsnebel",
      reflection_nebula: "Reflexionsnebel",
      open_cluster: "Offener Sternhaufen",
      globular_cluster: "Kugelsternhaufen",
      supernova_remnant: "Supernovaüberrest",
      solar_system: "Sonnensystem",
    },
  },
  fr: {
    customInputOption: "Paramètres personnalisés...",
    zoomLabel: "Zoom",
    fitView: "Ajuster",
    dragToRotate: "Glisser pour pivoter le cadrage",
    targetIc1805: "IC 1805 Nébuleuse du Cœur",
    targetM51: "M51 Galaxie du Tourbillon",
    quickPresetsLabel: "Scénarios rapides",
    presetM31Smart: "M31 Comparatif Smart",
    presetM42Orion: "M42 Orion",
    presetNgc7000Wide: "NGC 7000 Grand champ",
    presetCustomWide: "RedCat 51 + ASI2600",
    targetOverviewHeading: "Fiche de la cible",
    targetTypeLabel: "Type d'objet",
    targetSizeLabel: "Taille angulaire",
    targetMagLabel: "Magnitude",
    targetCoordsLabel: "Coordonnées",
    targetFocalRangeLabel: "Focale typique",
    targetCategories: {
      galaxy: "Galaxie spirale",
      emission_nebula: "Nébuleuse en émission",
      reflection_nebula: "Nébuleuse par réflexion",
      open_cluster: "Amas ouvert",
      globular_cluster: "Amas globulaire",
      supernova_remnant: "Rémanent de supernova",
      solar_system: "Système solaire",
    },
  },
  es: {
    customInputOption: "Parámetros personalizados...",
    zoomLabel: "Zoom",
    fitView: "Ajustar",
    dragToRotate: "Arrastra para rotar el encuadre",
    targetIc1805: "IC 1805 Nebulosa del Corazón",
    targetM51: "M51 Galaxia del Remolino",
    quickPresetsLabel: "Escenarios rápidos",
    presetM31Smart: "M31 Comparativa Smart",
    presetM42Orion: "M42 Orión",
    presetNgc7000Wide: "NGC 7000 Campo amplio",
    presetCustomWide: "RedCat 51 + ASI2600",
    targetOverviewHeading: "Referencia del objeto",
    targetTypeLabel: "Tipo",
    targetSizeLabel: "Tamaño angular",
    targetMagLabel: "Magnitud",
    targetCoordsLabel: "Coordenadas",
    targetFocalRangeLabel: "Focal típica",
    targetCategories: {
      galaxy: "Galaxia espiral",
      emission_nebula: "Nebulosa de emisión",
      reflection_nebula: "Nebulosa de reflexión",
      open_cluster: "Cúmulo abierto",
      globular_cluster: "Cúmulo globular",
      supernova_remnant: "Remanente de supernova",
      solar_system: "Sistema solar",
    },
  },
  ja: {
    customInputOption: "カスタム入力...",
    zoomLabel: "ズーム",
    fitView: "自動調整",
    dragToRotate: "ドラッグして構図を回転",
    targetIc1805: "IC 1805 ハート星雲",
    targetM51: "M51 子持ち銀河",
    quickPresetsLabel: "クイック構成",
    presetM31Smart: "M31 スマート比較",
    presetM42Orion: "M42 オリオン",
    presetNgc7000Wide: "NGC 7000 広角",
    presetCustomWide: "RedCat 51 + ASI2600",
    targetOverviewHeading: "天体リファレンス",
    targetTypeLabel: "天体種別",
    targetSizeLabel: "視直径",
    targetMagLabel: "視等級",
    targetCoordsLabel: "赤経 / 赤緯",
    targetFocalRangeLabel: "推奨焦点距離",
    targetCategories: {
      galaxy: "渦巻銀河",
      emission_nebula: "散光星雲",
      reflection_nebula: "反射星雲",
      open_cluster: "散開星団",
      globular_cluster: "球状星団",
      supernova_remnant: "超新星残骸",
      solar_system: "太陽系天体",
    },
  },
  zh: {
    customInputOption: "自定义光学参数...",
    zoomLabel: "缩放",
    fitView: "适配",
    dragToRotate: "拖动手柄旋转构图",
    targetIc1805: "IC 1805 心脏星云",
    targetM51: "M51 涡状星系",
    quickPresetsLabel: "快捷场景",
    presetM31Smart: "M31 智能镜对比",
    presetM42Orion: "M42 猎户座",
    presetNgc7000Wide: "NGC 7000 广域拼接",
    presetCustomWide: "RedCat 51 + ASI2600",
    targetOverviewHeading: "目标天体速览",
    targetTypeLabel: "天体类型",
    targetSizeLabel: "视尺寸",
    targetMagLabel: "视星等",
    targetCoordsLabel: "天球坐标",
    targetFocalRangeLabel: "建议焦距",
    targetCategories: {
      galaxy: "旋涡星系",
      emission_nebula: "发射星云",
      reflection_nebula: "反射星云",
      open_cluster: "疏散星团",
      globular_cluster: "球状星团",
      supernova_remnant: "超新星遗迹",
      solar_system: "太阳系天体",
    },
  },
};

export function buildFovSimulatorMetadata(locale: Locale): Metadata {
  const { t } = getTranslator(locale);
  return buildPageMetadata({
    locale,
    pathname: "/fov-simulator",
    title: t("fov.pageTitle"),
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
        item.lifecycleStatus === "active" &&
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
    rigBuilderLinkLabel: t("nav.rigBuilder"),
    quickPresetsLabel: micro.quickPresetsLabel,
    presetM31Smart: micro.presetM31Smart,
    presetM42Orion: micro.presetM42Orion,
    presetNgc7000Wide: micro.presetNgc7000Wide,
    presetCustomWide: micro.presetCustomWide,
    targetOverviewHeading: micro.targetOverviewHeading,
    targetTypeLabel: micro.targetTypeLabel,
    targetSizeLabel: micro.targetSizeLabel,
    targetMagLabel: micro.targetMagLabel,
    targetCoordsLabel: micro.targetCoordsLabel,
    targetFocalRangeLabel: micro.targetFocalRangeLabel,
    targetCategories: micro.targetCategories,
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
