import { z } from "zod";

export const MountDriveTypeSchema = z.enum(["german_worm", "harmonic", "alt_az"]);
export type MountDriveType = z.infer<typeof MountDriveTypeSchema>;

export const MountSpecsSchema = z
  .object({
    driveType: MountDriveTypeSchema,
    mountHeadWeightKg: z.number().positive().max(100),
    ratedPayloadKg: z.number().positive().max(250).nullable().optional(),
    recommendedPhotoRatioMin: z.number().positive().max(1).nullable().optional(),
    recommendedPhotoRatioMax: z.number().positive().max(1).nullable().optional(),
    harmonicNoCwKg: z.number().positive().max(100).nullable().optional(),
    harmonicWithCwKg: z.number().positive().max(150).nullable().optional(),
    maxCounterweightKg: z.number().positive().max(100).nullable().optional(),
    maxTorqueNm: z.number().positive().max(500).nullable().optional(),
    tripodRequired: z.boolean(),
    periodicErrorArcsec: z.number().positive().max(120).nullable().optional(),
    gotoSupported: z.boolean(),
  })
  .superRefine((specs, ctx) => {
    if (specs.driveType === "harmonic") {
      if (specs.harmonicNoCwKg === undefined || specs.harmonicNoCwKg === null) {
        ctx.addIssue({
          code: "custom",
          path: ["harmonicNoCwKg"],
          message: 'harmonicNoCwKg is required when driveType is "harmonic"',
        });
      }
      if (specs.harmonicWithCwKg === undefined || specs.harmonicWithCwKg === null) {
        ctx.addIssue({
          code: "custom",
          path: ["harmonicWithCwKg"],
          message: 'harmonicWithCwKg is required when driveType is "harmonic"',
        });
      }
      if (
        specs.harmonicNoCwKg !== undefined &&
        specs.harmonicNoCwKg !== null &&
        specs.harmonicWithCwKg !== undefined &&
        specs.harmonicWithCwKg !== null &&
        specs.harmonicWithCwKg < specs.harmonicNoCwKg
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["harmonicWithCwKg"],
          message: "harmonicWithCwKg must be greater than or equal to harmonicNoCwKg",
        });
      }
    }

    if (specs.driveType === "german_worm" && (specs.ratedPayloadKg === undefined || specs.ratedPayloadKg === null)) {
      ctx.addIssue({
        code: "custom",
        path: ["ratedPayloadKg"],
        message: 'ratedPayloadKg is required when driveType is "german_worm"',
      });
    }

    if (specs.driveType === "alt_az" && (specs.ratedPayloadKg === undefined || specs.ratedPayloadKg === null)) {
      ctx.addIssue({
        code: "custom",
        path: ["ratedPayloadKg"],
        message: 'ratedPayloadKg is required when driveType is "alt_az"',
      });
    }

    if (
      specs.recommendedPhotoRatioMin !== undefined &&
      specs.recommendedPhotoRatioMin !== null &&
      specs.recommendedPhotoRatioMax !== undefined &&
      specs.recommendedPhotoRatioMax !== null &&
      specs.recommendedPhotoRatioMin > specs.recommendedPhotoRatioMax
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["recommendedPhotoRatioMin"],
        message: "recommendedPhotoRatioMin must be less than or equal to recommendedPhotoRatioMax",
      });
    }
  });
export type MountSpecs = z.infer<typeof MountSpecsSchema>;
