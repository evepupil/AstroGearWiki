import { z } from "zod";
import { OpticalAccessorySpecsSchema, FilterSpecsSchema } from "./accessory-filter";
import { BrandSchema } from "./brand";
import { CameraSpecsSchema } from "./camera";
import { EquipmentBaseSchema } from "./equipment-base";
import { InterfacePortSchema, OpticalRuleOverrideSchema } from "./interface-port";
import { MountSpecsSchema } from "./mount";
import { OtaSpecsSchema } from "./ota";
import { SmartTelescopeSpecsSchema } from "./smart-telescope";

export const SmartTelescopeItemSchema = EquipmentBaseSchema.extend({
  category: z.literal("smart_telescope"),
  specs: SmartTelescopeSpecsSchema,
});
export type SmartTelescopeItem = z.infer<typeof SmartTelescopeItemSchema>;

export const OtaItemSchema = EquipmentBaseSchema.extend({
  category: z.literal("ota"),
  specs: OtaSpecsSchema,
});
export type OtaItem = z.infer<typeof OtaItemSchema>;

export const MountItemSchema = EquipmentBaseSchema.extend({
  category: z.literal("mount"),
  specs: MountSpecsSchema,
});
export type MountItem = z.infer<typeof MountItemSchema>;

export const CameraItemSchema = EquipmentBaseSchema.extend({
  category: z.literal("camera"),
  specs: CameraSpecsSchema,
});
export type CameraItem = z.infer<typeof CameraItemSchema>;

export const OpticalAccessoryItemSchema = EquipmentBaseSchema.extend({
  category: z.literal("optical_accessory"),
  specs: OpticalAccessorySpecsSchema,
});
export type OpticalAccessoryItem = z.infer<typeof OpticalAccessoryItemSchema>;

export const FilterItemSchema = EquipmentBaseSchema.extend({
  category: z.literal("filter"),
  specs: FilterSpecsSchema,
});
export type FilterItem = z.infer<typeof FilterItemSchema>;

export const CatalogItemSchema = z.discriminatedUnion("category", [
  SmartTelescopeItemSchema,
  OtaItemSchema,
  MountItemSchema,
  CameraItemSchema,
  OpticalAccessoryItemSchema,
  FilterItemSchema,
]);
export type CatalogItem = z.infer<typeof CatalogItemSchema>;

export const CatalogDatasetSchema = z.object({
  brands: z.array(BrandSchema),
  interfacePorts: z.array(InterfacePortSchema),
  ruleOverrides: z.array(OpticalRuleOverrideSchema).default([]),
  items: z.array(CatalogItemSchema),
});
export type CatalogDataset = z.infer<typeof CatalogDatasetSchema>;

export const InboxEnvelopeSchema = z.object({
  brands: z.array(BrandSchema).optional(),
  interfacePorts: z.array(InterfacePortSchema).optional(),
  ruleOverrides: z.array(OpticalRuleOverrideSchema).optional(),
  items: z.array(CatalogItemSchema).optional(),
});
export type InboxEnvelope = z.infer<typeof InboxEnvelopeSchema>;

export const BrandsFileSchema = z.object({
  brands: z.array(BrandSchema),
});
export type BrandsFile = z.infer<typeof BrandsFileSchema>;

export const MessageCatalogSchema = z.record(z.string().min(1), z.string().min(1));

export interface DatasetIntegrityIssue {
  readonly severity: "error" | "warning";
  readonly code: string;
  readonly path: string;
  readonly message: string;
}

