import { z } from "zod";
import { SlugIdSchema, SlugSchema } from "./equipment-base.js";

export const OpticalAccessoryTypeSchema = z.enum([
  "reducer_flattener",
  "flattener",
  "barlow",
  "oag",
  "filter_wheel",
  "filter_drawer",
  "spacer",
  "adapter",
  "t_ring",
  "rotator",
  "guidescope",
]);
export type OpticalAccessoryType = z.infer<typeof OpticalAccessoryTypeSchema>;

export const OpticalAccessorySpecsSchema = z
  .object({
    accessoryType: OpticalAccessoryTypeSchema,
    magnificationFactor: z.number().positive().max(10).nullable().optional(),
    targetBackfocusOverrideMm: z.number().positive().max(300).nullable().optional(),
    opticalLengthMm: z.number().nonnegative().max(300),
    frontPortId: SlugIdSchema,
    rearPortId: SlugIdSchema,
    compatibleOtaSlugs: z.array(SlugSchema).default([]),
    isSpacerLibraryItem: z.boolean().default(false),
  })
  .superRefine((specs, ctx) => {
    if (specs.accessoryType === "reducer_flattener") {
      if (specs.magnificationFactor === undefined || specs.magnificationFactor === null) {
        ctx.addIssue({
          code: "custom",
          path: ["magnificationFactor"],
          message: 'magnificationFactor is required for "reducer_flattener"',
        });
      } else if (specs.magnificationFactor >= 1) {
        ctx.addIssue({
          code: "custom",
          path: ["magnificationFactor"],
          message: 'magnificationFactor for "reducer_flattener" must be less than 1.0',
        });
      }
    }

    if (specs.accessoryType === "barlow") {
      if (specs.magnificationFactor === undefined || specs.magnificationFactor === null) {
        ctx.addIssue({
          code: "custom",
          path: ["magnificationFactor"],
          message: 'magnificationFactor is required for "barlow"',
        });
      } else if (specs.magnificationFactor <= 1) {
        ctx.addIssue({
          code: "custom",
          path: ["magnificationFactor"],
          message: 'magnificationFactor for "barlow" must be greater than 1.0',
        });
      }
    }
  });
export type OpticalAccessorySpecs = z.infer<typeof OpticalAccessorySpecsSchema>;

export const FilterTypeSchema = z.enum([
  "uv_ir_cut",
  "dual_narrowband",
  "narrowband_ha",
  "narrowband_oiii",
  "narrowband_sii",
  "lrgb",
  "light_pollution",
]);
export type FilterType = z.infer<typeof FilterTypeSchema>;

export const FilterSizeSpecSchema = z.enum([
  "1.25in_mounted",
  "2in_mounted",
  "31mm_unmounted",
  "36mm_unmounted",
  "50mm_unmounted",
  "50x50mm_square",
  "clip_in",
]);
export type FilterSizeSpec = z.infer<typeof FilterSizeSpecSchema>;

export const FilterSpecsSchema = z.object({
  filterType: FilterTypeSchema,
  sizeSpec: FilterSizeSpecSchema,
  thicknessMm: z.number().positive().max(10),
  refractiveIndex: z.number().min(1.0).max(2.5).default(1.5),
});
export type FilterSpecs = z.infer<typeof FilterSpecsSchema>;
