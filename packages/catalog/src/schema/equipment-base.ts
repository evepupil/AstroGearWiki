import { z } from "zod";

export const SlugIdSchema = z
  .string()
  .min(1)
  .max(120)
  .regex(/^[a-z0-9]+(?:[-_][a-z0-9]+)*$/, "ID must use lowercase letters, digits, hyphens, or underscores");

export const SlugSchema = z
  .string()
  .min(1)
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase kebab-case");

export const IsoDateStringSchema = z
  .string()
  .regex(
    /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z)?$/,
    "Date must be ISO 8601 (YYYY-MM-DD or full UTC timestamp)",
  );

export const EquipmentCategorySchema = z.enum([
  "smart_telescope",
  "ota",
  "mount",
  "camera",
  "optical_accessory",
  "filter",
]);
export type EquipmentCategory = z.infer<typeof EquipmentCategorySchema>;

export const LifecycleStatusSchema = z.enum(["active", "discontinued", "bankrupt_legacy", "closed_acquired"]);
export type LifecycleStatus = z.infer<typeof LifecycleStatusSchema>;

export const SourceTypeSchema = z.enum(["official_api", "official_html", "official_pdf", "manual_verified"]);
export type SourceType = z.infer<typeof SourceTypeSchema>;

export const ConfidenceLevelSchema = z.enum(["high", "medium", "low"]);
export type ConfidenceLevel = z.infer<typeof ConfidenceLevelSchema>;

export const FieldProvenanceSchema = z.object({
  sourceUrl: z.url(),
  sourceType: SourceTypeSchema,
  verifiedAt: IsoDateStringSchema,
  note: z.string().max(400).optional(),
});
export type FieldProvenance = z.infer<typeof FieldProvenanceSchema>;

export const ProvenanceSchema = z.object({
  sourceUrl: z.url(),
  sourceType: SourceTypeSchema,
  verifiedAt: IsoDateStringSchema,
  confidence: ConfidenceLevelSchema,
  fieldSources: z.record(z.string().min(1), FieldProvenanceSchema).optional(),
  notes: z.string().max(600).optional(),
});
export type Provenance = z.infer<typeof ProvenanceSchema>;

export const ProductImageMetaSchema = z.object({
  src: z.string().min(1).max(260),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  opaque: z.boolean(),
  background: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional(),
  alt: z.string().min(1).max(200).optional(),
});
export type ProductImageMeta = z.infer<typeof ProductImageMetaSchema>;

export const EquipmentBaseSchema = z.object({
  id: SlugIdSchema,
  slug: SlugSchema,
  brandId: SlugIdSchema,
  category: EquipmentCategorySchema,
  name: z.string().min(1).max(160),
  weightKg: z.number().nonnegative().max(250).nullable().optional(),
  priceUsd: z.number().nonnegative().max(250000).nullable().optional(),
  priceEur: z.number().nonnegative().max(250000).nullable().optional(),
  priceJpy: z.number().nonnegative().max(40000000).nullable().optional(),
  lifecycleStatus: LifecycleStatusSchema,
  provenance: ProvenanceSchema,
  officialUrl: z.url().optional(),
  imageKey: z.string().min(1).max(200).optional(),
  image: ProductImageMetaSchema.optional(),
  replacementSlugs: z.array(SlugSchema).default([]),
  skuHints: z.record(z.string().min(1), z.string().min(1)).optional(),
  notes: z.string().max(1200).optional(),
});
export type EquipmentBase = z.infer<typeof EquipmentBaseSchema>;
