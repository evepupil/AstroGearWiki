import { z } from "zod";
import { SlugIdSchema, SlugSchema } from "./equipment-base";

export const OpticalDesignSchema = z.enum([
  "refractor_triplet",
  "refractor_doublet",
  "refractor_petzval",
  "newtonian",
  "sct",
  "edgehd",
  "rasa",
  "rc",
  "mak",
]);
export type OpticalDesign = z.infer<typeof OpticalDesignSchema>;

export const BackfocusModeSchema = z.enum([
  "none_petzval",
  "requires_corrector",
  "strict_fixed",
  "conditional_reducer",
  "sct_native_or_reduced",
]);
export type BackfocusMode = z.infer<typeof BackfocusModeSchema>;

export const OtaSpecsSchema = z
  .object({
    opticalDesign: OpticalDesignSchema,
    apertureMm: z.number().positive().max(1000),
    focalLengthMm: z.number().positive().max(10000),
    focalRatio: z.number().positive().max(30),
    imageCircleMm: z.number().positive().max(120),
    tubeLengthMm: z.number().positive().max(3000),
    backfocusMode: BackfocusModeSchema,
    nativeBackfocusMm: z.number().positive().max(400).nullable().optional(),
    conditionalReducerSlugs: z.array(SlugSchema).default([]),
    reducedBackfocusMm: z.number().positive().max(400).nullable().optional(),
    rearPortId: SlugIdSchema,
    focuserSizeIn: z.number().positive().max(6).nullable().optional(),
  })
  .superRefine((specs, ctx) => {
    const computedFocalRatio = specs.focalLengthMm / specs.apertureMm;
    const ratioDelta = Math.abs(specs.focalRatio - computedFocalRatio) / computedFocalRatio;
    if (ratioDelta > 0.12) {
      ctx.addIssue({
        code: "custom",
        path: ["focalRatio"],
        message: `focalRatio (${String(specs.focalRatio)}) deviates too far from focalLengthMm / apertureMm (${computedFocalRatio.toFixed(2)})`,
      });
    }

    if (
      specs.backfocusMode === "strict_fixed" &&
      (specs.nativeBackfocusMm === undefined || specs.nativeBackfocusMm === null)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["nativeBackfocusMm"],
        message: 'nativeBackfocusMm is required when backfocusMode is "strict_fixed"',
      });
    }

    if (specs.backfocusMode === "conditional_reducer") {
      if (specs.reducedBackfocusMm === undefined || specs.reducedBackfocusMm === null) {
        ctx.addIssue({
          code: "custom",
          path: ["reducedBackfocusMm"],
          message: 'reducedBackfocusMm is required when backfocusMode is "conditional_reducer"',
        });
      }
      if (specs.conditionalReducerSlugs.length === 0) {
        ctx.addIssue({
          code: "custom",
          path: ["conditionalReducerSlugs"],
          message: 'conditionalReducerSlugs must list at least one reducer when backfocusMode is "conditional_reducer"',
        });
      }
    }

    if (
      specs.backfocusMode === "sct_native_or_reduced" &&
      (specs.nativeBackfocusMm === undefined || specs.nativeBackfocusMm === null)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["nativeBackfocusMm"],
        message: 'nativeBackfocusMm is required when backfocusMode is "sct_native_or_reduced"',
      });
    }
  });
export type OtaSpecs = z.infer<typeof OtaSpecsSchema>;
