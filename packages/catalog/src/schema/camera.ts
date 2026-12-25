import { z } from "zod";
import { SlugIdSchema } from "./equipment-base";

export const CameraTypeSchema = z.enum(["cooled_cmos", "uncooled_cmos", "guide_cam", "dslr", "mirrorless"]);
export type CameraType = z.infer<typeof CameraTypeSchema>;

export const CameraColorTypeSchema = z.enum(["osc", "mono"]);
export type CameraColorType = z.infer<typeof CameraColorTypeSchema>;

export const CameraSpecsSchema = z
  .object({
    cameraType: CameraTypeSchema,
    colorType: CameraColorTypeSchema,
    sensorName: z.string().min(1).max(120),
    sensorWidthMm: z.number().positive().max(80),
    sensorHeightMm: z.number().positive().max(80),
    diagonalMm: z.number().positive().max(120),
    resolutionW: z.number().int().positive().max(50000),
    resolutionH: z.number().int().positive().max(50000),
    pixelSizeUm: z.number().positive().max(30),
    bitDepth: z.number().int().min(8).max(24),
    qePeakPct: z.number().positive().max(100).nullable().optional(),
    flangeDistanceMm: z.number().positive().max(100),
    hasRemovableTiltPlate: z.boolean(),
    flangeWithoutTiltMm: z.number().positive().max(100).nullable().optional(),
    frontPortId: SlugIdSchema,
    frontPortWithoutTiltId: SlugIdSchema.nullable().optional(),
    backfocusNotes: z.string().max(600).optional(),
  })
  .superRefine((specs, ctx) => {
    const expectedDiagonal = Math.hypot(specs.sensorWidthMm, specs.sensorHeightMm);
    const diagDelta = Math.abs(specs.diagonalMm - expectedDiagonal) / expectedDiagonal;
    if (diagDelta > 0.05) {
      ctx.addIssue({
        code: "custom",
        path: ["diagonalMm"],
        message: `diagonalMm (${String(specs.diagonalMm)}) deviates from sensor geometry (${expectedDiagonal.toFixed(2)}mm)`,
      });
    }

    if (specs.hasRemovableTiltPlate) {
      if (specs.flangeWithoutTiltMm === undefined || specs.flangeWithoutTiltMm === null) {
        ctx.addIssue({
          code: "custom",
          path: ["flangeWithoutTiltMm"],
          message: "flangeWithoutTiltMm is required when hasRemovableTiltPlate is true",
        });
      } else if (specs.flangeWithoutTiltMm >= specs.flangeDistanceMm) {
        ctx.addIssue({
          code: "custom",
          path: ["flangeWithoutTiltMm"],
          message: "flangeWithoutTiltMm must be strictly less than flangeDistanceMm",
        });
      }
    }
  });
export type CameraSpecs = z.infer<typeof CameraSpecsSchema>;
