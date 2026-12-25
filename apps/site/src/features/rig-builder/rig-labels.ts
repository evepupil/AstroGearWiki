import type { OpticalTrainLabels } from "@/components/optics/OpticalTrainSvg";
import type { PayloadMeterLabels } from "@/components/optics/PayloadMeter";
import type { SiteTranslator } from "@/lib/i18n";
import type { Locale } from "@/lib/types";

export interface RigBuilderLabels {
  readonly presetsHeading: string;
  readonly controlsHeading: string;
  readonly sectionMount: string;
  readonly sectionOptics: string;
  readonly sectionInlineTrain: string;
  readonly sectionCamera: string;
  readonly mountLabel: string;
  readonly includeLegacyToggle: string;
  readonly counterweightToggle: string;
  readonly counterweightMassLabel: string;
  readonly maxCwHint: string;
  readonly otaLabel: string;
  readonly reducerLabel: string;
  readonly noReducer: string;
  readonly compatibleReducersGroup: string;
  readonly otherReducersGroup: string;
  readonly oagLabel: string;
  readonly noOag: string;
  readonly filterWheelLabel: string;
  readonly noFilterWheel: string;
  readonly filterLabel: string;
  readonly noFilter: string;
  readonly testAdapterLabel: string;
  readonly noTestAdapter: string;
  readonly testAdapterHint: string;
  readonly cameraLabel: string;
  readonly tiltPlateToggle: string;
  readonly tiltPlateInstalledTemplate: string;
  readonly tiltPlateRemovedTemplate: string;
  readonly tiltPlateNotSupported: string;
  readonly extraWeightLabel: string;
  readonly resetDefaults: string;
  readonly openInFov: string;
  readonly spacerSolutionHeading: string;
  readonly spacerExactMatch: string;
  readonly spacerWithinToleranceTemplate: string;
  readonly spacerShortfallTemplate: string;
  readonly spacerAddShimTemplate: string;
  readonly spacerMicroShimNote: string;
  readonly spacerNoSolution: string;
  readonly spacerInsufficientNote: string;
  readonly spacerRemoveTiltAction: string;
  readonly spacerNoneNeeded: string;
  readonly spacerThreadBlockedNote: string;
  readonly bomHeading: string;
  readonly bomPart: string;
  readonly bomRole: string;
  readonly bomQty: string;
  readonly bomOpticalLength: string;
  readonly bomWeight: string;
  readonly bomPrice: string;
  readonly bomTotalWeight: string;
  readonly bomImagingPayload: string;
  readonly bomTotalPrice: string;
  readonly bomExtraPayloadRow: string;
  readonly bomRoleMount: string;
  readonly bomRoleFilter: string;
  readonly bomNeutralNote: string;
  readonly copyShareLink: string;
  readonly copyMarkdown: string;
  readonly exportPng: string;
  readonly exporting: string;
  readonly shareLinkCopied: string;
  readonly markdownCopied: string;
  readonly pngExported: string;
  readonly errorRecoveredFallback: string;
  readonly errorExportFailed: string;
  readonly dismiss: string;
  readonly pageTitle: string;
  readonly payloadMeter: PayloadMeterLabels;
  readonly opticalTrain: OpticalTrainLabels;
}

interface ExtraLocaleStrings {
  readonly presetsHeading: string;
  readonly controlsHeading: string;
  readonly sectionMount: string;
  readonly sectionOptics: string;
  readonly sectionInlineTrain: string;
  readonly sectionCamera: string;
  readonly maxCwHint: string;
  readonly compatibleReducersGroup: string;
  readonly otherReducersGroup: string;
  readonly testAdapterLabel: string;
  readonly noTestAdapter: string;
  readonly testAdapterHint: string;
  readonly tiltPlateNotSupported: string;
  readonly headroom: string;
  readonly noCwLimit: string;
  readonly withCwLimit: string;
  readonly counterweightStatus: string;
  readonly torqueEstimate: string;
  readonly netTorque: string;
  readonly momentArm: string;
  readonly zoneSafe: string;
  readonly zoneCaution: string;
  readonly zoneTight: string;
  readonly zoneDanger: string;
  readonly longTubeBadge: string;
  readonly longFocalBadge: string;
  readonly tripodTipBadge: string;
  readonly altAzFieldRotationTitle: string;
  readonly harmonicNearLimit: string;
  readonly harmonicOverLimit: string;
  readonly harmonicAddCwKit: string;
  readonly harmonicTorqueNear: string;
  readonly harmonicTorqueOver: string;
  readonly harmonicOverCounterweighted: string;
  readonly harmonicTorqueUnknown: string;
  readonly altAzOverLimit: string;
  readonly achievedDistance: string;
  readonly sensorPlaneLabel: string;
  readonly tiltRemovedBadge: string;
  readonly tiltInstalledBadge: string;
  readonly filterGlassLabel: string;
  readonly clickJunctionHint: string;
  readonly upstreamLabel: string;
  readonly downstreamLabel: string;
  readonly requiredAdapterLabel: string;
  readonly noInterface: string;
  readonly roleOta: string;
  readonly roleReducer: string;
  readonly roleFixedAcc: string;
  readonly roleSpacer: string;
  readonly roleCamera: string;
  readonly roleMount: string;
  readonly roleFilter: string;
  readonly statusSolvedExact: string;
  readonly statusSolvedTolerance: string;
  readonly statusPetzvalExempt: string;
  readonly statusThreadBlocked: string;
  readonly statusInsufficientBf: string;
  readonly statusNoSolution: string;
  readonly spacerShortfallTemplate: string;
  readonly spacerAddShimTemplate: string;
  readonly spacerInsufficientNote: string;
  readonly spacerRemoveTiltAction: string;
  readonly spacerNoneNeeded: string;
  readonly spacerThreadBlockedNote: string;
  readonly bomRole: string;
  readonly bomQty: string;
  readonly bomExtraPayloadRow: string;
  readonly bomNeutralNote: string;
  readonly needsFlattenerTitle: string;
  readonly needsFlattenerNote: string;
  readonly dedicatedReducerLabel: string;
  readonly dedicatedReducerHint: string;
}