export function validateCatalogDatasetIntegrity(dataset: CatalogDataset): DatasetIntegrityIssue[] {
  const issues: DatasetIntegrityIssue[] = [];
  const brandById = new Map<string, (typeof dataset.brands)[number]>();
  const brandSlugs = new Set<string>();

  for (const brand of dataset.brands) {
    if (brandById.has(brand.id)) {
      issues.push({
        severity: "error",
        code: "DUPLICATE_BRAND_ID",
        path: `brands.${brand.id}`,
        message: `Duplicate brand id "${brand.id}"`,
      });
    }
    if (brandSlugs.has(brand.slug)) {
      issues.push({
        severity: "error",
        code: "DUPLICATE_BRAND_SLUG",
        path: `brands.${brand.slug}`,
        message: `Duplicate brand slug "${brand.slug}"`,
      });
    }
    brandById.set(brand.id, brand);
    brandSlugs.add(brand.slug);
  }

  const portIds = new Set<string>();
  for (const port of dataset.interfacePorts) {
    if (portIds.has(port.id)) {
      issues.push({
        severity: "error",
        code: "DUPLICATE_PORT_ID",
        path: `interfacePorts.${port.id}`,
        message: `Duplicate interface port id "${port.id}"`,
      });
    }
    portIds.add(port.id);
  }

  const itemIds = new Set<string>();
  const itemSlugs = new Set<string>();
  for (const item of dataset.items) {
    if (itemIds.has(item.id)) {
      issues.push({
        severity: "error",
        code: "DUPLICATE_ITEM_ID",
        path: `items.${item.id}`,
        message: `Duplicate equipment item id "${item.id}"`,
      });
    }
    if (itemSlugs.has(item.slug)) {
      issues.push({
        severity: "error",
        code: "DUPLICATE_ITEM_SLUG",
        path: `items.${item.slug}`,
        message: `Duplicate equipment item slug "${item.slug}"`,
      });
    }
    itemIds.add(item.id);
    itemSlugs.add(item.slug);

    const brand = brandById.get(item.brandId);
    if (brand === undefined) {
      issues.push({
        severity: "error",
        code: "UNKNOWN_BRAND_ID",
        path: `items.${item.slug}.brandId`,
        message: `Equipment "${item.slug}" references unknown brandId "${item.brandId}"`,
      });
    } else if (
      (brand.lifecycleStatus === "bankrupt_legacy" || brand.lifecycleStatus === "closed_acquired") &&
      item.lifecycleStatus === "active"
    ) {
      issues.push({
        severity: "error",
        code: "ACTIVE_ITEM_UNDER_LEGACY_BRAND",
        path: `items.${item.slug}.lifecycleStatus`,
        message: `Equipment "${item.slug}" belongs to ${brand.lifecycleStatus} brand "${brand.name}" and must not be marked active`,
      });
    }

    if (item.category === "ota" && !portIds.has(item.specs.rearPortId)) {
      issues.push({
        severity: "error",
        code: "UNKNOWN_PORT_ID",
        path: `items.${item.slug}.specs.rearPortId`,
        message: `OTA "${item.slug}" references unknown rearPortId "${item.specs.rearPortId}"`,
      });
    }

    if (item.category === "camera") {
      if (!portIds.has(item.specs.frontPortId)) {
        issues.push({
          severity: "error",
          code: "UNKNOWN_PORT_ID",
          path: `items.${item.slug}.specs.frontPortId`,
          message: `Camera "${item.slug}" references unknown frontPortId "${item.specs.frontPortId}"`,
        });
      }
      if (
        item.specs.frontPortWithoutTiltId !== undefined &&
        item.specs.frontPortWithoutTiltId !== null &&
        !portIds.has(item.specs.frontPortWithoutTiltId)
      ) {
        issues.push({
          severity: "error",
          code: "UNKNOWN_PORT_ID",
          path: `items.${item.slug}.specs.frontPortWithoutTiltId`,
          message: `Camera "${item.slug}" references unknown frontPortWithoutTiltId "${item.specs.frontPortWithoutTiltId}"`,
        });
      }
    }

    if (item.category === "optical_accessory") {
      if (!portIds.has(item.specs.frontPortId)) {
        issues.push({
          severity: "error",
          code: "UNKNOWN_PORT_ID",
          path: `items.${item.slug}.specs.frontPortId`,
          message: `Accessory "${item.slug}" references unknown frontPortId "${item.specs.frontPortId}"`,
        });
      }
      if (!portIds.has(item.specs.rearPortId)) {
        issues.push({
          severity: "error",
          code: "UNKNOWN_PORT_ID",
          path: `items.${item.slug}.specs.rearPortId`,
          message: `Accessory "${item.slug}" references unknown rearPortId "${item.specs.rearPortId}"`,
        });
      }
    }
  }

  for (const item of dataset.items) {
    if (item.category === "ota") {
      for (const reducerSlug of item.specs.conditionalReducerSlugs) {
        if (!itemSlugs.has(reducerSlug)) {
          issues.push({
            severity: "error",
            code: "UNKNOWN_CONDITIONAL_REDUCER",
            path: `items.${item.slug}.specs.conditionalReducerSlugs`,
            message: `OTA "${item.slug}" references missing conditional reducer slug "${reducerSlug}"`,
          });
        }
      }
    }
  }

  for (const rule of dataset.ruleOverrides) {
    if (!itemSlugs.has(rule.otaSlug)) {
      issues.push({
        severity: "error",
        code: "UNKNOWN_OVERRIDE_OTA",
        path: `ruleOverrides.${rule.id}.otaSlug`,
        message: `Rule override "${rule.id}" references missing otaSlug "${rule.otaSlug}"`,
      });
    }
    if (rule.accessorySlug !== undefined && rule.accessorySlug !== null && !itemSlugs.has(rule.accessorySlug)) {
      issues.push({
        severity: "error",
        code: "UNKNOWN_OVERRIDE_ACCESSORY",
        path: `ruleOverrides.${rule.id}.accessorySlug`,
        message: `Rule override "${rule.id}" references missing accessorySlug "${rule.accessorySlug}"`,
      });
    }
    if (rule.cameraSlug !== undefined && rule.cameraSlug !== null && !itemSlugs.has(rule.cameraSlug)) {
      issues.push({
        severity: "error",
        code: "UNKNOWN_OVERRIDE_CAMERA",
        path: `ruleOverrides.${rule.id}.cameraSlug`,
        message: `Rule override "${rule.id}" references missing cameraSlug "${rule.cameraSlug}"`,
      });
    }
  }

  return issues;
}
