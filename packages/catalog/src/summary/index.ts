import type { Locale } from "../i18n/index";
import type { FilterType, OpticalAccessoryType } from "../schema/accessory-filter";
import type { CameraType } from "../schema/camera";
import type { CatalogItem } from "../schema/catalog-item";
import type { MountDriveType } from "../schema/mount";
import type { OpticalDesign } from "../schema/ota";
import { roundTo } from "../units/index";

export interface MetricDistributionStats {
  readonly count: number;
  readonly min: number;
  readonly p25: number;
  readonly median: number;
  readonly p75: number;
  readonly max: number;
}

function quantile(sortedValues: readonly number[], q: number): number {
  if (sortedValues.length === 0) {
    return 0;
  }
  const pos = (sortedValues.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  const lower = sortedValues[base] ?? 0;
  const upper = sortedValues[base + 1];
  if (upper !== undefined) {
    return lower + rest * (upper - lower);
  }
  return lower;
}

export function computePercentile(value: number, population: readonly number[]): number {
  const finiteValues = population.filter((entry) => Number.isFinite(entry));
  if (finiteValues.length === 0) {
    return 0;
  }
  let lessCount = 0;
  let equalCount = 0;
  for (const entry of finiteValues) {
    if (entry < value) {
      lessCount += 1;
    } else if (entry === value) {
      equalCount += 1;
    }
  }
  const rank = ((lessCount + 0.5 * equalCount) / finiteValues.length) * 100;
  return roundTo(rank, 1);
}

export function computeCategoryMetricStats<T>(
  items: readonly T[],
  extractor: (item: T) => number | null | undefined,
): MetricDistributionStats | null {
  const values: number[] = [];
  for (const item of items) {
    const extracted = extractor(item);
    if (extracted !== undefined && extracted !== null && Number.isFinite(extracted)) {
      values.push(extracted);
    }
  }
  if (values.length === 0) {
    return null;
  }
  values.sort((a, b) => a - b);
  return {
    count: values.length,
    min: values[0] ?? 0,
    p25: roundTo(quantile(values, 0.25), 2),
    median: roundTo(quantile(values, 0.5), 2),
    p75: roundTo(quantile(values, 0.75), 2),
    max: values[values.length - 1] ?? 0,
  };
}

type LocalizedEnumMap<K extends string> = Readonly<Record<Locale, Readonly<Record<K, string>>>>;

const OPTICAL_DESIGN_LABELS: LocalizedEnumMap<OpticalDesign> = {
  en: {
    refractor_petzval: "Petzval astrograph",
    refractor_triplet: "APO triplet refractor",
    refractor_doublet: "ED doublet refractor",
    newtonian: "Newtonian reflector",
    sct: "Schmidt-Cassegrain (SCT)",
    edgehd: "EdgeHD aplanatic SCT",
    rasa: "Rowe-Ackermann Schmidt Astrograph (RASA)",
    rc: "Ritchey-Chrétien (RC)",
    mak: "Maksutov-Cassegrain",
  },
  de: {
    refractor_petzval: "Petzval-Astrograf",
    refractor_triplet: "APO-Triplet-Refraktor",
    refractor_doublet: "ED-Doublet-Refraktor",
    newtonian: "Newton-Reflektor",
    sct: "Schmidt-Cassegrain (SCT)",
    edgehd: "EdgeHD-Aplanat-SCT",
    rasa: "Rowe-Ackermann-Schmidt-Astrograf (RASA)",
    rc: "Ritchey-Chrétien (RC)",
    mak: "Maksutov-Cassegrain",
  },
  fr: {
    refractor_petzval: "astrographe Petzval",
    refractor_triplet: "réfracteur triplet APO",
    refractor_doublet: "réfracteur doublet ED",
    newtonian: "télescope de Newton",
    sct: "Schmidt-Cassegrain (SCT)",
    edgehd: "SCT aplanétique EdgeHD",
    rasa: "astrographe Rowe-Ackermann Schmidt (RASA)",
    rc: "Ritchey-Chrétien (RC)",
    mak: "Maksutov-Cassegrain",
  },
  es: {
    refractor_petzval: "astrógrafo Petzval",
    refractor_triplet: "refractor triplete APO",
    refractor_doublet: "refractor doblete ED",
    newtonian: "reflector newtoniano",
    sct: "Schmidt-Cassegrain (SCT)",
    edgehd: "SCT aplanático EdgeHD",
    rasa: "astrógrafo Rowe-Ackermann Schmidt (RASA)",
    rc: "Ritchey-Chrétien (RC)",
    mak: "Maksutov-Cassegrain",
  },
  ja: {
    refractor_petzval: "ペッツバール式アストログラフ",
    refractor_triplet: "APOトリプレット屈折望遠鏡",
    refractor_doublet: "EDダブレット屈折望遠鏡",
    newtonian: "ニュートン反射望遠鏡",
    sct: "シュミットカセグレン (SCT)",
    edgehd: "EdgeHDアプラナートSCT",
    rasa: "RASAアストログラフ",
    rc: "リッチークレチアン (RC)",
    mak: "マクストフカセグレン",
  },
  zh: {
    refractor_petzval: "佩兹瓦尔（Petzval）摄星镜",
    refractor_triplet: "三片式 APO 折射镜",
    refractor_doublet: "两片式 ED 折射镜",
    newtonian: "牛顿反射镜",
    sct: "施密特-卡塞格林（SCT）",
    edgehd: "EdgeHD 平场施卡",
    rasa: "RASA 超快焦比摄星镜",
    rc: "里奇-克雷蒂安（RC）反射镜",
    mak: "马克苏托夫-卡塞格林（马卡）",
  },
};

const DRIVE_TYPE_LABELS: LocalizedEnumMap<MountDriveType> = {
  en: {
    harmonic: "harmonic strain-wave",
    german_worm: "German equatorial (worm-drive)",
    alt_az: "alt-azimuth",
  },
  de: {
    harmonic: "Harmonic-Drive",
    german_worm: "deutsche parallaktische (Schneckengetriebe)",
    alt_az: "azimutale",
  },
  fr: {
    harmonic: "à réducteur harmonique",
    german_worm: "équatoriale allemande (vis sans fin)",
    alt_az: "azimutale",
  },
  es: {
    harmonic: "de engranaje armónico",
    german_worm: "ecuatorial alemana (tornillo sin fin)",
    alt_az: "altazimutal",
  },
  ja: {
    harmonic: "波動歯車（ハーモニック）",
    german_worm: "ドイツ式赤道儀（ウォームギア）",
    alt_az: "経緯台",
  },
  zh: {
    harmonic: "谐波减速",
    german_worm: "传统蜗轮蜗杆德式",
    alt_az: "经纬仪",
  },
};

const CAMERA_TYPE_LABELS: LocalizedEnumMap<CameraType> = {
  en: {
    cooled_cmos: "cooled CMOS astronomy",
    uncooled_cmos: "uncooled CMOS planetary/astronomy",
    guide_cam: "dedicated guide",
    dslr: "DSLR",
    mirrorless: "mirrorless",
  },
  de: {
    cooled_cmos: "gekühlte CMOS-Astrokamera",
    uncooled_cmos: "ungekühlte Planeten-/CMOS-Kamera",
    guide_cam: "Guiding-Kamera",
    dslr: "DSLR-Kamera",
    mirrorless: "spiegellose Kamera",
  },
  fr: {
    cooled_cmos: "caméra astronomique CMOS refroidie",
    uncooled_cmos: "caméra CMOS planétaire non refroidie",
    guide_cam: "caméra de guidage",
    dslr: "boîtier reflex (DSLR)",
    mirrorless: "boîtier hybride",
  },
  es: {
    cooled_cmos: "cámara astronómica CMOS refrigerada",
    uncooled_cmos: "cámara CMOS planetaria sin refrigerar",
    guide_cam: "cámara de guiado",
    dslr: "cámara DSLR",
    mirrorless: "cámara sin espejo",
  },
  ja: {
    cooled_cmos: "冷却CMOS天体カメラ",
    uncooled_cmos: "非冷却CMOS惑星・天体カメラ",
    guide_cam: "オートガイド専用カメラ",
    dslr: "デジタル一眼レフカメラ",
    mirrorless: "ミラーレス一眼カメラ",
  },
  zh: {
    cooled_cmos: "制冷 CMOS 天文相机",
    uncooled_cmos: "非制冷行星/天文 CMOS 相机",
    guide_cam: "导星专用相机",
    dslr: "单反相机",
    mirrorless: "微单无反相机",
  },
};

const ACCESSORY_TYPE_LABELS: LocalizedEnumMap<OpticalAccessoryType> = {
  en: {
    reducer_flattener: "reducer/flattener",
    flattener: "field flattener",
    barlow: "Barlow lens",
    oag: "off-axis guider (OAG)",
    filter_wheel: "electronic filter wheel",
    filter_drawer: "filter drawer",
    spacer: "extension spacer",
    adapter: "thread adapter",
    t_ring: "camera T-ring adapter",
    rotator: "camera rotator",
    guidescope: "guide scope",
  },
  de: {
    reducer_flattener: "Reducer/Flattener",
    flattener: "Bildfeldebner (Flattener)",
    barlow: "Barlowlinse",
    oag: "Off-Axis-Guider (OAG)",
    filter_wheel: "Filterrad",
    filter_drawer: "Filterschublade",
    spacer: "Verlängerungshülse",
    adapter: "Gewindeadapter",
    t_ring: "T-Ring-Adapter",
    rotator: "Kamerarotator",
    guidescope: "Leitrohr",
  },
  fr: {
    reducer_flattener: "réducteur/correcteur",
    flattener: "correcteur de champ",
    barlow: "lentille de Barlow",
    oag: "diviseur optique (OAG)",
    filter_wheel: "roue à filtres",
    filter_drawer: "tiroir à filtres",
    spacer: "bague allonge",
    adapter: "bague d'adaptation",
    t_ring: "bague T pour boîtier",
    rotator: "rotateur de caméra",
    guidescope: "lunette guide",
  },
  es: {
    reducer_flattener: "reductor/aplanador",
    flattener: "aplanador de campo",
    barlow: "lente de Barlow",
    oag: "guiador fuera de eje (OAG)",
    filter_wheel: "rueda portafiltros",
    filter_drawer: "cajón portafiltros",
    spacer: "tubo extensor",
    adapter: "adaptador de rosca",
    t_ring: "anillo T para cámara",
    rotator: "rotador de cámara",
    guidescope: "tubo guía",
  },
  ja: {
    reducer_flattener: "レデューサー／フラットナー",
    flattener: "フラットナー",
    barlow: "バローレンズ",
    oag: "オフアキシスガイダー (OAG)",
    filter_wheel: "電動フィルターホイール",
    filter_drawer: "フィルタードロワー",
    spacer: "延長筒・スペーサー",
    adapter: "変換アダプター",
    t_ring: "カメラ用Tリング",
    rotator: "カメラローテーター",
    guidescope: "ガイドスコープ",
  },
  zh: {
    reducer_flattener: "减焦平场镜",
    flattener: "平场镜",
    barlow: "巴洛增倍镜",
    oag: "离轴导星器（OAG）",
    filter_wheel: "电动滤镜轮",
    filter_drawer: "滤镜抽屉",
    spacer: "延长筒",
    adapter: "螺纹转接环",
    t_ring: "相机卡口 T 环",
    rotator: "电动/手动旋转器",
    guidescope: "导星镜",
  },
};

const FILTER_TYPE_LABELS: LocalizedEnumMap<FilterType> = {
  en: {
    uv_ir_cut: "UV/IR cut",
    dual_narrowband: "dual-narrowband",
    narrowband_ha: "H-alpha narrowband",
    narrowband_oiii: "OIII narrowband",
    narrowband_sii: "SII narrowband",
    lrgb: "LRGB",
    light_pollution: "light-pollution",
  },
  de: {
    uv_ir_cut: "UV/IR-Sperr",
    dual_narrowband: "Dual-Schmalband",
    narrowband_ha: "H-Alpha-Schmalband",
    narrowband_oiii: "OIII-Schmalband",
    narrowband_sii: "SII-Schmalband",
    lrgb: "LRGB",
    light_pollution: "Lichtverschmutzungs",
  },
  fr: {
    uv_ir_cut: "coupe UV/IR",
    dual_narrowband: "bi-bande étroite",
    narrowband_ha: "bande étroite H-alpha",
    narrowband_oiii: "bande étroite OIII",
    narrowband_sii: "bande étroite SII",
    lrgb: "LRGB",
    light_pollution: "anti-pollution lumineuse",
  },
  es: {
    uv_ir_cut: "corte UV/IR",
    dual_narrowband: "doble banda estrecha",
    narrowband_ha: "banda estrecha H-alfa",
    narrowband_oiii: "banda estrecha OIII",
    narrowband_sii: "banda estrecha SII",
    lrgb: "LRGB",
    light_pollution: "anticontaminación lumínica",
  },
  ja: {
    uv_ir_cut: "UV/IRカット",
    dual_narrowband: "デュアルナローバンド",
    narrowband_ha: "Hαナローバンド",
    narrowband_oiii: "OIIIナローバンド",
    narrowband_sii: "SIIナローバンド",
    lrgb: "LRGB",
    light_pollution: "光害カット",
  },
  zh: {
    uv_ir_cut: "UV/IR 截止",
    dual_narrowband: "双窄带",
    narrowband_ha: "Hα 窄带",
    narrowband_oiii: "OIII 窄带",
    narrowband_sii: "SII 窄带",
    lrgb: "LRGB",
    light_pollution: "光害",
  },
};

function formatEnumLabel<K extends string>(value: K, map: LocalizedEnumMap<K>, locale: Locale): string {
  return map[locale][value];
}

export interface ItemFactMetadata {
  readonly category: CatalogItem["category"];
  readonly brandName: string;
  readonly itemName: string;
  readonly typeLabel: string;
  readonly locale: Locale;
}

export function getItemFactMetadata(item: CatalogItem, brandName: string, locale: Locale = "en"): ItemFactMetadata {
  let typeLabel: string;
  switch (item.category) {
    case "smart_telescope":
      typeLabel = locale === "zh" ? "智能望远镜" : locale === "ja" ? "スマート望遠鏡" : "smart telescope";
      break;
    case "ota":
      typeLabel = formatEnumLabel(item.specs.opticalDesign, OPTICAL_DESIGN_LABELS, locale);
      break;
    case "mount":
      typeLabel = formatEnumLabel(item.specs.driveType, DRIVE_TYPE_LABELS, locale);
      break;
    case "camera":
      typeLabel = formatEnumLabel(item.specs.cameraType, CAMERA_TYPE_LABELS, locale);
      break;
    case "optical_accessory":
      typeLabel = formatEnumLabel(item.specs.accessoryType, ACCESSORY_TYPE_LABELS, locale);
      break;
    case "filter":
      typeLabel = formatEnumLabel(item.specs.filterType, FILTER_TYPE_LABELS, locale);
      break;
  }

  return {
    category: item.category,
    brandName,
    itemName: item.name,
    typeLabel,
    locale,
  };
}

function buildOtaBackfocusSummary(item: Extract<CatalogItem, { category: "ota" }>, locale: Locale): string {
  const s = item.specs;
  const reduced = s.reducedBackfocusMm;
  const nativeBf = s.nativeBackfocusMm ?? 55;

  switch (locale) {
    case "de":
      if (s.backfocusMode === "none_petzval") {
        return "Petzval-Design ohne festes Auflagemaß";
      }
      if (s.backfocusMode === "requires_corrector") {
        return reduced !== undefined && reduced !== null
          ? `benötigt Flattener/Reducer (${String(reduced)} mm Arbeitsabstand mit Korrektor)`
          : "benötigt Bildfeldebner oder Korrektor";
      }
      if (s.backfocusMode === "conditional_reducer") {
        return s.opticalDesign === "refractor_petzval"
          ? `natives Petzval-Design, ${String(reduced ?? 55)} mm Arbeitsabstand mit Reducer`
          : `benötigt Korrektor (${String(reduced ?? 55)} mm Arbeitsabstand mit passendem Reducer)`;
      }
      return `${String(nativeBf)} mm nativer Arbeitsabstand`;

    case "fr":
      if (s.backfocusMode === "none_petzval") {
        return "conception Petzval sans backfocus fixe";
      }
      if (s.backfocusMode === "requires_corrector") {
        return reduced !== undefined && reduced !== null
          ? `nécessite un correcteur/réducteur (${String(reduced)} mm de backfocus avec correcteur)`
          : "nécessite un correcteur ou aplanisseur de champ";
      }
      if (s.backfocusMode === "conditional_reducer") {
        return s.opticalDesign === "refractor_petzval"
          ? `conception Petzval native, ${String(reduced ?? 55)} mm de backfocus avec réducteur`
          : `nécessite un correcteur (${String(reduced ?? 55)} mm de backfocus avec réducteur dédié)`;
      }
      return `${String(nativeBf)} mm de backfocus natif`;

    case "es":
      if (s.backfocusMode === "none_petzval") {
        return "diseño Petzval sin backfocus fijo";
      }
      if (s.backfocusMode === "requires_corrector") {
        return reduced !== undefined && reduced !== null
          ? `requiere aplanador/reductor (${String(reduced)} mm de backfocus con corrector)`
          : "requiere aplanador o corrector de campo";
      }
      if (s.backfocusMode === "conditional_reducer") {
        return s.opticalDesign === "refractor_petzval"
          ? `diseño Petzval nativo, ${String(reduced ?? 55)} mm de backfocus con reductor`
          : `requiere corrector (${String(reduced ?? 55)} mm de backfocus con reductor dedicado)`;
      }
      return `${String(nativeBf)} mm de backfocus nativo`;

    case "ja":
      if (s.backfocusMode === "none_petzval") {
        return "固定バックフォーカス不要のペッツバール設計";
      }
      if (s.backfocusMode === "requires_corrector") {
        return reduced !== undefined && reduced !== null
          ? `フラットナー／レデューサー併用推奨（補正レンズ併用時 ${String(reduced)}mm）`
          : "フラットナーまたは補正レンズの併用が必要";
      }
      if (s.backfocusMode === "conditional_reducer") {
        return s.opticalDesign === "refractor_petzval"
          ? `ネイティブはペッツバール設計、レデューサー併用時は ${String(reduced ?? 55)}mm`
          : `補正レンズ併用推奨（対応レデューサー併用時は ${String(reduced ?? 55)}mm）`;
      }
      return `ネイティブバックフォーカス ${String(nativeBf)}mm`;

    case "zh":
      if (s.backfocusMode === "none_petzval") {
        return "免卡固定后截距的 Petzval 结构";
      }
      if (s.backfocusMode === "requires_corrector") {
        return reduced !== undefined && reduced !== null
          ? `需搭配平场镜/减焦镜使用（配修正镜后截距 ${String(reduced)}mm）`
          : "裸镜需搭配平场镜或彗差修正镜使用";
      }
      if (s.backfocusMode === "conditional_reducer") {
        return s.opticalDesign === "refractor_petzval"
          ? `原生 Petzval 免卡后截距，加装减焦镜后为 ${String(reduced ?? 55)}mm`
          : `需搭配平场/减焦镜（配原厂减焦镜后截距 ${String(reduced ?? 55)}mm）`;
      }
      return `原生后截距 ${String(nativeBf)}mm`;

    case "en":
    default:
      if (s.backfocusMode === "none_petzval") {
        return "Petzval design without fixed backfocus";
      }
      if (s.backfocusMode === "requires_corrector") {
        return reduced !== undefined && reduced !== null
          ? `requires a flattener or reducer (${String(reduced)}mm backfocus with corrector)`
          : "requires a flattener or corrector for flat-field imaging";
      }
      if (s.backfocusMode === "conditional_reducer") {
        return s.opticalDesign === "refractor_petzval"
          ? `native Petzval framing, ${String(reduced ?? 55)}mm backfocus with reducer`
          : `requires flattener/reducer (${String(reduced ?? 55)}mm backfocus with paired reducer)`;
      }
      return `${String(nativeBf)}mm native backfocus`;
  }
}

export function buildItemFactSentence(item: CatalogItem, brandName: string, locale: Locale = "en"): string {
  const prefix = `${brandName} ${item.name}`;

  switch (item.category) {
    case "smart_telescope": {
      const s = item.specs;
      switch (locale) {
        case "de": {
          const mosaicNote = s.supportsMosaic ? "mit Mosaik-Modus" : "nur natives Bildfeld";
          return `${prefix} ist ein ${String(s.apertureMm)} mm f/${String(s.focalRatio)} (${String(s.focalLengthMm)} mm) Smart-Teleskop mit ${s.sensorName}-Sensor (${String(s.nativeFovWdeg)}° × ${String(s.nativeFovHdeg)}° natives Sichtfeld, ${mosaicNote}) und ${String(s.totalWeightKg)} kg Gesamtgewicht.`;
        }
        case "fr": {
          const mosaicNote = s.supportsMosaic ? "avec mode mosaïque" : "cadrage natif uniquement";
          return `${prefix} est un télescope connecté ${String(s.apertureMm)} mm f/${String(s.focalRatio)} (${String(s.focalLengthMm)} mm) équipé d'un capteur ${s.sensorName} (champ natif ${String(s.nativeFovWdeg)}° × ${String(s.nativeFovHdeg)}°, ${mosaicNote}), pour ${String(s.totalWeightKg)} kg.`;
        }
        case "es": {
          const mosaicNote = s.supportsMosaic ? "con modo mosaico" : "solo encuadre nativo";
          return `${prefix} es un telescopio inteligente de ${String(s.apertureMm)} mm f/${String(s.focalRatio)} (${String(s.focalLengthMm)} mm) con sensor ${s.sensorName} (campo nativo ${String(s.nativeFovWdeg)}° × ${String(s.nativeFovHdeg)}°, ${mosaicNote}) y un peso de ${String(s.totalWeightKg)} kg.`;
        }
        case "ja": {
          const mosaicNote = s.supportsMosaic ? "モザイク撮影対応" : "ネイティブ画角のみ";
          return `${prefix}は口径 ${String(s.apertureMm)}mm・F${String(s.focalRatio)}（焦点距離 ${String(s.focalLengthMm)}mm）、${s.sensorName}センサー搭載（ネイティブ画角 ${String(s.nativeFovWdeg)}° × ${String(s.nativeFovHdeg)}°、${mosaicNote}）、重量 ${String(s.totalWeightKg)}kg のスマート望遠鏡です。`;
        }
        case "zh": {
          const mosaicNote = s.supportsMosaic ? "支持马赛克拼接" : "仅支持原生画幅";
          return `${prefix} 是一款口径 ${String(s.apertureMm)}mm、焦比 f/${String(s.focalRatio)}（焦距 ${String(s.focalLengthMm)}mm）的智能望远镜，搭载 ${s.sensorName} 传感器（原生视场 ${String(s.nativeFovWdeg)}° × ${String(s.nativeFovHdeg)}°，${mosaicNote}），整机重 ${String(s.totalWeightKg)} kg。`;
        }
        case "en":
        default: {
          const mosaicNote = s.supportsMosaic ? "with mosaic support" : "native framing only";
          return `${prefix} is a ${String(s.apertureMm)}mm f/${String(s.focalRatio)} (${String(s.focalLengthMm)}mm) smart telescope using a ${s.sensorName} sensor (${String(s.nativeFovWdeg)}° × ${String(s.nativeFovHdeg)}° native FOV, ${mosaicNote}), weighing ${String(s.totalWeightKg)} kg.`;
        }
      }
    }
    case "ota": {
      const s = item.specs;
      const bfSummary = buildOtaBackfocusSummary(item, locale);
      const designLabel = formatEnumLabel(s.opticalDesign, OPTICAL_DESIGN_LABELS, locale);
      switch (locale) {
        case "de":
          return `${prefix} ist ein ${String(s.apertureMm)} mm f/${String(s.focalRatio)} (${String(s.focalLengthMm)} mm) ${designLabel} mit ${String(s.imageCircleMm)} mm Bildkreis (${bfSummary}).`;
        case "fr":
          return `${prefix} est un tube optique ${designLabel} de ${String(s.apertureMm)} mm f/${String(s.focalRatio)} (${String(s.focalLengthMm)} mm) offrant un cercle image de ${String(s.imageCircleMm)} mm (${bfSummary}).`;
        case "es":
          return `${prefix} es un tubo óptico ${designLabel} de ${String(s.apertureMm)} mm f/${String(s.focalRatio)} (${String(s.focalLengthMm)} mm) con círculo de imagen de ${String(s.imageCircleMm)} mm (${bfSummary}).`;
        case "ja":
          return `${prefix}は口径 ${String(s.apertureMm)}mm・F${String(s.focalRatio)}（焦点距離 ${String(s.focalLengthMm)}mm）の${designLabel}で、イメージサークル ${String(s.imageCircleMm)}mm、${bfSummary}です。`;
        case "zh":
          return `${prefix} 是一款口径 ${String(s.apertureMm)}mm、焦比 f/${String(s.focalRatio)}（焦距 ${String(s.focalLengthMm)}mm）的${designLabel}主镜，像场直径 ${String(s.imageCircleMm)}mm，${bfSummary}。`;
        case "en":
        default:
          return `${prefix} is a ${String(s.apertureMm)}mm f/${String(s.focalRatio)} (${String(s.focalLengthMm)}mm) ${designLabel} OTA with a ${String(s.imageCircleMm)}mm image circle and ${bfSummary}.`;
      }
    }
    case "mount": {
      const s = item.specs;
      const driveLabel = formatEnumLabel(s.driveType, DRIVE_TYPE_LABELS, locale);
      if (s.driveType === "harmonic") {
        const noCw = String(s.harmonicNoCwKg ?? 0);
        const withCw = String(s.harmonicWithCwKg ?? 0);
        switch (locale) {
          case "de":
            return `${prefix} ist eine ${String(s.mountHeadWeightKg)} kg schwere ${driveLabel}-Montierung mit ${noCw} kg Tragkraft ohne Gegengewicht und ${withCw} kg mit Gegengewicht.`;
          case "fr":
            return `${prefix} est une monture ${driveLabel} de ${String(s.mountHeadWeightKg)} kg supportant ${noCw} kg sans contrepoids et ${withCw} kg avec contrepoids.`;
          case "es":
            return `${prefix} es una montura ${driveLabel} de ${String(s.mountHeadWeightKg)} kg con capacidad de ${noCw} kg sin contrapeso y ${withCw} kg con contrapeso.`;
          case "ja":
            return `${prefix}は本体重量 ${String(s.mountHeadWeightKg)}kg の${driveLabel}赤道儀で、バランスウェイトなし ${noCw}kg・ウェイト併用時 ${withCw}kg の積載に対応します。`;
          case "zh":
            return `${prefix} 是一款本体重 ${String(s.mountHeadWeightKg)} kg 的${driveLabel}赤道仪，无重锤标称载重 ${noCw} kg，加重锤标称载重 ${withCw} kg。`;
          case "en":
          default:
            return `${prefix} is a ${String(s.mountHeadWeightKg)} kg harmonic drive mount rated for ${noCw} kg without counterweight and ${withCw} kg with counterweight.`;
        }
      }
      const rated = String(s.ratedPayloadKg ?? 0);
      switch (locale) {
        case "de":
          return `${prefix} ist eine ${String(s.mountHeadWeightKg)} kg schwere ${driveLabel} Montierung mit ${rated} kg Nenn-Tragkraft.`;
        case "fr":
          return `${prefix} est une monture ${driveLabel} de ${String(s.mountHeadWeightKg)} kg avec une charge utile nominale de ${rated} kg.`;
        case "es":
          return `${prefix} es una montura ${driveLabel} de ${String(s.mountHeadWeightKg)} kg con una carga útil nominal de ${rated} kg.`;
        case "ja":
          return `${prefix}は本体重量 ${String(s.mountHeadWeightKg)}kg、定格積載 ${rated}kg の${driveLabel}マウントです。`;
        case "zh":
          return `${prefix} 是一款本体重 ${String(s.mountHeadWeightKg)} kg、额定载重 ${rated} kg 的${driveLabel}赤道仪。`;
        case "en":
        default:
          return `${prefix} is a ${String(s.mountHeadWeightKg)} kg ${driveLabel} mount with a ${rated} kg rated payload.`;
      }
    }
    case "camera": {
      const s = item.specs;
      const camLabel = formatEnumLabel(s.cameraType, CAMERA_TYPE_LABELS, locale);
      const colorUpper = s.colorType.toUpperCase();
      switch (locale) {
        case "de": {
          const flangeSummary = s.hasRemovableTiltPlate
            ? `${String(s.flangeDistanceMm)} mm Auflagemaß (${String(s.flangeWithoutTiltMm ?? s.flangeDistanceMm)} mm ohne Tilt-Platte)`
            : `${String(s.flangeDistanceMm)} mm Auflagemaß`;
          return `${prefix} ist eine ${colorUpper}-${camLabel} mit ${s.sensorName}-Sensor (${String(s.sensorWidthMm)}×${String(s.sensorHeightMm)} mm, ${String(s.pixelSizeUm)} μm Pixel) und ${flangeSummary}.`;
        }
        case "fr": {
          const flangeSummary = s.hasRemovableTiltPlate
            ? `tirage mécanique de ${String(s.flangeDistanceMm)} mm (${String(s.flangeWithoutTiltMm ?? s.flangeDistanceMm)} mm sans bague de tilt)`
            : `tirage mécanique de ${String(s.flangeDistanceMm)} mm`;
          return `${prefix} est une ${camLabel} ${colorUpper} équipée d'un capteur ${s.sensorName} (${String(s.sensorWidthMm)}×${String(s.sensorHeightMm)} mm, pixels de ${String(s.pixelSizeUm)} μm) avec ${flangeSummary}.`;
        }
        case "es": {
          const flangeSummary = s.hasRemovableTiltPlate
            ? `distancia de brida de ${String(s.flangeDistanceMm)} mm (${String(s.flangeWithoutTiltMm ?? s.flangeDistanceMm)} mm sin placa de inclinación)`
            : `distancia de brida de ${String(s.flangeDistanceMm)} mm`;
          return `${prefix} es una ${camLabel} ${colorUpper} con sensor ${s.sensorName} (${String(s.sensorWidthMm)}×${String(s.sensorHeightMm)} mm, píxeles de ${String(s.pixelSizeUm)} μm) y ${flangeSummary}.`;
        }
        case "ja": {
          const flangeSummary = s.hasRemovableTiltPlate
            ? `フランジバック ${String(s.flangeDistanceMm)}mm（チルトプレート除去時 ${String(s.flangeWithoutTiltMm ?? s.flangeDistanceMm)}mm）`
            : `フランジバック ${String(s.flangeDistanceMm)}mm`;
          return `${prefix}は ${s.sensorName} センサー（${String(s.sensorWidthMm)}×${String(s.sensorHeightMm)}mm、ピクセルサイズ ${String(s.pixelSizeUm)}μm）搭載、${flangeSummary}の ${colorUpper} ${camLabel}です。`;
        }
        case "zh": {
          const colorZh = s.colorType === "mono" ? "黑白（Mono）" : "彩色（OSC）";
          const flangeSummary = s.hasRemovableTiltPlate
            ? `法兰距 ${String(s.flangeDistanceMm)}mm（拆倾斜板后 ${String(s.flangeWithoutTiltMm ?? s.flangeDistanceMm)}mm）`
            : `法兰距 ${String(s.flangeDistanceMm)}mm`;
          return `${prefix} 是一款${colorZh}${camLabel}，搭载 ${s.sensorName} 传感器（${String(s.sensorWidthMm)}×${String(s.sensorHeightMm)}mm，${String(s.pixelSizeUm)}μm 像元），${flangeSummary}。`;
        }
        case "en":
        default: {
          const flangeSummary = s.hasRemovableTiltPlate
            ? `${String(s.flangeDistanceMm)}mm flange (${String(s.flangeWithoutTiltMm ?? s.flangeDistanceMm)}mm without tilt plate)`
            : `${String(s.flangeDistanceMm)}mm flange distance`;
          return `${prefix} is a ${colorUpper} ${camLabel} camera with a ${s.sensorName} sensor (${String(s.sensorWidthMm)}×${String(s.sensorHeightMm)}mm, ${String(s.pixelSizeUm)}μm pixels) and ${flangeSummary}.`;
        }
      }
    }
    case "optical_accessory": {
      const s = item.specs;
      const accLabel = formatEnumLabel(s.accessoryType, ACCESSORY_TYPE_LABELS, locale);
      const hasMag = s.magnificationFactor !== undefined && s.magnificationFactor !== null;
      switch (locale) {
        case "de": {
          const magSummary = hasMag ? `, Faktor ${String(s.magnificationFactor)}x` : "";
          return `${prefix} ist ein optisches Zubehör (${accLabel}) mit ${String(s.opticalLengthMm)} mm Baulänge${magSummary}.`;
        }
        case "fr": {
          const magSummary = hasMag ? `, facteur ${String(s.magnificationFactor)}x` : "";
          return `${prefix} est un accessoire optique (${accLabel}) d'une longueur optique de ${String(s.opticalLengthMm)} mm${magSummary}.`;
        }
        case "es": {
          const magSummary = hasMag ? `, factor ${String(s.magnificationFactor)}x` : "";
          return `${prefix} es un accesorio óptico (${accLabel}) con una longitud óptica de ${String(s.opticalLengthMm)} mm${magSummary}.`;
        }
        case "ja": {
          const magSummary = hasMag ? `、倍率 ${String(s.magnificationFactor)}x` : "";
          return `${prefix}は光路長 ${String(s.opticalLengthMm)}mm${magSummary}の${accLabel}です。`;
        }
        case "zh": {
          const magSummary = hasMag ? `，倍率 ${String(s.magnificationFactor)}x` : "";
          return `${prefix} 是一款光程长度 ${String(s.opticalLengthMm)}mm${magSummary} 的光学${accLabel}。`;
        }
        case "en":
        default: {
          const magSummary = hasMag ? `, ${String(s.magnificationFactor)}x factor` : "";
          return `${prefix} is an optical ${accLabel} with ${String(s.opticalLengthMm)}mm optical length${magSummary}.`;
        }
      }
    }
    case "filter": {
      const s = item.specs;
      const filterLabel = formatEnumLabel(s.filterType, FILTER_TYPE_LABELS, locale);
      switch (locale) {
        case "de":
          return `${prefix} ist ein ${s.sizeSpec} ${filterLabel}-Astrofilter (${String(s.thicknessMm)} mm dick, n=${String(s.refractiveIndex)}).`;
        case "fr":
          return `${prefix} est un filtre astronomique ${filterLabel} au format ${s.sizeSpec} (épaisseur ${String(s.thicknessMm)} mm, n=${String(s.refractiveIndex)}).`;
        case "es":
          return `${prefix} es un filtro astronómico ${filterLabel} de formato ${s.sizeSpec} (${String(s.thicknessMm)} mm de espesor, n=${String(s.refractiveIndex)}).`;
        case "ja":
          return `${prefix}は ${s.sizeSpec} 規格の${filterLabel}天体フィルター（厚さ ${String(s.thicknessMm)}mm、屈折率 n=${String(s.refractiveIndex)}）です。`;
        case "zh":
          return `${prefix} 是一款 ${s.sizeSpec} 规格的${filterLabel}天文滤镜（厚度 ${String(s.thicknessMm)}mm，折射率 n=${String(s.refractiveIndex)}）。`;
        case "en":
        default:
          return `${prefix} is a ${s.sizeSpec} ${filterLabel} astronomical filter (${String(s.thicknessMm)}mm thick, n=${String(s.refractiveIndex)}).`;
      }
    }
  }
}