const EXTRA_BY_LOCALE: Readonly<Record<Locale, ExtraLocaleStrings>> = {
  en: {
    presetsHeading: "Quick Presets",
    controlsHeading: "Rig Configuration",
    sectionMount: "1. Mount & Counterweight",
    sectionOptics: "2. Telescope & Reducer",
    sectionInlineTrain: "3. Inline Optical Train & Filters",
    sectionCamera: "4. Camera & Accessories",
    maxCwHint: "Max CW",
    compatibleReducersGroup: "Compatible Reducers / Flatteners",
    otherReducersGroup: "Other Reducers (Manual Test)",
    testAdapterLabel: "Optional Test / Manual Adapter",
    noTestAdapter: "None",
    testAdapterHint: "Select Vintage M42×1.0 adapter to verify thread pitch mismatch blocking.",
    tiltPlateNotSupported: "Fixed flange distance on this camera model.",
    headroom: "Remaining Headroom",
    noCwLimit: "No CW",
    withCwLimit: "With CW",
    counterweightStatus: "Counterweight",
    torqueEstimate: "Torque Estimate",
    netTorque: "Net",
    momentArm: "Arm",
    zoneSafe: "Safe",
    zoneCaution: "Caution",
    zoneTight: "Tight",
    zoneDanger: "Overload",
    longTubeBadge: "Long Tube Wind Load",
    longFocalBadge: "Long Focal Guiding",
    tripodTipBadge: "Tripod Stability",
    altAzFieldRotationTitle: "Field Rotation Advisory",
    harmonicNearLimit: "Approaching harmonic strain-wave capacity (≥85%).",
    harmonicOverLimit: "Exceeds active harmonic mount payload limit.",
    harmonicAddCwKit: "Install counterweight kit to unlock higher capacity",
    harmonicTorqueNear: "Net RA torque is approaching the recommended drive limit.",
    harmonicTorqueOver: "Net RA torque exceeds rated harmonic drive torque.",
    harmonicOverCounterweighted: "Counterweight torque exceeds payload torque (over-counterweighted).",
    harmonicTorqueUnknown: "Manufacturer max drive torque is undisclosed; verify balance conservatively.",
    altAzOverLimit: "Payload exceeds safe Alt-Az mechanical limit.",
    achievedDistance: "Achieved",
    sensorPlaneLabel: "Sensor",
    tiltRemovedBadge: "Tilt Removed",
    tiltInstalledBadge: "With Tilt Plate",
    filterGlassLabel: "Filter +t/3",
    clickJunctionHint: "Click or hover any thread badge to inspect port standard, gender, and pitch.",
    upstreamLabel: "Upstream Port",
    downstreamLabel: "Downstream Port",
    requiredAdapterLabel: "Suggested Bridge",
    noInterface: "No Thread",
    roleOta: "OTA",
    roleReducer: "Reducer",
    roleFixedAcc: "Accessory",
    roleSpacer: "Spacer",
    roleCamera: "Camera",
    roleMount: "Mount",
    roleFilter: "Filter",
    statusSolvedExact: "Exact Match",
    statusSolvedTolerance: "Within ±0.5 mm",
    statusPetzvalExempt: "Petzval Exempt",
    statusThreadBlocked: "Thread Blocked",
    statusInsufficientBf: "Insufficient Backfocus",
    statusNoSolution: "No Stack Found",
    spacerShortfallTemplate: "Short by +{mm} mm vs effective target.",
    spacerAddShimTemplate: "Add {mm} mm fine shim ring",
    spacerInsufficientNote: "Inline accessories + camera flange already exceed the target backfocus.",
    spacerRemoveTiltAction: "Remove Camera Tilt Plate",
    spacerNoneNeeded: "Direct connection satisfies target distance with zero extension rings.",
    spacerThreadBlockedNote: "Resolve the blocking thread or gender mismatch above before solving extension rings.",
    bomRole: "Role",
    bomQty: "Qty",
    bomExtraPayloadRow: "Extra Guide Scope & Accessories",
    bomNeutralNote: "All component links point to neutral AstroGearWiki specification pages.",
    needsFlattenerTitle: "Requires Flattener / Reducer",
    needsFlattenerNote:
      "Non-Petzval optical tube: add a compatible field flattener or focal reducer to establish a strict imaging backfocus plane.",
    dedicatedReducerLabel: "Dedicated Reducer Match",
    dedicatedReducerHint:
      "Manufacturer-matched reducer threads directly into the OTA focuser drawtube via factory adapter step.",
  },
  de: {
    presetsHeading: "Schnellvorlagen",
    controlsHeading: "Setup-Konfiguration",
    sectionMount: "1. Montierung & Gegengewicht",
    sectionOptics: "2. Teleskop & Reducer",
    sectionInlineTrain: "3. Optischer Zug & Filter",
    sectionCamera: "4. Kamera & Zubehör",
    maxCwHint: "Max. GG",
    compatibleReducersGroup: "Kompatible Reducer / Flattener",
    otherReducersGroup: "Weitere Reducer (Test)",
    testAdapterLabel: "Optionaler Test- / Gewindeadapter",
    noTestAdapter: "Keiner",
    testAdapterHint: "M42×1,0-Vintage-Adapter wählen, um Gewindesteigungskonflikt zu prüfen.",
    tiltPlateNotSupported: "Fester Auflagemaß-Flansch bei dieser Kamera.",
    headroom: "Restkapazität",
    noCwLimit: "Ohne GG",
    withCwLimit: "Mit GG",
    counterweightStatus: "Gegengewicht",
    torqueEstimate: "Drehmoment",
    netTorque: "Netto",
    momentArm: "Hebel",
    zoneSafe: "Sicher",
    zoneCaution: "Grenzwertig",
    zoneTight: "Knapp",
    zoneDanger: "Überlast",
    longTubeBadge: "Windlast langer Tubus",
    longFocalBadge: "Lange Brennweite",
    tripodTipBadge: "Stativ-Kippschutz",
    altAzFieldRotationTitle: "Hinweis Bildfelddrehung",
    harmonicNearLimit: "Nahe der Harmonic-Tragkraftgrenze (≥85 %).",
    harmonicOverLimit: "Überschreitet die aktive Harmonic-Tragkraftgrenze.",
    harmonicAddCwKit: "Gegengewichtsstange montieren für höhere Tragkraft",
    harmonicTorqueNear: "Netto-Drehmoment nahe der Antriebsgrenze.",
    harmonicTorqueOver: "Netto-Drehmoment überschreitet das zulässige Maximum.",
    harmonicOverCounterweighted: "Gegengewichtsmoment übersteigt die Nutzlast (überkompensiert).",
    harmonicTorqueUnknown: "Hersteller-Drehmomentlimit nicht angegeben; Balance konservativ prüfen.",
    altAzOverLimit: "Nutzlast überschreitet Alt-Az-Limit.",
    achievedDistance: "Erreicht",
    sensorPlaneLabel: "Sensor",
    tiltRemovedBadge: "Ohne Tilt-Platte",
    tiltInstalledBadge: "Mit Tilt-Platte",
    filterGlassLabel: "Filter +t/3",
    clickJunctionHint: "Gewinde-Badge anklicken, um Standard, Typ und Steigung anzuzeigen.",
    upstreamLabel: "Eingang (Teleskopseite)",
    downstreamLabel: "Ausgang (Kameraseite)",
    requiredAdapterLabel: "Benötigter Adapter",
    noInterface: "Kein Gewinde",
    roleOta: "OTA",
    roleReducer: "Reducer",
    roleFixedAcc: "Zubehör",
    roleSpacer: "Hülse",
    roleCamera: "Kamera",
    roleMount: "Montierung",
    roleFilter: "Filter",
    statusSolvedExact: "Exakt gelöst",
    statusSolvedTolerance: "In ±0,5 mm",
    statusPetzvalExempt: "Petzval befreit",
    statusThreadBlocked: "Gewinde blockiert",
    statusInsufficientBf: "Zu wenig Arbeitsabstand",
    statusNoSolution: "Keine Lösung",
    spacerShortfallTemplate: "Fehlbetrag +{mm} mm zum Zielabstand.",
    spacerAddShimTemplate: "{mm} mm Feinabstimmring ergänzen",
    spacerInsufficientNote: "Zubehör und Kamerafiltermaß überschreiten bereits den Ziel-Backfocus.",
    spacerRemoveTiltAction: "Tilt-Platte entfernen",
    spacerNoneNeeded: "Direktanschluss erfüllt das Maß ohne Verlängerungshülsen.",
    spacerThreadBlockedNote: "Zuerst den Gewinde- oder Steigungskonflikt beheben.",
    bomRole: "Rolle",
    bomQty: "Anz.",
    bomExtraPayloadRow: "Zusatzgewicht (Guiding & Zubehör)",
    bomNeutralNote: "Alle Links führen zu neutralen AstroGearWiki-Spezifikationsseiten.",
    needsFlattenerTitle: "Flattener / Reducer nötig",
    needsFlattenerNote:
      "Kein Petzval-System: Wählen Sie einen passenden Flattener oder Reducer für einen definierten Backfokus.",
    dedicatedReducerLabel: "Original-Reducer direkt",
    dedicatedReducerHint: "Herstellerspezifischer Reducer wird direkt am Okularauszug des Teleskops verschraubt.",
  },
  fr: {
    presetsHeading: "Préréglages rapides",
    controlsHeading: "Configuration du train",
    sectionMount: "1. Monture & Contrepoids",
    sectionOptics: "2. Tube optique & Réducteur",
    sectionInlineTrain: "3. Train optique & Filtres",
    sectionCamera: "4. Caméra & Accessoires",
    maxCwHint: "Max CP",
    compatibleReducersGroup: "Réducteurs / Aplanisseurs compatibles",
    otherReducersGroup: "Autres réducteurs (Test)",
    testAdapterLabel: "Bague de test / Adaptateur manuel",
    noTestAdapter: "Aucun",
    testAdapterHint: "Sélectionnez l'adaptateur M42×1,0 vintage pour tester le blocage de pas.",
    tiltPlateNotSupported: "Tirage mécanique fixe sur cette caméra.",
    headroom: "Marge restante",
    noCwLimit: "Sans CP",
    withCwLimit: "Avec CP",
    counterweightStatus: "Contrepoids",
    torqueEstimate: "Couple estimé",
    netTorque: "Net",
    momentArm: "Bras",
    zoneSafe: "Sûr",
    zoneCaution: "Prudence",
    zoneTight: "Limite",
    zoneDanger: "Surcharge",
    longTubeBadge: "Prise au vent tube long",
    longFocalBadge: "Guidage longue focale",
    tripodTipBadge: "Stabilité trépied",
    altAzFieldRotationTitle: "Rotation de champ",
    harmonicNearLimit: "Proche de la limite harmonique (≥85 %).",
    harmonicOverLimit: "Dépasse la charge maximale active de la monture.",
    harmonicAddCwKit: "Ajouter une barre de contrepoids pour augmenter la limite",
    harmonicTorqueNear: "Le couple net approche la limite mécanique.",
    harmonicTorqueOver: "Le couple net dépasse le couple maximal autorisé.",
    harmonicOverCounterweighted: "Le contrepoids dépasse le couple de la charge utile (sur-équilibré).",
    harmonicTorqueUnknown: "Couple maximal non publié par le fabricant ; équilibrez avec prudence.",
    altAzOverLimit: "Charge supérieure à la limite Alt-Az.",
    achievedDistance: "Obtenu",
    sensorPlaneLabel: "Capteur",
    tiltRemovedBadge: "Sans tilt",
    tiltInstalledBadge: "Avec plaque tilt",
    filterGlassLabel: "Filtre +t/3",
    clickJunctionHint: "Cliquez ou survolez un badge de filetage pour voir les détails.",
    upstreamLabel: "Port amont",
    downstreamLabel: "Port aval",
    requiredAdapterLabel: "Adaptateur suggéré",
    noInterface: "Sans filetage",
    roleOta: "Tube",
    roleReducer: "Réducteur",
    roleFixedAcc: "Accessoire",
    roleSpacer: "Bague",
    roleCamera: "Caméra",
    roleMount: "Monture",
    roleFilter: "Filtre",
    statusSolvedExact: "Exact",
    statusSolvedTolerance: "Dans ±0,5 mm",
    statusPetzvalExempt: "Exempté Petzval",
    statusThreadBlocked: "Filetage bloqué",
    statusInsufficientBf: "Tirage insuffisant",
    statusNoSolution: "Aucune pile trouvée",
    spacerShortfallTemplate: "Manque +{mm} mm par rapport à la cible.",
    spacerAddShimTemplate: "Ajouter une cale fine de {mm} mm",
    spacerInsufficientNote: "Les accessoires fixes et le tirage caméra dépassent la cible.",
    spacerRemoveTiltAction: "Retirer la plaque de tilt",
    spacerNoneNeeded: "Montage direct sans bague d'allonge.",
    spacerThreadBlockedNote: "Corrigez le conflit de filetage avant de résoudre les bagues.",
    bomRole: "Rôle",
    bomQty: "Qté",
    bomExtraPayloadRow: "Poids additionnel (guidage & accessoires)",
    bomNeutralNote: "Tous les liens renvoient vers les fiches neutres AstroGearWiki.",
    needsFlattenerTitle: "Aplanisseur / Réducteur requis",
    needsFlattenerNote:
      "Tube non-Petzval : ajoutez un aplanisseur ou un réducteur dédié pour établir le tirage arrière.",
    dedicatedReducerLabel: "Réducteur dédié direct",
    dedicatedReducerHint: "Réducteur d'origine directement couplé au porte-oculaire du tube optique.",
  },
  es: {
    presetsHeading: "Ajustes rápidos",
    controlsHeading: "Configuración del equipo",
    sectionMount: "1. Montura y contrapeso",
    sectionOptics: "2. Telescopio y reductor",
    sectionInlineTrain: "3. Tren óptico y filtros",
    sectionCamera: "4. Cámara y accesorios",
    maxCwHint: "Máx. CP",
    compatibleReducersGroup: "Reductores / Aplanadores compatibles",
    otherReducersGroup: "Otros reductores (Prueba)",
    testAdapterLabel: "Adaptador manual / de prueba",
    noTestAdapter: "Ninguno",
    testAdapterHint: "Elija el adaptador M42×1.0 vintage para probar el bloqueo por paso.",
    tiltPlateNotSupported: "Distancia de brida fija en esta cámara.",
    headroom: "Margen libre",
    noCwLimit: "Sin CP",
    withCwLimit: "Con CP",
    counterweightStatus: "Contrapeso",
    torqueEstimate: "Par estimado",
    netTorque: "Neto",
    momentArm: "Brazo",
    zoneSafe: "Seguro",
    zoneCaution: "Precaución",
    zoneTight: "Ajustado",
    zoneDanger: "Sobrecarga",
    longTubeBadge: "Viento en tubo largo",
    longFocalBadge: "Guiado focal larga",
    tripodTipBadge: "Estabilidad trípode",
    altAzFieldRotationTitle: "Rotación de campo",
    harmonicNearLimit: "Cerca del límite armónico (≥85 %).",
    harmonicOverLimit: "Supera el límite activo de carga armónica.",
    harmonicAddCwKit: "Instale kit de contrapeso para mayor capacidad",
    harmonicTorqueNear: "El par neto se acerca al límite del reductor.",
    harmonicTorqueOver: "El par neto supera el máximo nominal.",
    harmonicOverCounterweighted: "El contrapeso supera el par de la carga útil (sobrecontrapesado).",
    harmonicTorqueUnknown: "Par máximo no publicado por el fabricante; verifique el equilibrio con margen.",
    altAzOverLimit: "Carga por encima del límite Alt-Az.",
    achievedDistance: "Logrado",
    sensorPlaneLabel: "Sensor",
    tiltRemovedBadge: "Sin placa tilt",
    tiltInstalledBadge: "Con placa tilt",
    filterGlassLabel: "Filtro +t/3",
    clickJunctionHint: "Haga clic en una junta para inspeccionar rosca, género y paso.",
    upstreamLabel: "Puerto anterior",
    downstreamLabel: "Puerto posterior",
    requiredAdapterLabel: "Adaptador sugerido",
    noInterface: "Sin rosca",
    roleOta: "OTA",
    roleReducer: "Reductor",
    roleFixedAcc: "Accesorio",
    roleSpacer: "Espaciador",
    roleCamera: "Cámara",
    roleMount: "Montura",
    roleFilter: "Filtro",
    statusSolvedExact: "Exacto",
    statusSolvedTolerance: "En ±0.5 mm",
    statusPetzvalExempt: "Exento Petzval",
    statusThreadBlocked: "Rosca bloqueada",
    statusInsufficientBf: "Backfocus insuficiente",
    statusNoSolution: "Sin combinación",
    spacerShortfallTemplate: "Faltan +{mm} mm respecto al objetivo.",
    spacerAddShimTemplate: "Añadir arandela fina de {mm} mm",
    spacerInsufficientNote: "Los accesorios y la brida de la cámara superan el objetivo.",
    spacerRemoveTiltAction: "Quitar placa tilt",
    spacerNoneNeeded: "Conexión directa sin tubos extensores.",
    spacerThreadBlockedNote: "Resuelva primero el conflicto de rosca o paso.",
    bomRole: "Rol",
    bomQty: "Cant.",
    bomExtraPayloadRow: "Peso extra (guiado y accesorios)",
    bomNeutralNote: "Todos los enlaces apuntan a fichas técnicas neutrales de AstroGearWiki.",
    needsFlattenerTitle: "Requiere aplanador / reductor",
    needsFlattenerNote:
      "Tubo no Petzval: seleccione un aplanador de campo o reductor compatible para fijar el backfocus.",
    dedicatedReducerLabel: "Reductor dedicado directo",
    dedicatedReducerHint: "Reductor oficial acoplado directamente al enfocador del tubo mediante adaptador de fábrica.",
  },
  ja: {
    presetsHeading: "クイックプリセット",
    controlsHeading: "機材構成",
    sectionMount: "1. 赤道儀・カウンターウェイト",
    sectionOptics: "2. 鏡筒・レデューサー",
    sectionInlineTrain: "3. 光路アクセサリ・フィルター",
    sectionCamera: "4. カメラ・追加積載",
    maxCwHint: "最大CW",
    compatibleReducersGroup: "対応レデューサー / フラットナー",
    otherReducersGroup: "その他のレデューサー（検証用）",
    testAdapterLabel: "検証用 / 手動変換リング",
    noTestAdapter: "なし",
    testAdapterHint: "旧M42×1.0変換リングを選ぶとピッチ不一致ブロックを確認できます。",
    tiltPlateNotSupported: "このカメラはフランジバック固定です。",
    headroom: "余裕積載量",
    noCwLimit: "CWなし",
    withCwLimit: "CWあり",
    counterweightStatus: "カウンターウェイト",
    torqueEstimate: "トルク推定",
    netTorque: "正味",
    momentArm: "腕長",
    zoneSafe: "安全",
    zoneCaution: "注意",
    zoneTight: "限界付近",
    zoneDanger: "過積載",
    longTubeBadge: "長鏡筒の風荷重",
    longFocalBadge: "長焦点ガイド負荷",
    tripodTipBadge: "三脚転倒注意",
    altAzFieldRotationTitle: "視野回転の注意",
    harmonicNearLimit: "波動歯車上限の85%以上に接近しています。",
    harmonicOverLimit: "現在の波動歯車積載上限を超過しています。",
    harmonicAddCwKit: "CWキット装着で積載上限を拡張可能",
    harmonicTorqueNear: "正味RAトルクが推奨上限に近づいています。",
    harmonicTorqueOver: "正味RAトルクが定格上限を超過しています。",
    harmonicOverCounterweighted: "カウンターウェイト側のトルクが鏡筒側を上回っています（過バランス）。",
    harmonicTorqueUnknown: "定格最大トルクが非公開のため、余裕を持ってバランス調整してください。",
    altAzOverLimit: "経緯台の許容積載上限を超過しています。",
    achievedDistance: "実測光路長",
    sensorPlaneLabel: "センサー面",
    tiltRemovedBadge: "チルト板外し",
    tiltInstalledBadge: "チルト板あり",
    filterGlassLabel: "フィルター +t/3",
    clickJunctionHint: "接続バッジをクリック/ホバーするとネジ規格・ピッチ詳細を表示します。",
    upstreamLabel: "上流側ポート",
    downstreamLabel: "下流側ポート",
    requiredAdapterLabel: "推奨変換リング",
    noInterface: "ネジなし",
    roleOta: "鏡筒",
    roleReducer: "補正レンズ",
    roleFixedAcc: "中間機材",
    roleSpacer: "延長筒",
    roleCamera: "カメラ",
    roleMount: "架台",
    roleFilter: "フィルター",
    statusSolvedExact: "完全一致",
    statusSolvedTolerance: "±0.5 mm 以内",
    statusPetzvalExempt: "Petzval 免除",
    statusThreadBlocked: "ネジ不一致停止",
    statusInsufficientBf: "バックフォーカス不足",
    statusNoSolution: "解なし",
    spacerShortfallTemplate: "目標より +{mm} mm 不足しています。",
    spacerAddShimTemplate: "{mm} mm 微調整シムを追加",
    spacerInsufficientNote: "中間機材とカメラフランジの合計が目標値を超えています。",
    spacerRemoveTiltAction: "チルトプレートを外す",
    spacerNoneNeeded: "延長筒なしで直接接続できます。",
    spacerThreadBlockedNote: "延長筒を計算する前に赤色のネジ不一致を解消してください。",
    bomRole: "種別",
    bomQty: "数量",
    bomExtraPayloadRow: "追加積載（ガイド鏡・ケーブル等）",
    bomNeutralNote: "全リンクは AstroGearWiki の中立スペックページへ接続されます。",
    needsFlattenerTitle: "フラットナー / レデューサー必要",
    needsFlattenerNote:
      "非Petzval鏡筒です。周辺星像の補正と正確なバックフォーカス設定のため専用補正レンズを装着してください。",
    dedicatedReducerLabel: "専用補正レンズ直結",
    dedicatedReducerHint: "メーカー純正レデューサーが鏡筒フォーカサーへ専用規格で直接接続されます。",
  },
  zh: {
    presetsHeading: "快捷预设",
    controlsHeading: "套件配单参数",
    sectionMount: "1. 赤道仪与重锤",
    sectionOptics: "2. 光学镜筒与减焦镜",
    sectionInlineTrain: "3. 中间光路与滤镜",
    sectionCamera: "4. 相机与附加附件",
    maxCwHint: "最大重锤",
    compatibleReducersGroup: "兼容减焦 / 平场镜",
    otherReducersGroup: "其他减焦镜（手动测试）",
    testAdapterLabel: "可选测试 / 手动转接环",
    noTestAdapter: "无",
    testAdapterHint: "选择老镜头 M42×1.0 转接环可验证 M42×0.75 牙距滑牙红灯。",
    tiltPlateNotSupported: "该机型法兰距固定，无独立可拆倾斜板。",
    headroom: "剩余余量",
    noCwLimit: "无重锤上限",
    withCwLimit: "加重锤上限",
    counterweightStatus: "重锤状态",
    torqueEstimate: "力矩估算",
    netTorque: "净力矩",
    momentArm: "力臂",
    zoneSafe: "安全区",
    zoneCaution: "临界区",
    zoneTight: "紧凑区",
    zoneDanger: "超载区",
    longTubeBadge: "长镜筒风阻/力臂",
    longFocalBadge: "长焦导星敏感",
    tripodTipBadge: "三脚架防倾倒",
    altAzFieldRotationTitle: "长曝光场旋提示",
    harmonicNearLimit: "已接近谐波赤道仪当前载重上限（≥85%）。",
    harmonicOverLimit: "已超过当前谐波模式允许载重上限。",
    harmonicAddCwKit: "加装重锤杆与重锤可解锁更高上限",
    harmonicTorqueNear: "净赤经力矩接近谐波驱动推荐上限。",
    harmonicTorqueOver: "净赤经力矩超过官方标称扭矩上限。",
    harmonicOverCounterweighted: "重锤侧力矩已超过负载侧（过配重），建议减轻配重。",
    harmonicTorqueUnknown: "官方未公布最大额定扭矩，请按保守余量校验平衡。",
    altAzOverLimit: "总载重超出经纬仪安全承载范围。",
    achievedDistance: "实配机械距",
    sensorPlaneLabel: "芯片平面",
    tiltRemovedBadge: "已拆倾斜板",
    tiltInstalledBadge: "含倾斜板",
    filterGlassLabel: "滤镜 +t/3",
    clickJunctionHint: "点击或悬停任意螺纹微章，查看该接缝的公母头、直径与牙距详情。",
    upstreamLabel: "上游端面",
    downstreamLabel: "下游端面",
    requiredAdapterLabel: "建议转接方案",
    noInterface: "无螺纹口",
    roleOta: "镜筒",
    roleReducer: "减焦/平场",
    roleFixedAcc: "中间光路",
    roleSpacer: "延长/转接环",
    roleCamera: "相机",
    roleMount: "赤道仪",
    roleFilter: "滤镜",
    statusSolvedExact: "零误差匹配",
    statusSolvedTolerance: "±0.5 mm 内达标",
    statusPetzvalExempt: "Petzval 免卡模式",
    statusThreadBlocked: "螺纹冲突阻断",
    statusInsufficientBf: "后截距余量不足",
    statusNoSolution: "无合法延长环组合",
    spacerShortfallTemplate: "较目标短 +{mm} mm。",
    spacerAddShimTemplate: "建议加装 {mm} mm 精调垫片",
    spacerInsufficientNote: "中间光路与相机法兰距之和已超出目标后截距。",
    spacerRemoveTiltAction: "一键拆除相机倾斜板",
    spacerNoneNeeded: "直接螺纹对接即可满足距离，无需额外延长环。",
    spacerThreadBlockedNote: "请先排除上方标红的螺纹牙距或公母头冲突，再求解延长环。",
    bomRole: "角色",
    bomQty: "数量",
    bomExtraPayloadRow: "附加导星镜与附件重量",
    bomNeutralNote: "清单中全部器材名仅链接站内中立规格百科页，无任何返佣外链。",
    needsFlattenerTitle: "需配平场 / 减焦镜",
    needsFlattenerNote: "非 Petzval 光学镜筒：请加装配套平场镜或减焦镜，以确定严格的成像后截距基准面。",
    dedicatedReducerLabel: "原厂专用减焦直连",
    dedicatedReducerHint: "原厂专用减焦/平场镜通过配套接口直连大口径调焦座，无需额外通用变径环。",
  },
};

