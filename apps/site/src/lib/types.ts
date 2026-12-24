import type {
  Brand,
  BrandMark,
  CameraItem,
  CatalogFilterOptions,
  CatalogItem,
  EquipmentCategory,
  FieldValue,
  FilterItem,
  GeoRegion,
  InterfacePort,
  LifecycleStatus,
  Locale,
  LocaleMeta,
  MessageCatalog,
  MessageValues,
  MissingReason,
  MountItem,
  OpticalAccessoryItem,
  OpticalRuleOverride,
  OtaItem,
  ProductImageMeta,
  RetailerProgram,
  RetailersConfig,
  SiteConfig,
  SmartTelescopeItem,
  UnitSystem,
} from "@astrogear/catalog";

export type {
  Brand,
  BrandMark,
  CameraItem,
  CatalogFilterOptions,
  CatalogItem,
  EquipmentCategory,
  FieldValue,
  FilterItem,
  GeoRegion,
  InterfacePort,
  LifecycleStatus,
  Locale,
  LocaleMeta,
  MessageCatalog,
  MessageValues,
  MissingReason,
  MountItem,
  OpticalAccessoryItem,
  OpticalRuleOverride,
  OtaItem,
  ProductImageMeta,
  RetailerProgram,
  RetailersConfig,
  SiteConfig,
  SmartTelescopeItem,
  UnitSystem,
};

export type ThemeMode = "light" | "dark" | "red-night";

export type GearCategorySegment = "smart-telescopes" | "telescopes" | "mounts" | "cameras" | "accessories" | "filters";

export type DirectoryCategorySegment = "smart-telescopes" | "telescopes" | "mounts" | "cameras" | "accessories";

export interface OpenDataFileEntry {
  readonly name: string;
  readonly format: string;
  readonly urlPath: string;
  readonly sizeBytes: number;
  readonly rowCount: number;
}

export interface OpenDataSummary {
  readonly totalItems: number;
  readonly totalBrands: number;
  readonly license: "CC-BY-4.0";
  readonly files: readonly OpenDataFileEntry[];
}

export interface CatalogCoreBundle {
  readonly generatedAt: string;
  readonly site: SiteConfig;
  readonly retailers: RetailersConfig;
  readonly brands: readonly Brand[];
  readonly interfacePorts: readonly InterfacePort[];
  readonly ruleOverrides: readonly OpticalRuleOverride[];
  readonly items: readonly CatalogItem[];
  readonly openDataSummary: OpenDataSummary;
}

export interface CuratedVsEntry {
  readonly slug: string;
  readonly leftSlug: string;
  readonly rightSlug: string;
  readonly category: EquipmentCategory | string;
  readonly title: string;
  readonly verdict: string;
}

export interface CuratedBackfocusEntry {
  readonly slug: string;
  readonly otaSlug: string;
  readonly cameraSlug: string;
  readonly reducerSlug: string | null;
  readonly filterSlug: string | null;
  readonly removeTiltPlate: boolean;
  readonly title: string;
  readonly summary: string;
}

export interface GlossaryEntry {
  readonly slug: string;
  readonly category: string;
  readonly title: string;
  readonly definition: string;
}

export interface GuideSection {
  readonly heading: string;
  readonly body: string;
}

export interface GuideEntry {
  readonly slug: string;
  readonly category: string;
  readonly updatedAt: string;
  readonly readingMinutes: number;
  readonly relatedTool: string;
  readonly relatedSlugs: readonly string[];
  readonly title: string;
  readonly summary: string;
  readonly sections: readonly GuideSection[];
}

export interface EditorialBundle {
  readonly locale: Locale;
  readonly curatedVs: readonly CuratedVsEntry[];
  readonly curatedBackfocus: readonly CuratedBackfocusEntry[];
  readonly glossary: readonly GlossaryEntry[];
  readonly guides: readonly GuideEntry[];
}

export interface QuickSearchItemEntry {
  readonly kind: "item";
  readonly slug: string;
  readonly name: string;
  readonly brandName: string;
  readonly category: EquipmentCategory;
  readonly href: string;
  readonly isLegacy: boolean;
  readonly searchText: string;
  readonly image?: ProductImageMeta | undefined;
}

export interface QuickSearchBrandEntry {
  readonly kind: "brand";
  readonly slug: string;
  readonly name: string;
  readonly countryCode: string;
  readonly href: string;
  readonly isLegacy: boolean;
  readonly searchText: string;
  readonly icon?: BrandMark | undefined;
}

export interface QuickSearchIndex {
  readonly items: readonly QuickSearchItemEntry[];
  readonly brands: readonly QuickSearchBrandEntry[];
}
