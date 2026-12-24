import type { RigBuilderShareState } from "@astrogear/astro-core";
import type { Locale } from "@/lib/types";

export interface RigPresetDefinition {
  readonly id: string;
  readonly labelByLocale: Readonly<Record<Locale, string>>;
  readonly badge: string;
  readonly state: RigBuilderShareState;
}

export const RIG_BUILDER_PRESETS: readonly RigPresetDefinition[] = [
  {
    id: "fra400-07x-am5n",
    labelByLocale: {
      en: "FRA400 + 0.7x + AM5N + ASI2600",
      de: "FRA400 + 0,7x + AM5N + ASI2600",
      fr: "FRA400 + 0,7x + AM5N + ASI2600",
      es: "FRA400 + 0.7x + AM5N + ASI2600",
      ja: "FRA400 + 0.7x + AM5N + ASI2600",
      zh: "FRA400 + 0.7x + AM5N + ASI2600",
    },
    badge: "55.67 mm",
    state: {
      otaSlug: "askar-fra400",
      mountSlug: "zwo-am5n",
      cameraSlug: "zwo-asi2600mc-pro",
      reducerSlug: "askar-fra400-07x-reducer",
      accessorySlugs: ["zwo-m42-filter-drawer-v2"],
      filterSlugs: ["optolong-l-extreme-2in"],
      removeTiltPlate: false,
      useCounterweight: false,
      counterweightKg: 0,
      extraPayloadKg: 0.4,
    },
  },
  {
    id: "redcat51-petzval",
    labelByLocale: {
      en: "RedCat 51 Petzval",
      de: "RedCat 51 Petzval",
      fr: "RedCat 51 Petzval",
      es: "RedCat 51 Petzval",
      ja: "RedCat 51 Petzval",
      zh: "RedCat 51 Petzval 免卡",
    },
    badge: "Petzval",
    state: {
      otaSlug: "william-optics-redcat-51-wifd",
      mountSlug: "zwo-am5n",
      cameraSlug: "zwo-asi2600mc-pro",
      accessorySlugs: [],
      filterSlugs: [],
      removeTiltPlate: false,
      useCounterweight: false,
      counterweightKg: 0,
      extraPayloadKg: 0.3,
    },
  },
  {
    id: "edgehd8-07x-eq6r",
    labelByLocale: {
      en: 'EdgeHD 8" + 0.7x + EQ6-R Pro',
      de: 'EdgeHD 8" + 0,7x + EQ6-R Pro',
      fr: 'EdgeHD 8" + 0,7x + EQ6-R Pro',
      es: 'EdgeHD 8" + 0.7x + EQ6-R Pro',
      ja: 'EdgeHD 8" + 0.7x + EQ6-R Pro',
      zh: 'EdgeHD 8" + 0.7x + EQ6-R Pro',
    },
    badge: "105.67 mm",
    state: {
      otaSlug: "celestron-edgehd-8",
      mountSlug: "sky-watcher-eq6-r-pro",
      cameraSlug: "zwo-asi2600mc-pro",
      reducerSlug: "celestron-07x-reducer-edgehd-8",
      accessorySlugs: [],
      filterSlugs: ["optolong-l-pro-2in"],
      removeTiltPlate: false,
      useCounterweight: false,
      counterweightKg: 0,
      extraPayloadKg: 0.6,
    },
  },
  {
    id: "m42x1-pitch-trap",
    labelByLocale: {
      en: "M42×1.0 Pitch Conflict Demo",
      de: "M42×1,0 Steigungskonflikt-Demo",
      fr: "Démo conflit pas M42×1,0",
      es: "Demo conflicto paso M42×1.0",
      ja: "M42×1.0 ピッチ不一致デモ",
      zh: "M42×1.0 牙距冲突演示",
    },
    badge: "M42≠T2",
    state: {
      otaSlug: "askar-fra400",
      mountSlug: "zwo-am5n",
      cameraSlug: "zwo-asi2600mc-pro",
      reducerSlug: "askar-fra400-07x-reducer",
      accessorySlugs: ["zwo-m42-filter-drawer-v2", "baader-vintage-m42x1-adapter-trap"],
      filterSlugs: [],
      removeTiltPlate: false,
      useCounterweight: false,
      counterweightKg: 0,
      extraPayloadKg: 0,
    },
  },
];