export function buildRigBuilderLabels(locale: Locale, translator: SiteTranslator): RigBuilderLabels {
  const { t } = translator;
  const ex = EXTRA_BY_LOCALE[locale];

  return {
    presetsHeading: ex.presetsHeading,
    controlsHeading: ex.controlsHeading,
    sectionMount: ex.sectionMount,
    sectionOptics: ex.sectionOptics,
    sectionInlineTrain: ex.sectionInlineTrain,
    sectionCamera: ex.sectionCamera,
    mountLabel: t("rig.mountLabel"),
    includeLegacyToggle: t("common.includeLegacy"),
    counterweightToggle: t("rig.counterweightToggle"),
    counterweightMassLabel: t("rig.counterweightMassLabel"),
    maxCwHint: ex.maxCwHint,
    otaLabel: t("rig.otaLabel"),
    reducerLabel: t("rig.reducerLabel"),
    noReducer: t("rig.noReducer"),
    compatibleReducersGroup: ex.compatibleReducersGroup,
    otherReducersGroup: ex.otherReducersGroup,
    oagLabel: t("rig.oagLabel"),
    noOag: t("rig.noOag"),
    filterWheelLabel: t("rig.filterWheelLabel"),
    noFilterWheel: t("rig.noFilterWheel"),
    filterLabel: t("rig.filterLabel"),
    noFilter: t("rig.noFilter"),
    testAdapterLabel: ex.testAdapterLabel,
    noTestAdapter: ex.noTestAdapter,
    testAdapterHint: ex.testAdapterHint,
    cameraLabel: t("rig.cameraLabel"),
    tiltPlateToggle: t("rig.tiltPlateToggle"),
    tiltPlateInstalledTemplate: t("rig.tiltPlateInstalled"),
    tiltPlateRemovedTemplate: t("rig.tiltPlateRemoved"),
    tiltPlateNotSupported: ex.tiltPlateNotSupported,
    extraWeightLabel: t("rig.extraWeightLabel"),
    resetDefaults: t("common.reset"),
    openInFov: t("common.openInFov"),
    spacerSolutionHeading: t("rig.spacerSolutionHeading"),
    spacerExactMatch: t("rig.spacerExactMatch"),
    spacerWithinToleranceTemplate: t("rig.spacerWithinTolerance"),
    spacerShortfallTemplate: ex.spacerShortfallTemplate,
    spacerAddShimTemplate: ex.spacerAddShimTemplate,
    spacerMicroShimNote: t("rig.spacerMicroShimNote"),
    spacerNoSolution: t("rig.spacerNoSolution"),
    spacerInsufficientNote: ex.spacerInsufficientNote,
    spacerRemoveTiltAction: ex.spacerRemoveTiltAction,
    spacerNoneNeeded: ex.spacerNoneNeeded,
    spacerThreadBlockedNote: ex.spacerThreadBlockedNote,
    bomHeading: t("rig.bomHeading"),
    bomPart: t("rig.bomPart"),
    bomRole: ex.bomRole,
    bomQty: ex.bomQty,
    bomOpticalLength: t("rig.bomOpticalLength"),
    bomWeight: t("common.weight"),
    bomPrice: t("common.price"),
    bomTotalWeight: t("rig.bomTotalWeight"),
    bomImagingPayload: t("rig.totalPayloadKg"),
    bomTotalPrice: t("rig.bomTotalPrice"),
    bomExtraPayloadRow: ex.bomExtraPayloadRow,
    bomRoleMount: ex.roleMount,
    bomRoleFilter: ex.roleFilter,
    bomNeutralNote: ex.bomNeutralNote,
    copyShareLink: t("common.copyShareLink"),
    copyMarkdown: t("common.copyMarkdown"),
    exportPng: t("common.exportPng"),
    exporting: t("common.exporting"),
    shareLinkCopied: t("rig.shareLinkCopied"),
    markdownCopied: t("rig.markdownCopied"),
    pngExported: t("rig.pngExported"),
    errorRecoveredFallback: t("common.errorRecoveredFallback"),
    errorExportFailed: t("common.errorExportFailed"),
    dismiss: t("common.close"),
    pageTitle: t("rig.pageTitle"),
    payloadMeter: {
      heading: t("rig.payloadHeading"),
      modeGerman: t("rig.payloadModeGerman"),
      modeHarmonic: t("rig.payloadModeHarmonic"),
      modeAltAz: t("rig.payloadModeAltAz"),
      totalPayload: t("rig.totalPayloadKg"),
      ratedLimit: t("rig.ratedPayloadKg"),
      headroom: ex.headroom,
      headWeight: t("spec.headWeight"),
      noCwLimit: ex.noCwLimit,
      withCwLimit: ex.withCwLimit,
      counterweightStatus: ex.counterweightStatus,
      torqueEstimate: ex.torqueEstimate,
      netTorque: ex.netTorque,
      momentArm: ex.momentArm,
      utilizationTemplate: t("rig.utilizationPct"),
      statusLabels: {
        safe: t("rig.payloadStatus.safe"),
        caution: t("rig.payloadStatus.caution"),
        tight: t("rig.payloadStatus.tight"),
        danger: t("rig.payloadStatus.danger"),
      },
      zoneSafe: ex.zoneSafe,
      zoneCaution: ex.zoneCaution,
      zoneTight: ex.zoneTight,
      zoneDanger: ex.zoneDanger,
      longTubeBadge: ex.longTubeBadge,
      longFocalBadge: ex.longFocalBadge,
      tripodTipBadge: ex.tripodTipBadge,
      altAzFieldRotationTitle: ex.altAzFieldRotationTitle,
      hints: {
        germanSafe: t("rig.payloadHint.germanSafe"),
        germanCaution: t("rig.payloadHint.germanCaution"),
        germanTight: t("rig.payloadHint.germanTight"),
        germanDanger: t("rig.payloadHint.germanDanger"),
        longTubeWind: t("rig.payloadHint.longTubeWind"),
        harmonicNoCw: t("rig.payloadHint.harmonicNoCw"),
        harmonicWithCw: t("rig.payloadHint.harmonicWithCw"),
        harmonicCwExceeded: t("rig.payloadHint.harmonicCwExceeded"),
        tripodTipRisk: t("rig.payloadHint.tripodTipRisk"),
        altAzFieldRotation: t("rig.payloadHint.altAzFieldRotation"),
        harmonicNearLimit: ex.harmonicNearLimit,
        harmonicOverLimit: ex.harmonicOverLimit,
        harmonicAddCwKit: ex.harmonicAddCwKit,
        harmonicTorqueNear: ex.harmonicTorqueNear,
        harmonicTorqueOver: ex.harmonicTorqueOver,
        harmonicOverCounterweighted: translator.has("rig.payloadWarning.overCounterweighted")
          ? t("rig.payloadWarning.overCounterweighted")
          : ex.harmonicOverCounterweighted,
        harmonicTorqueUnknown: translator.has("rig.payloadWarning.torqueLimitUnknown")
          ? t("rig.payloadWarning.torqueLimitUnknown")
          : ex.harmonicTorqueUnknown,
        altAzOverLimit: ex.altAzOverLimit,
      },
    },
    opticalTrain: {
      heading: t("rig.opticalTrainHeading"),
      backfocusHeading: t("rig.backfocusHeading"),
      baseTarget: t("rig.backfocusBaseLabel"),
      filterOffset: t("rig.filterOffsetLabel"),
      effectiveTarget: t("rig.effectiveTargetLabel"),
      achievedDistance: ex.achievedDistance,
      cameraFlange: t("rig.sensorFlangeLabel"),
      residualError: t("rig.residualErrorLabel"),
      petzvalExemptTitle: t("rig.backfocusMode.none_petzval"),
      petzvalExemptNote: t("rig.petzvalExemptNote"),
      needsFlattenerTitle: translator.has("rig.threadStatus.needsFlattenerOrReducer")
        ? t("rig.threadStatus.needsFlattenerOrReducer")
        : ex.needsFlattenerTitle,
      needsFlattenerNote: translator.has("rig.backfocusHint.needsFlattenerOrReducer")
        ? t("rig.backfocusHint.needsFlattenerOrReducer")
        : ex.needsFlattenerNote,
      dedicatedReducerLabel: translator.has("rig.threadStatus.dedicatedReducerMatch")
        ? t("rig.threadStatus.dedicatedReducerMatch")
        : ex.dedicatedReducerLabel,
      dedicatedReducerHint: translator.has("rig.backfocusHint.dedicatedReducerMatch")
        ? t("rig.backfocusHint.dedicatedReducerMatch")
        : ex.dedicatedReducerHint,
      conditionalNativeNote: t("rig.conditionalReducerNativeNote"),
      conditionalActiveTemplate: t("rig.conditionalReducerActiveNote"),
      sensorPlaneLabel: ex.sensorPlaneLabel,
      tiltRemovedBadge: ex.tiltRemovedBadge,
      tiltInstalledBadge: ex.tiltInstalledBadge,
      filterGlassLabel: ex.filterGlassLabel,
      threadCheckHeading: t("rig.threadCheckHeading"),
      clickJunctionHint: ex.clickJunctionHint,
      upstreamLabel: ex.upstreamLabel,
      downstreamLabel: ex.downstreamLabel,
      requiredAdapterLabel: ex.requiredAdapterLabel,
      stripRiskNote: t("rig.threadMessage.m42VintageTrap"),
      roleLabels: {
        ota: ex.roleOta,
        reducer_flattener: ex.roleReducer,
        fixed_accessory: ex.roleFixedAcc,
        solved_spacer: ex.roleSpacer,
        camera: ex.roleCamera,
      },
      solverStatusLabels: {
        solved_exact: ex.statusSolvedExact,
        solved_within_tolerance: ex.statusSolvedTolerance,
        petzval_exempt: ex.statusPetzvalExempt,
        thread_blocked: ex.statusThreadBlocked,
        insufficient_backfocus: ex.statusInsufficientBf,
        no_solution_within_tolerance: ex.statusNoSolution,
      },
      threadStatusLabels: {
        ok: t("rig.threadStatus.ok"),
        adapterNeeded: t("rig.threadStatus.adapterNeeded"),
        genderConflict: t("rig.threadStatus.genderConflict"),
        pitchMismatch: t("rig.threadStatus.pitchMismatch"),
        noInterface: ex.noInterface,
      },
    },
  };
}
