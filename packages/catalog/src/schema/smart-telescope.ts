import { z } from "zod";

export const SmartTelescopeSpecsSchema = z
  .object({
    apertureMm: z.number().positive().max(500),
    focalLengthMm: z.number().positive().max(3000),
    focalRatio: z.number().positive().max(30),
    sensorName: z.string().min(1).max(120),
    sensorWidthMm: z.number().positive().max(60),
    sensorHeightMm: z.number().positive().max(60),
    pixelSizeUm: z.number().positive().max(30),
    resolutionW: z.number().int().positive().max(50000),
    resolutionH: z.number().int().positive().max(50000),
    nativeFovWdeg: z.number().positive().max(30),
    nativeFovHdeg: z.number().positive().max(30),
    supportsMosaic: z.boolean(),
    maxMosaicFovWdeg: z.number().positive().max(60).nullable().optional(),
    maxMosaicFovHdeg: z.number().positive().max(60).nullable().optional(),
    batteryHours: z.number().positive().max(48).nullable().optional(),
    builtInFilters: z.array(z.string().min(1).max(80)).default([]),
    eqModeSupported: z.boolean(),
    totalWeightKg: z.number().positive().max(50),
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

    if (specs.supportsMosaic) {
      if (specs.maxMosaicFovWdeg === undefined || specs.maxMosaicFovWdeg === null) {
        ctx.addIssue({
          code: "custom",
          path: ["maxMosaicFovWdeg"],
          message: "maxMosaicFovWdeg is required when supportsMosaic is true",
        });
      } else if (specs.maxMosaicFovWdeg < specs.nativeFovWdeg) {
        ctx.addIssue({
          code: "custom",
          path: ["maxMosaicFovWdeg"],
          message: "maxMosaicFovWdeg must be greater than or equal to nativeFovWdeg",
        });
      }

      if (specs.maxMosaicFovHdeg === undefined || specs.maxMosaicFovHdeg === null) {
        ctx.addIssue({
          code: "custom",
          path: ["maxMosaicFovHdeg"],
          message: "maxMosaicFovHdeg is required when supportsMosaic is true",
        });
      } else if (specs.maxMosaicFovHdeg < specs.nativeFovHdeg) {
        ctx.addIssue({
          code: "custom",
          path: ["maxMosaicFovHdeg"],
          message: "maxMosaicFovHdeg must be greater than or equal to nativeFovHdeg",
        });
      }
    }
  });
export type SmartTelescopeSpecs = z.infer<typeof SmartTelescopeSpecsSchema>;
