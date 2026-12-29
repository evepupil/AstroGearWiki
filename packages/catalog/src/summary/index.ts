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

function formatDisplayItemName(item: CatalogItem, brandName: string): string {
  const trimmedBrand = brandName.trim();
  const trimmedName = item.name.trim();
  if (trimmedBrand === "") {
    return trimmedName;
  }
  const lowerName = trimmedName.toLowerCase();
  const lowerBrand = trimmedBrand.toLowerCase();
  if (lowerName === lowerBrand || lowerName.startsWith(`${lowerBrand} `) || lowerName.startsWith(`${lowerBrand}-`)) {
    return trimmedName;
  }
  return `${trimmedBrand} ${trimmedName}`;
}

export function buildItemFactSentence(item: CatalogItem, brandName: string, locale: Locale = "en"): string {
  const prefix = formatDisplayItemName(item, brandName);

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

export interface ItemEngineeringPortInfo {
  readonly id: string;
  readonly label: string;
  readonly threadStandard: string;
  readonly diameterMm?: number | null | undefined;
  readonly pitchMm?: number | null | undefined;
  readonly gender: string;
}

export interface ItemEngineeringContext {
  readonly brandName: string;
  readonly locale?: Locale | undefined;
  readonly frontPort?: ItemEngineeringPortInfo | undefined;
  readonly rearPort?: ItemEngineeringPortInfo | undefined;
  readonly pairedOtas?: readonly Extract<CatalogItem, { category: "ota" }>[] | undefined;
  readonly pairedCameras?: readonly Extract<CatalogItem, { category: "camera" }>[] | undefined;
}

export interface ItemEngineeringSummary {
  readonly heading: string;
  readonly paragraphs: readonly string[];
}

const ENGINEERING_HEADINGS: Readonly<Record<Locale, string>> = {
  en: "Optical & Mechanical Notes",
  de: "Optik- & Anschlusshinweise",
  fr: "Notes optiques et mécaniques",
  es: "Notas ópticas y mecánicas",
  ja: "光学・接続設計メモ",
  zh: "光路与接口工程说明",
};

const GENDER_WORDS: Readonly<Record<Locale, Readonly<Record<string, string>>>> = {
  en: {
    male: "male",
    female: "female",
    bayonet_body: "body bayonet",
    bayonet_lens: "lens bayonet",
    clamp: "compression clamp",
    none: "unthreaded",
  },
  de: {
    male: "Außengewinde",
    female: "Innengewinde",
    bayonet_body: "Gehäuse-Bajonett",
    bayonet_lens: "Objektiv-Bajonett",
    clamp: "Klemmung",
    none: "ohne Gewinde",
  },
  fr: {
    male: "mâle",
    female: "femelle",
    bayonet_body: "baïonnette boîtier",
    bayonet_lens: "baïonnette objectif",
    clamp: "serrage annulaire",
    none: "sans filetage",
  },
  es: {
    male: "macho",
    female: "hembra",
    bayonet_body: "bayoneta cuerpo",
    bayonet_lens: "bayoneta lente",
    clamp: "abrazadera",
    none: "sin rosca",
  },
  ja: {
    male: "オス",
    female: "メス",
    bayonet_body: "ボディ側バヨネット",
    bayonet_lens: "レンズ側バヨネット",
    clamp: "スリーブ固定",
    none: "ネジなし",
  },
  zh: {
    male: "公口",
    female: "母口",
    bayonet_body: "机身卡口",
    bayonet_lens: "镜头卡口",
    clamp: "夹紧套筒",
    none: "无螺纹",
  },
};

function fmtMm(value: number, decimals = 1): string {
  const fixed = roundTo(value, decimals).toFixed(decimals);
  return decimals > 0 ? fixed.replace(/\.0+$/, "") : fixed;
}

function fmtMmFixed(value: number, decimals = 2): string {
  return roundTo(value, decimals).toFixed(decimals);
}

function formatPortReadable(port: ItemEngineeringPortInfo | undefined, locale: Locale): string {
  if (port === undefined) {
    return "—";
  }
  const std = port.threadStandard.replace("x", "×");
  const genderLabel = GENDER_WORDS[locale][port.gender] ?? port.gender;
  if (port.threadStandard === "none") {
    return genderLabel;
  }
  const pitchNote =
    port.pitchMm !== undefined && port.pitchMm !== null && !std.includes("×") ? ` (${String(port.pitchMm)}mm)` : "";
  return `${std} ${genderLabel}${pitchNote}`;
}

function detectThreadFamily(
  port: ItemEngineeringPortInfo | undefined,
): "m42" | "m48" | "m54" | "m68" | "m72" | "m82" | "sct" | "other" {
  const std = port?.threadStandard ?? "";
  if (std.startsWith("M42")) return "m42";
  if (std.startsWith("M48")) return "m48";
  if (std.startsWith("M54")) return "m54";
  if (std.startsWith("M68")) return "m68";
  if (std.startsWith("M72")) return "m72";
  if (std.startsWith("M82")) return "m82";
  if (std.startsWith("SCT_")) return "sct";
  return "other";
}

function getThreadClearanceProfile(family: ReturnType<typeof detectThreadFamily>, locale: Locale): string {
  switch (family) {
    case "m42":
      switch (locale) {
        case "de":
          return "T2/M42×0,75 bietet rund 38 mm freien Durchlass und eignet sich sauber bis APS-C (~28 mm Diagonale); Vollformatkameras können am Rand abschatten.";
        case "fr":
          return "Le filetage T2 (M42×0,75) offre environ 38 mm de passage utile, idéal jusqu'au format APS-C (~28 mm de diagonale) avant l'apparition de vignettage.";
        case "es":
          return "La rosca T2 (M42×0,75) deja unos 38 mm de paso libre, adecuada hasta sensores APS-C (~28 mm de diagonal) sin viñeteo severo.";
        case "ja":
          return "T2（M42×0.75）の有効径は約38mm。IMX533やAPS-C（対角約28mm）までは良好ですが、フルサイズでは周辺減光に注意が必要です。";
        case "zh":
          return "T2（M42×0.75）有效通光口径约 38mm，覆盖 1 英寸及 APS-C（对角线 ≤28.3mm）无明显暗角；全画幅机身建议转接 M48/M54。";
        case "en":
        default:
          return "M42×0.75 (T2) clears roughly 38mm optically, fitting square 1-inch IMX533 and APS-C IMX571 chips cleanly while risking corner vignetting on 43.3mm full-frame sensors.";
      }
    case "m48":
      switch (locale) {
        case "de":
          return "M48×0,75 erweitert den freien Durchlass auf ca. 44 mm und deckt gängige 2-Zoll-Filter sowie Vollformat-Sensoren mit geringerer Randabschattung ab.";
        case "fr":
          return "Le standard M48×0,75 dégage près de 44 mm utiles, aligné sur les filtres 2 pouces et la majorité des capteurs plein format.";
        case "es":
          return "El estándar M48×0,75 abre cerca de 44 mm útiles, alineado con filtros de 2 pulgadas y sensores full-frame de 36×24 mm.";
        case "ja":
          return "M48×0.75は約44mmの有効開口を確保し、2インチフィルターやフルサイズセンサーの周辺減光を抑制します。";
        case "zh":
          return "M48×0.75 拥有约 44mm 有效通光口径，与 2 英寸滤镜内径匹配，可满足多数全画幅（43.3mm 对角线）及 APS-C 宽视场平场镜输出需求。";
        case "en":
        default:
          return "M48×0.75 widens the clear aperture to ~44mm, matching 2-inch mounted filters and preserving corner illumination on 36×24mm full-frame rigs.";
      }
    case "m54":
      switch (locale) {
        case "de":
          return "M54×0,75 stellt rund 50 mm Öffnung bereit — ausgelegt für IMX455-Vollformat, schnelle Optiken und schattenfreie Off-Axis-Guider-Prismen.";
        case "fr":
          return "Avec ~50 mm d'ouverture libre, le M54×0,75 sécurise le plein format IMX455, les tubes rapides et le dégagement du prisme d'un OAG.";
        case "es":
          return "Con ~50 mm de apertura libre, M54×0,75 evita sombras en sensores full-frame IMX455 y deja margen para prismas de guiado fuera de eje.";
        case "ja":
          return "M54×0.75は約50mmの大口径を確保し、IMX455フルサイズ機やOAGプリズム併用時のケラレを防ぎます。";
        case "zh":
          return "M54×0.75 提供约 50mm 大通光口径，专为 IMX455 全画幅、大像场摄星镜以及离轴导星（OAG）棱镜避让而设计，显著降低四角暗角。";
        case "en":
        default:
          return "M54×0.75 preserves ~50mm of clear light cone, built specifically for IMX455 full-frame sensors, wide fast astrographs, and unshadowed OAG pick-off prisms.";
      }
    case "m68":
      return locale === "zh"
        ? "M68×1.0 属重型大口径接口（约 64mm 通光），面向中画幅及 f/3–f/4 超快焦比全画幅平场系统。"
        : "M68×1.0 opens ~64mm of clear bore for heavy full-frame wheels, rotators, and medium-format astrographs.";
    case "m72":
      return locale === "zh"
        ? "M72×1.0 高桥等高端摄星镜常用宽口螺纹，确保超大像场零机械遮挡。"
        : "M72×1.0 wide Takahashi-style drawtube threading prevents baffling even on steep 60mm-class image circles.";
    case "sct":
      return locale === "zh"
        ? '施卡专用标准螺纹（2"-24TPI 或 3.29" 大口），承力强且直接匹配原厂减焦镜与 T 转接筒。'
        : "SCT visual-back threading carries heavy cooled camera trains rigidly ahead of dedicated T-adapters or 0.7× reducers.";
    default:
      return "";
  }
}

function getSpacerLengthTier(
  lengthMm: number,
): "micro1" | "fine2" | "bridge5" | "mid10" | "core15" | "barrel20" | "long30" {
  if (lengthMm <= 1.2) return "micro1";
  if (lengthMm <= 2.5) return "fine2";
  if (lengthMm <= 7) return "bridge5";
  if (lengthMm <= 12) return "mid10";
  if (lengthMm <= 18) return "core15";
  if (lengthMm <= 24) return "barrel20";
  return "long30";
}

function buildSpacerSummary(
  item: Extract<CatalogItem, { category: "optical_accessory" }>,
  ctx: ItemEngineeringContext,
  locale: Locale,
): string[] {
  const L = item.specs.opticalLengthMm;
  const tier = getSpacerLengthTier(L);
  const frontText = formatPortReadable(ctx.frontPort, locale);
  const rearText = formatPortReadable(ctx.rearPort, locale);
  const family = detectThreadFamily(ctx.frontPort);
  const rearFamily = detectThreadFamily(ctx.rearPort);
  const isStepSpacer = family !== rearFamily && ctx.frontPort !== undefined && ctx.rearPort !== undefined;
  const cam = ctx.pairedCameras?.[0];
  const camName =
    cam?.name ?? (family === "m54" ? "ZWO ASI6200MM Pro" : family === "m48" ? "ZWO ASI2600MC Pro" : "ZWO ASI533MC Pro");
  const camFlange = cam?.specs.flangeDistanceMm ?? 17.5;
  const ota = ctx.pairedOtas?.[0];
  const otaName = ota?.name ?? (family === "m54" ? "Askar FRA500" : family === "m48" ? "Askar 103APO" : "Askar FRA400");
  const target55 = 55.0;
  const rem55 = roundTo(target55 - camFlange - L, 2);
  const pct55 = roundTo((L / target55) * 100, 1);
  const rem105 = roundTo(105.0 - camFlange - L, 2);
  const rem146 = roundTo(146.05 - camFlange - L, 2);
  const rem133 = roundTo(133.35 - camFlange - L, 2);
  const shareNote = `${fmtMmFixed(L, 1)} / 55.0 mm (${String(pct55)}%)`;
  const threadProfile = getThreadClearanceProfile(family, locale);
  const isBaader = item.brandId === "baader";
  const isSvbony = item.brandId === "svbony";
  const isZwo = item.brandId === "zwo";
  const brandCue = isBaader ? "Baader" : isSvbony ? "SVBONY" : isZwo ? "ZWO" : ctx.brandName;

  // Pick thread-family specific target & pair wording so same-length M48 vs M54 rings read completely differently
  const altTargetNote =
    family === "m54"
      ? `${fmtMm(rem146, 2)} mm left in 146.05mm EdgeHD train`
      : family === "m48"
        ? `${fmtMm(rem105, 1)} mm left in 105mm SCT f/6.3 train`
        : `${fmtMm(rem55, 1)} mm left to 55mm refractor plane`;

  // Distinct paragraph composition per tier & locale (no shared template!)
  if (locale === "en") {
    const p1 = (() => {
      switch (tier) {
        case "micro1":
          return `Dialing in a single millimeter (${fmtMm(L, 1)} mm, ${shareNote}) eliminates the classic +1.00 mm glass refraction focus shift introduced by 3.0 mm unmounted narrowband filters (d × (n−1)/n ≈ 1.00 mm at n=1.5). Paired directly on the ${frontText} → ${rearText} interface, this ${brandCue} shim cures slight tangential corner-star streaks when a reducer sits just 1 mm too tight.`;
        case "fine2":
          return `Two millimeters of rigid machined spacing (${fmtMm(L, 1)} mm, ${shareNote}) absorbs tolerance drift from stacked filter drawers, covers double-thickness glass offsets (+0.67 mm per 2 mm filter), and nudges fast f/4.8–f/5.6 flattener trains back into the sweet spot where the critical focus zone shrinks below 60 µm. Built as ${frontText} to ${rearText}.`;
        case "bridge5":
          return `A ${fmtMm(L, 1)} mm step bridges the exact 5.0 mm gap created whenever a cooled camera's removable tilt plate comes off (for example dropping flange depth from 17.5 mm to 12.5 mm). Inline between ${frontText} and ${rearText}, ${brandCue}'s ring restores mechanical clearance for filter wheels or brings a 50 mm T-adapter flush to 55.0 mm.`;
        case "mid10":
          return `Spanning ${fmtMm(L, 1)} mm (${String(pct55)}% of a standard 55 mm refractor train), this intermediate sleeve matches common camera nosepieces and balances an electronic filter wheel plus OAG stack. Its ${frontText} entry and ${rearText} exit avoid piling thin shims together, lowering tilt risk on ${camName}-class imaging trains.`;
        case "core15":
          return isStepSpacer
            ? `Stepping threads from ${frontText} down to ${rearText} while adding ${fmtMm(L, 1)} mm replaces a separate converter ring and extension tube in one rigid body. That exact ${fmtMm(L, 1)} mm jump anchors the classic 17.5 + 21 + 16.5 = 55.0 mm reducer spacing triangle used on ZWO APS-C rigs.`
            : `Covering ${fmtMm(L, 1)} mm (${String(pct55)}% of 55 mm), this mid-span barrel slots directly between a reducer output and a 20 mm filter wheel or 21 mm drawer. Using a single ${brandCue} ${frontText} → ${rearText} body cuts thread-stack play and simplifies tear-down in the dark.`;
        case "barrel20":
          return `Built around the ${fmtMm(L, 1)} mm primary spacing block, this barrel substitutes cleanly for a 20 mm filter wheel or 21 mm magnetic drawer when shooting one-shot color without wheel hardware. Terminating in ${frontText} on the telescope side and ${rearText} toward the sensor preserves rigid coaxial alignment.`;
        case "long30":
          return `Reaching ${fmtMm(L, 1)} mm in a single machined cylinder keeps long-throw Schmidt-Cassegrain trains rigid without chaining three shorter tubes together. Between ${frontText} and ${rearText}, it consumes ${String(pct55)}% of a 55 mm refractor train or roughly a fifth of a 146.05 mm EdgeHD imaging stack.`;
      }
    })();

    const p2 = (() => {
      if (family === "m54") {
        return `Stack budget with ${camName} (${fmtMm(camFlange, 1)} mm flange): ${fmtMm(rem55, 1)} mm remains to hit a 55.0 mm full-frame flattener plane, ${fmtMm(rem133, 2)} mm to EdgeHD 8" native (133.35 mm), or ${fmtMm(rem146, 2)} mm to EdgeHD 9.25"/11"/14" (146.05 mm). ${threadProfile}`;
      }
      if (family === "m48") {
        return `In an ${otaName} + ${camName} (${fmtMm(camFlange, 1)} mm flange) chain, adding this ${fmtMm(L, 1)} mm sleeve leaves ${fmtMm(rem55, 1)} mm to 55.0 mm — or ${fmtMm(rem105, 1)} mm inside a 105.0 mm Celestron f/6.3 SCT setup. ${threadProfile}`;
      }
      return `Budget check on ${otaName} with ${camName} (${fmtMm(camFlange, 1)} mm flange): ${fmtMm(rem55, 1)} mm remains before reaching 55.0 mm (${altTargetNote}). ${threadProfile}`;
    })();

    // Add a concise thread-and-length-unique mechanical tip so Baader M48 vs M54 same-length pages diverge further
    const p3 =
      family === "m54"
        ? `${brandCue} M54×0.75 heavy-wall bore prevents vignetting on 43.3 mm full-frame corners when an OAG prism sits ahead of the camera flange.`
        : family === "m48"
          ? `${brandCue} M48×0.75 rear male shoulder threads straight onto standard 2-inch reducer backs and M48 filter drawers without step-up rings.`
          : `Because T2 uses a 0.75 mm fine pitch (${fmtMm(L, 1)} mm total), keep it separate from legacy M42×1.0 Pentax lens tubes to avoid cross-threading.`;

    return [p1, p2, p3];
  }

  if (locale === "de") {
    const mathLine =
      family === "m54"
        ? `Restweg mit ${camName} (${fmtMm(camFlange, 1)} mm Auflagemaß): ${fmtMm(rem55, 1)} mm bis 55,0 mm bzw. ${fmtMm(rem146, 2)} mm bis EdgeHD 146,05 mm.`
        : family === "m48"
          ? `Abstandsbilanz mit ${otaName} und ${camName} (${fmtMm(camFlange, 1)} mm): ${fmtMm(rem55, 1)} mm bis 55,0 mm, oder ${fmtMm(rem105, 1)} mm bis 105,0 mm am SCT-Reducer.`
          : `Mit ${camName} (${fmtMm(camFlange, 1)} mm Auflagemaß) verbleiben ${fmtMm(rem55, 1)} mm bis zur 55,0-mm-Ebene (${shareNote}).`;
    const roleLine =
      tier === "micro1"
        ? `Der ${fmtMm(L, 1)}-mm-Feinabstimmring (${frontText} → ${rearText}) kompensiert exakt den Glasweg von 3-mm-Schmalbandfiltern (+1,00 mm) und korrigiert leichte Randunschärfe.`
        : tier === "fine2"
          ? `Zwei Millimeter Baulänge (${frontText} → ${rearText}) gleichen Filterglasversatz (+0,67 mm bei 2 mm Glas) und Toleranzen in Filterschubladen präzise aus.`
          : tier === "bridge5"
            ? `Die ${fmtMm(L, 1)}-mm-Hülse schließt exakt den 5-mm-Sprung nach Demontage einer Tilt-Platte (17,5 → 12,5 mm) am Übergang ${frontText} → ${rearText}.`
            : tier === "mid10"
              ? `Mit ${fmtMm(L, 1)} mm (${String(pct55)}% von 55 mm) ersetzt diese Mittelhülse mehrere dünne Ringe zwischen ${frontText} und ${rearText}.`
              : tier === "core15"
                ? `Das ${fmtMm(L, 1)}-mm-Kernelement (${frontText} → ${rearText}) bildet den zentralen Baustein klassischer 55-mm-Abstandsstapel mit Filterrad oder OAG.`
                : tier === "barrel20"
                  ? `Mit ${fmtMm(L, 1)} mm optischer Länge ersetzt diese Hülse bei Farbkameras ein 20-mm-Filterrad oder eine 21-mm-Schublade (${frontText} → ${rearText}).`
                  : `Das ${fmtMm(L, 1)}-mm-Langrohr überbrückt große Arbeitsabstände (105 / 133,35 / 146,05 mm) verwindungssteif in einem Stück (${frontText} → ${rearText}).`;
    return [roleLine, `${mathLine} ${threadProfile}`];
  }

  if (locale === "fr") {
    const roleLine =
      tier === "micro1"
        ? `Cette cale de ${fmtMm(L, 1)} mm (${frontText} → ${rearText}) compense l'allongement optique d'un filtre 3 mm (+1,00 mm) et corrige un léger défaut d'étoiles en bord de champ.`
        : tier === "fine2"
          ? `Avec ${fmtMm(L, 1)} mm de tirage (${frontText} → ${rearText}), elle rattrape le décalage de mise au point dû aux filtres 2 mm (+0,67 mm) et aux tolérances de tiroir.`
          : tier === "bridge5"
            ? `Ce segment de ${fmtMm(L, 1)} mm comble exactement l'écart de 5 mm créé en retirant une bague de tilt (17,5 → 12,5 mm) entre ${frontText} et ${rearText}.`
            : tier === "mid10"
              ? `Représentant ${String(pct55)}% d'un train de 55 mm, ce tube de ${fmtMm(L, 1)} mm (${frontText} → ${rearText}) remplace avantageusement un empilement de fines cales.`
              : tier === "core15"
                ? `Ce tube de ${fmtMm(L, 1)} mm (${frontText} → ${rearText}) structure le triangle classique de backfocus 55 mm sur les trains avec tiroir ou roue à filtres.`
                : tier === "barrel20"
                  ? `Long de ${fmtMm(L, 1)} mm (${frontText} → ${rearText}), il remplace à l'identique une roue à filtres de 20 mm ou un tiroir de 21 mm en caméra couleur.`
                  : `Ce tube long de ${fmtMm(L, 1)} mm (${frontText} → ${rearText}) couvre les backfocus SCT importants (105 / 133,35 / 146,05 mm) en une seule pièce rigide.`;
    const mathLine =
      family === "m54"
        ? `Avec ${camName} (${fmtMm(camFlange, 1)} mm) : ${fmtMm(rem55, 1)} mm restants vers 55 mm, ou ${fmtMm(rem146, 2)} mm vers 146,05 mm (EdgeHD).`
        : family === "m48"
          ? `Sur ${otaName} + ${camName} (${fmtMm(camFlange, 1)} mm) : ${fmtMm(rem55, 1)} mm restants vers 55 mm, ou ${fmtMm(rem105, 1)} mm vers 105 mm (SCT f/6,3).`
          : `Bilan avec ${camName} (${fmtMm(camFlange, 1)} mm) : ${fmtMm(rem55, 1)} mm restants pour atteindre 55,0 mm (${shareNote}).`;
    return [roleLine, `${mathLine} ${threadProfile}`];
  }

  if (locale === "es") {
    const roleLine =
      tier === "micro1"
        ? `Este espaciador fino de ${fmtMm(L, 1)} mm (${frontText} → ${rearText}) compensa exactamente el desplazamiento de un filtro de 3 mm (+1,00 mm) y afina la planitud en las esquinas.`
        : tier === "fine2"
          ? `Sus ${fmtMm(L, 1)} mm (${frontText} → ${rearText}) absorben el desfase de filtros de 2 mm (+0,67 mm) y holguras de portafiltros en tubos rápidos.`
          : tier === "bridge5"
            ? `Cubre exactamente los 5 mm perdidos al desmontar la placa de inclinación (17,5 → 12,5 mm) manteniendo el paso ${frontText} → ${rearText}.`
            : tier === "mid10"
              ? `Aporta ${fmtMm(L, 1)} mm (${String(pct55)}% de un tren de 55 mm) entre ${frontText} y ${rearText}, evitando apilar anillos delgados.`
              : tier === "core15"
                ? `Con ${fmtMm(L, 1)} mm (${frontText} → ${rearText}), actúa como eslabón central en trenes de 55 mm junto a ruedas portafiltros u OAG.`
                : tier === "barrel20"
                  ? `Sus ${fmtMm(L, 1)} mm (${frontText} → ${rearText}) sustituyen directamente una rueda de 20 mm o un cajón de 21 mm cuando se dispara con cámaras en color.`
                  : `Tubo largo de ${fmtMm(L, 1)} mm (${frontText} → ${rearText}) ideal para distancias SCT de 105 / 133,35 / 146,05 mm en una pieza rígida.`;
    const mathLine =
      family === "m54"
        ? `Con ${camName} (${fmtMm(camFlange, 1)} mm): quedan ${fmtMm(rem55, 1)} mm hasta 55 mm o ${fmtMm(rem146, 2)} mm hasta EdgeHD 146,05 mm.`
        : family === "m48"
          ? `En ${otaName} + ${camName} (${fmtMm(camFlange, 1)} mm): quedan ${fmtMm(rem55, 1)} mm hasta 55 mm o ${fmtMm(rem105, 1)} mm hasta 105 mm (SCT f/6,3).`
          : `Cálculo con ${camName} (${fmtMm(camFlange, 1)} mm): faltan ${fmtMm(rem55, 1)} mm para llegar a 55,0 mm (${shareNote}).`;
    return [roleLine, `${mathLine} ${threadProfile}`];
  }

  if (locale === "ja") {
    const roleLine =
      tier === "micro1"
        ? `${fmtMm(L, 1)}mmの微調整リング（${frontText} → ${rearText}）は、厚さ3mmナローバンドフィルターのガラス光路長補正（+1.00mm）や、周辺星像がわずかに伸びる際の追い込みに最適です。`
        : tier === "fine2"
          ? `${fmtMm(L, 1)}mm厚（${frontText} → ${rearText}）は2mmガラスフィルターの屈折補正（+0.67mm）や、ドロワー積層時の公差調整に役立ちます。`
          : tier === "bridge5"
            ? `チルトプレートを外した際の段差5mm（17.5mm → 12.5mm）を埋められる${fmtMm(L, 1)}mmスペーサーです（${frontText} → ${rearText}）。`
            : tier === "mid10"
              ? `標準55mmバックフォーカスの${String(pct55)}%を占める${fmtMm(L, 1)}mm中間延長筒（${frontText} → ${rearText}）で、薄いリングの多段積みによるスケアリング悪化を抑えます。`
              : tier === "core15"
                ? `${fmtMm(L, 1)}mm（${frontText} → ${rearText}）は、17.5mmカメラ＋21mmドロワー＋16.5mm等の定番55mm構成を支える中核パーツです。`
                : tier === "barrel20"
                  ? `カラーカメラ単体で20mmフィルターホイールや21mmドロワーを外した際の置換用として、${fmtMm(L, 1)}mm（${frontText} → ${rearText}）がそのまま機能します。`
                  : `シュミカセの105mm／133.35mm／146.05mmなど長いバックフォーカスを一体構造で稼げる${fmtMm(L, 1)}mmロング延長筒です（${frontText} → ${rearText}）。`;
    const mathLine =
      family === "m54"
        ? `${camName}（フランジ${fmtMm(camFlange, 1)}mm）接続時の残り距離は55mmまで${fmtMm(rem55, 1)}mm、EdgeHD 146.05mmまで${fmtMm(rem146, 2)}mmです。`
        : family === "m48"
          ? `${otaName}＋${camName}（${fmtMm(camFlange, 1)}mm）では55mmまで残り${fmtMm(rem55, 1)}mm、SCT f/6.3の105mmまで残り${fmtMm(rem105, 1)}mmです。`
          : `${camName}（フランジ${fmtMm(camFlange, 1)}mm）併用時、55mm基準面まで残り${fmtMm(rem55, 1)}mmです。`;
    return [roleLine, `${mathLine}${threadProfile}`];
  }

  // zh
  const roleLine =
    tier === "micro1"
      ? `该 ${fmtMm(L, 1)}mm 微调垫圈（${frontText} → ${rearText}）主要用于精确抵消 3mm 无框窄带滤镜引入的 +1.00mm 玻璃光程偏移，或在四角星点出现轻微切向拉线时做最后 1mm 精细收敛。`
      : tier === "fine2"
        ? `${fmtMm(L, 1)}mm 精调环（${frontText} → ${rearText}）适合补偿 2mm 宽带/双窄带滤镜折射偏移（+0.67mm）以及滤镜抽屉叠装时的加工公差，尤其适用于焦比 f/4.8–f/5.6 的窄焦深系统。`
        : tier === "bridge5"
          ? `这枚 ${fmtMm(L, 1)}mm 过渡环（${frontText} → ${rearText}）正好填补拆下相机倾斜板后的 5mm 法兰差值（17.5mm → 12.5mm），也可将 50mm T 转接筒补齐至标准 55mm。`
          : tier === "mid10"
            ? `${fmtMm(L, 1)}mm 中段延长筒（占标准 55mm 后截距的 ${String(pct55)}%，接口 ${frontText} → ${rearText}）可替代多枚薄垫圈叠装，降低螺纹同轴误差与倾角风险。`
            : tier === "core15"
              ? isStepSpacer
                ? `${fmtMm(L, 1)}mm 变径延长筒一体化完成 ${frontText} → ${rearText} 转接与主段垫长，常用于 ZWO 经典的「17.5 + 21 + 16.5 = 55mm」减焦配环链。`
                : `${fmtMm(L, 1)}mm 主段延长筒（${frontText} → ${rearText}）位于减焦镜输出与 20mm 滤镜轮/21mm 抽屉之间，单节承力更稳固、暗夜拆装更简便。`
              : tier === "barrel20"
                ? `光程 ${fmtMm(L, 1)}mm（${frontText} → ${rearText}）可在彩色相机不挂载 20mm 滤镜轮或 21mm 抽屉时实现等距直替，保持传感器仍落在标准 55mm 焦平面。`
                : `${fmtMm(L, 1)}mm 长行程延长筒（${frontText} → ${rearText}）专为 SCT f/6.3（105mm）或 EdgeHD（133.35mm / 146.05mm）等长后截距光路设计，一节即可替代多段拼接。`;
  const mathLine =
    family === "m54"
      ? `配合 ${camName}（法兰距 ${fmtMm(camFlange, 1)}mm）时，距离 55mm 尚余 ${fmtMm(rem55, 1)}mm，距离 EdgeHD 8"（133.35mm）余 ${fmtMm(rem133, 2)}mm，距离 EdgeHD 9.25"–14"（146.05mm）余 ${fmtMm(rem146, 2)}mm。`
      : family === "m48"
        ? `在 ${otaName} + ${camName}（${fmtMm(camFlange, 1)}mm）组合中，接入后距 55mm 还差 ${fmtMm(rem55, 1)}mm，距施卡 f/6.3 标准 105mm 还差 ${fmtMm(rem105, 1)}mm。`
        : `配合 ${otaName} 与 ${camName}（${fmtMm(camFlange, 1)}mm 法兰距）时，距标准 55mm 后截距尚余 ${fmtMm(rem55, 1)}mm（${shareNote}）。`;
  return [roleLine, `${mathLine}${threadProfile}`];
}

function buildFilterWheelSummary(
  item: Extract<CatalogItem, { category: "optical_accessory" }>,
  ctx: ItemEngineeringContext,
  locale: Locale,
): string[] {
  const L = item.specs.opticalLengthMm;
  const frontText = formatPortReadable(ctx.frontPort, locale);
  const rearText = formatPortReadable(ctx.rearPort, locale);
  const slug = item.slug.toLowerCase();
  const is36 = slug.includes("36mm");
  const is125 = slug.includes("125in");
  const slotSpec = is36 ? "7×36mm unmounted" : is125 ? '8×1.25" mounted' : '5×2" mounted';
  const maxDiag = is36
    ? "28.3 mm (APS-C IMX571 down to ~f/4.5)"
    : is125
      ? "16–22 mm (IMX533 / IMX183)"
      : "43.3 mm (IMX455 full-frame)";
  const cam = ctx.pairedCameras?.[0];
  const camName = cam?.name ?? (is36 ? "ZWO ASI2600MM Pro" : is125 ? "ZWO ASI533MM Pro" : "ZWO ASI6200MM Pro");
  const camFlange = cam?.specs.flangeDistanceMm ?? 17.5;
  const rem55 = roundTo(55.0 - camFlange - L, 1);

  if (locale === "zh") {
    return [
      `盘位规格为 ${slotSpec}，壳体光程 ${fmtMm(L, 1)}mm（${frontText} → ${rearText}）。${is36 ? "36mm 无框片在 f/4.5 以上可稳定覆盖 APS-C（IMX571），相比 2 英寸方案重量更轻且滤镜成本更低。" : is125 ? "1.25 英寸带框滤镜 8 孔位适合窄带+LRGB 全套常驻，适配 IMX533 / IMX183 等中小画幅，但在 APS-C 或更快焦比下边缘会出现暗角。" : "2 英寸 5 孔位结合 M54 大口径直接面向 IMX455 全画幅相机与大像场摄星镜，兼顾大光圈透光率与零暗角要求。"}`,
      `与 ${camName}（法兰距 ${fmtMm(camFlange, 1)}mm）直连后已占用 ${fmtMm(camFlange + L, 1)}mm 光程，距离标准 55mm 后截距仅余 ${fmtMm(rem55, 1)}mm，可按实际需求搭配 ${is36 || is125 ? "16.5mm 或 11mm+OAG" : "M54 OAG-L（17.5mm）"}。`,
    ];
  }
  if (locale === "ja") {
    return [
      `${slotSpec} 構成の電動フィルターホイール（光路長 ${fmtMm(L, 1)}mm、${frontText} → ${rearText}）。適合イメージサークル目安は ${maxDiag} です。`,
      `${camName}（フランジ ${fmtMm(camFlange, 1)}mm）と組み合わせた際の残りバックフォーカスは55mm基準で ${fmtMm(rem55, 1)}mm となります。`,
    ];
  }
  if (locale === "de") {
    return [
      `Bestückung ${slotSpec} bei ${fmtMm(L, 1)} mm Baulänge (${frontText} → ${rearText}). Ausgelegt bis ca. ${maxDiag} ohne störende Vignettierung.`,
      `Mit ${camName} (${fmtMm(camFlange, 1)} mm Auflagemaß) bleiben ${fmtMm(rem55, 1)} mm bis zur 55,0-mm-Ebene frei.`,
    ];
  }
  if (locale === "fr") {
    return [
      `Carrousel ${slotSpec} d'une épaisseur optique de ${fmtMm(L, 1)} mm (${frontText} → ${rearText}), couvrant proprement ${maxDiag}.`,
      `Associée à ${camName} (${fmtMm(camFlange, 1)} mm), l'ensemble consomme ${fmtMm(camFlange + L, 1)} mm : il reste ${fmtMm(rem55, 1)} mm vers 55,0 mm.`,
    ];
  }
  if (locale === "es") {
    return [
      `Rueda de ${slotSpec} con ${fmtMm(L, 1)} mm de espesor óptico (${frontText} → ${rearText}), adecuada hasta ${maxDiag}.`,
      `Combinada con ${camName} (${fmtMm(camFlange, 1)} mm), deja ${fmtMm(rem55, 1)} mm disponibles hasta el plano de 55,0 mm.`,
    ];
  }
  // en: intentionally distinct phrasing between 36mm, 1.25", and 2"
  if (is36) {
    return [
      `Seven unmounted 36 mm filter positions ride inside a ${fmtMm(L, 1)} mm body (${frontText} → ${rearText}), hitting the sweet spot for APS-C monochrome chips like IMX571 down to roughly f/4.5 without buying full 2-inch glass.`,
      `Bolt directly onto ${camName} (${fmtMm(camFlange, 1)} mm flange) for a ${fmtMm(camFlange + L, 1)} mm base stack, leaving ${fmtMm(rem55, 1)} mm to complete a 55.0 mm refractor train using an OAG or M42/M48 spacer.`,
    ];
  }
  if (is125) {
    return [
      `Eight threaded 1.25-inch mounted slots hold LRGB plus Ha/OIII/SII simultaneously in a compact ${fmtMm(L, 1)} mm housing (${frontText} → ${rearText}). Clear aperture comfortably illuminates ${maxDiag}, keeping planetary and square-sensor deep-sky rigs affordable.`,
      `Pairing with ${camName} (${fmtMm(camFlange, 1)} mm flange) consumes ${fmtMm(camFlange + L, 1)} mm, leaving exactly ${fmtMm(rem55, 1)} mm forward of the wheel face before reaching 55.0 mm.`,
    ];
  }
  return [
    `Five 2-inch mounted slots in an M54 wide-bore ${fmtMm(L, 1)} mm chassis (${frontText} → ${rearText}) feed ${maxDiag} without corner falloff on fast astrographs.`,
    `Coupled to ${camName} (${fmtMm(camFlange, 1)} mm flange), ${fmtMm(rem55, 1)} mm stays open to meet 55.0 mm — an exact drop-in match for a 17.5 mm OAG-L.`,
  ];
}

function buildReducerSummary(
  item: Extract<CatalogItem, { category: "optical_accessory" }>,
  ctx: ItemEngineeringContext,
  locale: Locale,
): string[] {
  const mag = item.specs.magnificationFactor ?? 1;
  const targetBf = item.specs.targetBackfocusOverrideMm ?? 55;
  const frontText = formatPortReadable(ctx.frontPort, locale);
  const rearText = formatPortReadable(ctx.rearPort, locale);
  const ota = ctx.pairedOtas?.[0];
  const cam = ctx.pairedCameras?.[0];
  const camFlange = cam?.specs.flangeDistanceMm ?? 17.5;
  const camName = cam?.name ?? "ASI2600MC Pro";
  const speedGain = roundTo(1 / (mag * mag), 2);
  const rem = roundTo(targetBf - camFlange, 2);

  if (ota !== undefined) {
    const newFl = roundTo(ota.specs.focalLengthMm * mag, 0);
    const newFr = roundTo(ota.specs.focalRatio * mag, 2);
    const pixel = cam?.specs.pixelSizeUm ?? 3.76;
    const sensorW = cam?.specs.sensorWidthMm ?? 23.5;
    const sensorH = cam?.specs.sensorHeightMm ?? 15.7;
    const fovW = roundTo((57.2958 * sensorW) / newFl, 2);
    const fovH = roundTo((57.2958 * sensorH) / newFl, 2);
    const scale = roundTo((206.265 * pixel) / newFl, 2);
    const roleHintEn =
      newFl < 400
        ? "widefield emission-nebula framing"
        : newFl < 750
          ? "versatile mid-field nebula and cluster imaging"
          : "high-resolution galaxy and planetary-nebula reach";
    if (locale === "zh") {
      return [
        `搭配 ${ota.name}（原生 ${String(ota.specs.focalLengthMm)}mm f/${String(ota.specs.focalRatio)}，口径 ${String(ota.specs.apertureMm)}mm）时，等效焦距缩短至 ${String(newFl)}mm、焦比提速至 f/${String(newFr)}，单帧集光效率提升约 ${String(speedGain)}×（${frontText} → ${rearText}）。`,
        `严格工作后截距 ${fmtMm(targetBf, 2)}mm；按 ${camName}（法兰距 ${fmtMm(camFlange, 1)}mm，像元 ${String(pixel)}μm）计算需补足 ${fmtMm(rem, 2)}mm，视野约 ${String(fovW)}°×${String(fovH)}°、采样率 ${String(scale)}"/px。`,
      ];
    }
    if (locale === "ja") {
      return [
        `${ota.name}（${String(ota.specs.focalLengthMm)}mm F${String(ota.specs.focalRatio)}）併用時、合成焦点距離 ${String(newFl)}mm・F${String(newFr)}（露出速度約 ${String(speedGain)}×）へ変換します（${frontText} → ${rearText}）。`,
        `規定バックフォーカスは ${fmtMm(targetBf, 2)}mm。${camName}（フランジ ${fmtMm(camFlange, 1)}mm）では残り ${fmtMm(rem, 2)}mm の延長リングが必要で、画角 ${String(fovW)}°×${String(fovH)}°（${String(scale)}"/px）です。`,
      ];
    }
    if (locale === "de") {
      return [
        `An ${ota.name} (${String(ota.specs.apertureMm)} mm / ${String(ota.specs.focalLengthMm)} mm f/${String(ota.specs.focalRatio)}) sinkt die Brennweite auf ${String(newFl)} mm bei f/${String(newFr)} (${String(speedGain)}× schneller, ${frontText} → ${rearText}).`,
        `Geforderter Arbeitsabstand: ${fmtMm(targetBf, 2)} mm. Mit ${camName} (${fmtMm(camFlange, 1)} mm) verbleiben ${fmtMm(rem, 2)} mm; Bildfeld ${String(fovW)}°×${String(fovH)}° bei ${String(scale)}"/px.`,
      ];
    }
    if (locale === "fr") {
      return [
        `Monté sur ${ota.name} (${String(ota.specs.apertureMm)} mm / ${String(ota.specs.focalLengthMm)} mm f/${String(ota.specs.focalRatio)}), la focale descend à ${String(newFl)} mm à f/${String(newFr)} (×${String(speedGain)}, ${frontText} → ${rearText}).`,
        `Backfocus imposé : ${fmtMm(targetBf, 2)} mm. Avec ${camName} (${fmtMm(camFlange, 1)} mm), prévoir ${fmtMm(rem, 2)} mm (champ ${String(fovW)}°×${String(fovH)}°, ${String(scale)}"/px).`,
      ];
    }
    if (locale === "es") {
      return [
        `Con ${ota.name} (${String(ota.specs.apertureMm)} mm / ${String(ota.specs.focalLengthMm)} mm f/${String(ota.specs.focalRatio)}), la focal baja a ${String(newFl)} mm en f/${String(newFr)} (${String(speedGain)}× más rápido, ${frontText} → ${rearText}).`,
        `Backfocus requerido: ${fmtMm(targetBf, 2)} mm. Con ${camName} (${fmtMm(camFlange, 1)} mm) restan ${fmtMm(rem, 2)} mm (campo ${String(fovW)}°×${String(fovH)}°, ${String(scale)}"/px).`,
      ];
    }
    if (newFl < 400) {
      return [
        `Matched to the ${String(ota.specs.apertureMm)} mm ${ota.name}, this ${String(mag)}× reducer drops ${String(ota.specs.focalLengthMm)} mm f/${String(ota.specs.focalRatio)} down to a fast ${String(newFl)} mm f/${String(newFr)} (${String(speedGain)}× exposure gain) built for ${roleHintEn}.`,
        `Between ${frontText} and ${rearText}, target ${fmtMm(targetBf, 2)} mm backfocus. Subtracting ${camName}'s ${fmtMm(camFlange, 1)} mm flange leaves ${fmtMm(rem, 2)} mm, spanning ${String(fovW)}° × ${String(fovH)}° at ${String(scale)}"/px.`,
      ];
    }
    if (newFl < 750) {
      return [
        `Paired with ${ota.name} (${String(ota.specs.focalLengthMm)} mm f/${String(ota.specs.focalRatio)}), the ${String(mag)}× corrector yields ${String(newFl)} mm f/${String(newFr)} (${String(speedGain)}× faster photon collection) for ${roleHintEn}.`,
        `Keep ${fmtMm(targetBf, 2)} mm spacing strictly from the ${rearText} shoulder: ${camName} (${fmtMm(camFlange, 1)} mm flange) leaves ${fmtMm(rem, 2)} mm for drawers or tubes, framing ${String(fovW)}° × ${String(fovH)}° (${String(scale)}"/px).`,
      ];
    }
    return [
      `Long-focal match for the ${String(ota.specs.apertureMm)} mm ${ota.name}: stepping ${String(ota.specs.focalLengthMm)} mm down to ${String(newFl)} mm at f/${String(newFr)} cuts integration time by ${String(speedGain)}× for ${roleHintEn}.`,
      `Optical train ${frontText} → ${rearText} demands ${fmtMm(targetBf, 2)} mm backfocus — ${fmtMm(rem, 2)} mm remains ahead of ${camName} (${fmtMm(camFlange, 1)} mm), producing a ${String(fovW)}° × ${String(fovH)}° field at ${String(scale)}"/px.`,
    ];
  }

  return [
    locale === "zh"
      ? `将主镜焦比缩短为原值 ${String(mag)}×（集光效率约 ${String(speedGain)}×），前端 ${frontText} 至后端 ${rearText}，目标后截距 ${fmtMm(targetBf, 2)}mm。`
      : `Scales focal ratio by ${String(mag)}× (~${String(speedGain)}× faster imaging) across ${frontText} → ${rearText} with a strict ${fmtMm(targetBf, 2)} mm working backfocus (${fmtMm(rem, 2)} mm remaining with a ${fmtMm(camFlange, 1)} mm camera flange).`,
  ];
}

function buildGenericAccessorySummary(
  item: Extract<CatalogItem, { category: "optical_accessory" }>,
  ctx: ItemEngineeringContext,
  locale: Locale,
): string[] {
  const L = item.specs.opticalLengthMm;
  const frontText = formatPortReadable(ctx.frontPort, locale);
  const rearText = formatPortReadable(ctx.rearPort, locale);
  const pitchTrap = ctx.frontPort?.threadStandard === "M42x1.0" || ctx.rearPort?.threadStandard === "M42x1.0";
  const sameMale = ctx.frontPort?.gender === "male" && ctx.rearPort?.gender === "male";
  const rem55 = roundTo(55.0 - 17.5 - L, 1);

  if (item.specs.accessoryType === "guidescope") {
    const fl = L;
    const is40 = item.slug.includes("40mm");
    const aperture = is40 ? 40 : 30;
    const fRatio = roundTo(fl / aperture, 1);
    const scale375 = roundTo((206.265 * 3.75) / fl, 2);
    const scale29 = roundTo((206.265 * 2.9) / fl, 2);
    return [
      locale === "zh"
        ? `独立导星镜口径 ${String(aperture)}mm、焦距 ${fmtMm(fl, 0)}mm（f/${String(fRatio)}）；搭配 3.75μm（如 ASI120MM Mini）采样率约 ${String(scale375)}"/px，搭配 2.9μm（如 ASI220MM Mini）约 ${String(scale29)}"/px。${is40 ? "集光面积约为 30mm 款的 1.78 倍，更适合搭配 500–800mm 主镜。" : "极致轻量化设计，推荐用于 200–500mm 广域摄星镜。"}`
        : locale === "ja"
          ? `口径${String(aperture)}mm・焦点距離${fmtMm(fl, 0)}mm（F${String(fRatio)}）のガイド鏡。3.75μm画素で ${String(scale375)}"/px、2.9μm画素で ${String(scale29)}"/px です。`
          : is40
            ? `${String(aperture)} mm f/${String(fRatio)} guide optic gathering 78% more starlight than a 30 mm unit — rated comfortably for 500–800 mm refractors. Sampling hits ${String(scale375)}"/px (3.75 µm) or ${String(scale29)}"/px (2.9 µm).`
            : `Ultralight ${String(aperture)} mm f/${String(fRatio)} mini guide scope (${fmtMm(fl, 0)} mm focal length) built for portable 200–500 mm widefield rigs. Expect ${String(scale375)}"/px on 3.75 µm pixels or ${String(scale29)}"/px on 2.9 µm pixels.`,
    ];
  }

  if (item.specs.accessoryType === "t_ring") {
    const isCanonEf = (ctx.rearPort?.threadStandard ?? "").includes("Canon_EF");
    const bodyFlange = isCanonEf ? 44.0 : 18.0;
    const total = roundTo(bodyFlange + L, 1);
    const left = roundTo(55.0 - total, 1);
    const frontClearance = getThreadClearanceProfile(detectThreadFamily(ctx.frontPort), locale);
    const p1 =
      locale === "zh"
        ? `接口转换：${frontText} → ${rearText}（机械光程 ${fmtMm(L, 1)}mm）。搭配机身法兰距 ${fmtMm(bodyFlange, 1)}mm 后总计 ${fmtMm(total, 1)}mm，距离 55mm 标准平场后截距${left === 0 ? "正好零误差直连" : `还需补充 ${fmtMm(left, 1)}mm`}。`
        : `Couples ${frontText} → ${rearText} with ${fmtMm(L, 1)} mm body thickness. Combined with a ${fmtMm(bodyFlange, 1)} mm camera flange (${fmtMm(total, 1)} mm total), ${left === 0 ? "it lands squarely at 55.0 mm with no extra spacer needed." : `you still need ${fmtMm(left, 1)} mm to reach a 55.0 mm flattener plane.`}`;
    return frontClearance ? [p1, frontClearance] : [p1];
  }

  if (item.specs.accessoryType === "oag") {
    return [
      locale === "zh"
        ? `棱镜体占用 ${fmtMm(L, 1)}mm 轴向空间（${frontText} → ${rearText}），搭配 17.5mm 制冷相机后距 55mm 尚余 ${fmtMm(rem55, 1)}mm，可按主镜需求接入滤镜轮或延长筒。`
        : `An off-axis prism block takes ${fmtMm(L, 1)} mm along the ${frontText} → ${rearText} path. Behind a 17.5 mm cooled camera, ${fmtMm(rem55, 1)} mm stays open to meet 55.0 mm — letting a 20 mm filter wheel fit cleanly once tilt plates are configured.`,
    ];
  }

  if (item.specs.accessoryType === "filter_drawer") {
    return [
      locale === "zh"
        ? `磁吸式滤镜抽屉光程 ${fmtMm(L, 1)}mm（${frontText} → ${rearText}），装入 2mm 玻璃滤镜需在物理后截距额外加长 +0.67mm（55.67mm）；配合 17.5mm 相机后余 ${fmtMm(rem55, 1)}mm。`
        : `Swapping magnetic filter trays inside this ${fmtMm(L, 1)} mm housing (${frontText} → ${rearText}) leaves ${fmtMm(rem55, 1)} mm behind a 17.5 mm cooled camera before 55.0 mm. Remember to add +0.67 mm for a 2 mm glass filter (55.67 mm effective target).`,
    ];
  }

  if (item.specs.accessoryType === "rotator") {
    return [
      locale === "zh"
        ? `旋转构图机构厚度 ${fmtMm(L, 1)}mm（${frontText} → ${rearText}），在保持传感器倾角与后截距不变的前提下自由旋转画幅角度；配合 17.5mm 相机后距 55mm 余 ${fmtMm(rem55, 1)}mm。`
        : `Rotating frames without breaking focus consumes ${fmtMm(L, 1)} mm (${frontText} → ${rearText}). Ahead of a 17.5 mm camera flange, ${fmtMm(rem55, 1)} mm remains inside a 55.0 mm budget.`,
    ];
  }

  // adapter
  if (pitchTrap) {
    return [
      locale === "zh"
        ? `螺距转换警告：前端 ${frontText} 为 1.0mm 老式粗牙（如 Pentax M42），严禁直接强拧 0.75mm T2 细牙！此环占用 ${fmtMm(L, 1)}mm 光程并安全输出 ${rearText}。`
        : `Thread-pitch trap guard: ${frontText} uses a legacy 1.0 mm coarse pitch that will bind or strip standard 0.75 mm T2 threads if mated directly. This ${fmtMm(L, 1)} mm bridge safely adapts the pitch to ${rearText}.`,
    ];
  }
  const frontClearance = getThreadClearanceProfile(detectThreadFamily(ctx.frontPort), locale);
  if (sameMale) {
    const p1 =
      locale === "zh"
        ? `双公口变向联轴环（${frontText} → ${rearText}，占用 ${fmtMm(L, 1)}mm），专用于将两个母口设备（如滤镜轮与相机机身）安全对接。`
        : `Dual-male reversing coupler (${frontText} → ${rearText}, ${fmtMm(L, 1)} mm optical draw) joins two female-threaded housings such as a filter wheel face and camera front plate.`;
    return frontClearance ? [p1, frontClearance] : [p1];
  }
  const p1 =
    locale === "zh"
      ? `机械转接路径为 ${frontText} → ${rearText}，实测光程 ${fmtMm(L, 1)}mm；接在 17.5mm 法兰相机前，距 55mm 标准平场平面还余 ${fmtMm(rem55, 1)}mm。`
      : `Transitions mechanically from ${frontText} to ${rearText} with ${fmtMm(L, 1)} mm of axial draw. Placed directly ahead of a 17.5 mm camera flange, ${fmtMm(rem55, 1)} mm remains toward a 55.0 mm flattener plane.`;
  return frontClearance ? [p1, frontClearance] : [p1];
}

export function buildItemEngineeringSummary(
  item: CatalogItem,
  context: ItemEngineeringContext,
): ItemEngineeringSummary {
  const locale: Locale = context.locale ?? "en";
  const heading = ENGINEERING_HEADINGS[locale];

  switch (item.category) {
    case "optical_accessory": {
      const t = item.specs.accessoryType;
      if (t === "spacer") {
        return { heading, paragraphs: buildSpacerSummary(item, context, locale) };
      }
      if (t === "filter_wheel") {
        return { heading, paragraphs: buildFilterWheelSummary(item, context, locale) };
      }
      if (t === "reducer_flattener" || t === "flattener") {
        return { heading, paragraphs: buildReducerSummary(item, context, locale) };
      }
      return { heading, paragraphs: buildGenericAccessorySummary(item, context, locale) };
    }
    case "filter": {
      const s = item.specs;
      const shiftMm = roundTo((s.thicknessMm * (s.refractiveIndex - 1)) / s.refractiveIndex, 2);
      const eff55 = roundTo(55.0 + shiftMm, 2);
      const p =
        locale === "zh"
          ? `折射光程补偿公式 Δ = d×(n−1)/n = ${String(s.thicknessMm)}×(${String(s.refractiveIndex)}−1)/${String(s.refractiveIndex)} = +${fmtMmFixed(shiftMm, 2)}mm；接入标准 55mm 平场镜后截距后，实际物理距离需调整为 ${fmtMmFixed(eff55, 2)}mm。`
          : locale === "ja"
            ? `ガラス光路長補正 Δ = ${String(s.thicknessMm)}×(${String(s.refractiveIndex)}−1)/${String(s.refractiveIndex)} = +${fmtMmFixed(shiftMm, 2)}mm。55mm基準の物理バックフォーカス目標は ${fmtMmFixed(eff55, 2)}mm になります。`
            : `Refractive focus shift: ${String(s.thicknessMm)} mm × (${String(s.refractiveIndex)}−1)/${String(s.refractiveIndex)} = +${fmtMmFixed(shiftMm, 2)} mm. With a 55.00 mm flattener, target ${fmtMmFixed(eff55, 2)} mm of physical metal spacing.`;
      return { heading, paragraphs: [p] };
    }
    case "ota": {
      const s = item.specs;
      const rayleigh = roundTo(138 / s.apertureMm, 2);
      const p =
        locale === "zh"
          ? `理论道斯分辨极限约 ${String(rayleigh)}"；搭配常见 3.76μm 制冷 CMOS 像元时采样率约 ${String(roundTo((206.265 * 3.76) / s.focalLengthMm, 2))}"/px。`
          : `Dawes resolution limit sits near ${String(rayleigh)}"; with a 3.76 µm CMOS sensor (e.g., IMX533/IMX571), native sampling is ${String(roundTo((206.265 * 3.76) / s.focalLengthMm, 2))}"/px.`;
      return { heading, paragraphs: [p] };
    }
    case "mount": {
      const s = item.specs;
      const maxPayload =
        s.driveType === "harmonic" ? (s.harmonicWithCwKg ?? s.harmonicNoCwKg ?? 0) : (s.ratedPayloadKg ?? 0);
      const sweetSpot = roundTo(maxPayload * 0.65, 1);
      const p =
        locale === "zh"
          ? `按长曝光深空摄影经验（65% 载重系数），推荐摄影系统总重控制在约 ${String(sweetSpot)} kg 以内（含主镜、导星与相机附件）。`
          : `For stable long-exposure guiding (~65% imaging guideline), keep total OTA, camera, and guiding payload near or below ${String(sweetSpot)} kg.`;
      return { heading, paragraphs: [p] };
    }
    case "camera": {
      const s = item.specs;
      const scale400 = roundTo((206.265 * s.pixelSizeUm) / 400, 2);
      const scale1000 = roundTo((206.265 * s.pixelSizeUm) / 1000, 2);
      const p =
        locale === "zh"
          ? `在 400mm 广域镜筒下采样率约 ${String(scale400)}"/px，在 1000mm 中长焦下约 ${String(scale1000)}"/px；对角线 ${String(s.diagonalMm)}mm。`
          : `Pixel scale lands at ${String(scale400)}"/px on a 400 mm widefield refractor and ${String(scale1000)}"/px at 1000 mm focal length (${String(s.diagonalMm)} mm sensor diagonal).`;
      return { heading, paragraphs: [p] };
    }
    case "smart_telescope": {
      const s = item.specs;
      const p =
        locale === "zh"
          ? `一体化免调焦与免后截距配环，原生视场 ${String(s.nativeFovWdeg)}°×${String(s.nativeFovHdeg)}°。`
          : `All-in-one optical path requires no manual spacers or flattener tuning, framing ${String(s.nativeFovWdeg)}° × ${String(s.nativeFovHdeg)}° natively.`;
      return { heading, paragraphs: [p] };
    }
  }
}
