import {
  BrandSchema,
  CameraItemSchema,
  FilterItemSchema,
  InterfacePortSchema,
  MountItemSchema,
  OpticalAccessoryItemSchema,
  OpticalRuleOverrideSchema,
  OtaItemSchema,
  RetailersConfigSchema,
  SmartTelescopeItemSchema,
  type Brand,
  type CameraItem,
  type FilterItem,
  type InterfacePort,
  type MountItem,
  type OpticalAccessoryItem,
  type OpticalRuleOverride,
  type OtaItem,
  type RetailersConfig,
  type SmartTelescopeItem,
} from "@astrogear/catalog";
import brandsJson from "../../../../content/brands.json" with { type: "json" };
import retailersJson from "../../../../content/retailers.json" with { type: "json" };
import accessoriesFiltersJson from "../../../../workspace-data/inbox/seed-pitfalls/accessories-filters.json" with { type: "json" };
import camerasJson from "../../../../workspace-data/inbox/seed-pitfalls/cameras.json" with { type: "json" };
import interfacePortsJson from "../../../../workspace-data/inbox/seed-pitfalls/interface-ports.json" with { type: "json" };
import mountsJson from "../../../../workspace-data/inbox/seed-pitfalls/mounts.json" with { type: "json" };
import otasJson from "../../../../workspace-data/inbox/seed-pitfalls/otas.json" with { type: "json" };
import referenceBrandsJson from "../../../../workspace-data/inbox/seed-pitfalls/reference-brands.json" with { type: "json" };
import ruleOverridesJson from "../../../../workspace-data/inbox/seed-pitfalls/rule-overrides.json" with { type: "json" };
import smartTelescopesJson from "../../../../workspace-data/inbox/seed-pitfalls/smart-telescopes.json" with { type: "json" };

export const SEED_BRANDS: readonly Brand[] = [
  ...brandsJson.brands.map((b) => BrandSchema.parse(b)),
  ...referenceBrandsJson.brands.map((b) => BrandSchema.parse(b)),
];

export const SEED_PORTS: readonly InterfacePort[] = interfacePortsJson.interfacePorts.map((p) =>
  InterfacePortSchema.parse(p),
);

export const SEED_RULE_OVERRIDES: readonly OpticalRuleOverride[] = ruleOverridesJson.ruleOverrides.map((r) =>
  OpticalRuleOverrideSchema.parse(r),
);

export const SEED_SMART_TELESCOPES: readonly SmartTelescopeItem[] = smartTelescopesJson.items.map((item) =>
  SmartTelescopeItemSchema.parse(item),
);

export const SEED_OTAS: readonly OtaItem[] = otasJson.items.map((item) => OtaItemSchema.parse(item));

export const SEED_MOUNTS: readonly MountItem[] = mountsJson.items.map((item) => MountItemSchema.parse(item));

export const SEED_CAMERAS: readonly CameraItem[] = camerasJson.items.map((item) => CameraItemSchema.parse(item));

export const SEED_ACCESSORIES: readonly OpticalAccessoryItem[] = accessoriesFiltersJson.items
  .filter((item) => item.category === "optical_accessory")
  .map((item) => OpticalAccessoryItemSchema.parse(item));

export const SEED_FILTERS: readonly FilterItem[] = accessoriesFiltersJson.items
  .filter((item) => item.category === "filter")
  .map((item) => FilterItemSchema.parse(item));

export const SEED_SPACER_LIBRARY: readonly OpticalAccessoryItem[] = SEED_ACCESSORIES.filter(
  (item) => item.specs.isSpacerLibraryItem,
);

export const RETAILERS_CONFIG: RetailersConfig = RetailersConfigSchema.parse(retailersJson);

function mustFind<T extends { readonly slug: string }>(list: readonly T[], slug: string, label: string): T {
  const found = list.find((item) => item.slug === slug);
  if (found === undefined) {
    throw new Error(`Missing seed ${label} with slug "${slug}"`);
  }
  return found;
}

export const getSeedBrand = (slug: string): Brand => mustFind(SEED_BRANDS, slug, "brand");
export const getSeedSmart = (slug: string): SmartTelescopeItem =>
  mustFind(SEED_SMART_TELESCOPES, slug, "smart telescope");
export const getSeedOta = (slug: string): OtaItem => mustFind(SEED_OTAS, slug, "OTA");
export const getSeedMount = (slug: string): MountItem => mustFind(SEED_MOUNTS, slug, "mount");
export const getSeedCamera = (slug: string): CameraItem => mustFind(SEED_CAMERAS, slug, "camera");
export const getSeedAccessory = (slug: string): OpticalAccessoryItem =>
  mustFind(SEED_ACCESSORIES, slug, "optical accessory");
export const getSeedFilter = (slug: string): FilterItem => mustFind(SEED_FILTERS, slug, "filter");

export function getSeedPort(id: string): InterfacePort {
  const found = SEED_PORTS.find((p) => p.id === id);
  if (found === undefined) {
    throw new Error(`Missing seed interface port "${id}"`);
  }
  return found;
}
