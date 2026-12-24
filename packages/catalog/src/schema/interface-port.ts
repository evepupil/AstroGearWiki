import { z } from "zod";
import { ProvenanceSchema, SlugIdSchema, SlugSchema } from "./equipment-base.js";

export const METRIC_THREAD_SPECS = {
  "M36.4x1.0": { diameterMm: 36.4, pitchMm: 1.0 },
  "M42x0.75": { diameterMm: 42, pitchMm: 0.75 },
  "M42x1.0": { diameterMm: 42, pitchMm: 1.0 },
  "M43x0.75": { diameterMm: 43, pitchMm: 0.75 },
  "M48x0.75": { diameterMm: 48, pitchMm: 0.75 },
  "M52x0.75": { diameterMm: 52, pitchMm: 0.75 },
  "M54x0.75": { diameterMm: 54, pitchMm: 0.75 },
  "M56x0.75": { diameterMm: 56, pitchMm: 0.75 },
  "M63x1.0": { diameterMm: 63, pitchMm: 1.0 },
  "M68x1.0": { diameterMm: 68, pitchMm: 1.0 },
  "M72x1.0": { diameterMm: 72, pitchMm: 1.0 },
  "M74x1.0": { diameterMm: 74, pitchMm: 1.0 },
  "M82x1.0": { diameterMm: 82, pitchMm: 1.0 },
  "M90x1.0": { diameterMm: 90, pitchMm: 1.0 },
} as const;

export type MetricThreadStandard = keyof typeof METRIC_THREAD_SPECS;

export const ThreadStandardSchema = z.enum([
  "M36.4x1.0",
  "M42x0.75",
  "M42x1.0",
  "M43x0.75",
  "M48x0.75",
  "M52x0.75",
  "M54x0.75",
  "M56x0.75",
  "M63x1.0",
  "M68x1.0",
  "M72x1.0",
  "M74x1.0",
  "M82x1.0",
  "M90x1.0",
  "SCT_2in",
  "SCT_3.29in",
  "Canon_EF",
  "Canon_RF",
  "Nikon_F",
  "Nikon_Z",
  "Sony_E",
  "Fuji_X",
  "1.25in_barrel",
  "2in_barrel",
  "none",
]);
export type ThreadStandard = z.infer<typeof ThreadStandardSchema>;

export function isMetricThreadStandard(standard: ThreadStandard): standard is MetricThreadStandard {
  return Object.prototype.hasOwnProperty.call(METRIC_THREAD_SPECS, standard);
}

export const PortGenderSchema = z.enum(["male", "female", "bayonet_body", "bayonet_lens", "clamp", "none"]);
export type PortGender = z.infer<typeof PortGenderSchema>;

export const InterfacePortSchema = z
  .object({
    id: SlugIdSchema,
    label: z.string().min(1).max(160),
    threadStandard: ThreadStandardSchema,
    diameterMm: z.number().positive().max(200).nullable().optional(),
    pitchMm: z.number().positive().max(5).nullable().optional(),
    gender: PortGenderSchema,
    notes: z.string().max(600).optional(),
  })
  .superRefine((port, ctx) => {
    if (isMetricThreadStandard(port.threadStandard)) {
      const expected = METRIC_THREAD_SPECS[port.threadStandard];
      if (port.diameterMm === undefined || port.diameterMm === null) {
        ctx.addIssue({
          code: "custom",
          path: ["diameterMm"],
          message: `Metric thread ${port.threadStandard} requires diameterMm = ${String(expected.diameterMm)}`,
        });
      } else if (Math.abs(port.diameterMm - expected.diameterMm) > 0.05) {
        ctx.addIssue({
          code: "custom",
          path: ["diameterMm"],
          message: `Metric thread ${port.threadStandard} expects diameterMm ${String(expected.diameterMm)}, got ${String(port.diameterMm)}`,
        });
      }

      if (port.pitchMm === undefined || port.pitchMm === null) {
        ctx.addIssue({
          code: "custom",
          path: ["pitchMm"],
          message: `Metric thread ${port.threadStandard} requires explicit pitchMm = ${String(expected.pitchMm)}`,
        });
      } else if (Math.abs(port.pitchMm - expected.pitchMm) > 0.01) {
        ctx.addIssue({
          code: "custom",
          path: ["pitchMm"],
          message: `Metric thread ${port.threadStandard} expects pitchMm ${String(expected.pitchMm)}, got ${String(port.pitchMm)}`,
        });
      }

      if (port.gender !== "male" && port.gender !== "female") {
        ctx.addIssue({
          code: "custom",
          path: ["gender"],
          message: `Metric thread ${port.threadStandard} must declare gender as "male" or "female"`,
        });
      }
    }

    if (port.threadStandard === "none" && port.gender !== "none") {
      ctx.addIssue({
        code: "custom",
        path: ["gender"],
        message: 'Port with threadStandard "none" must declare gender "none"',
      });
    }
  });
export type InterfacePort = z.infer<typeof InterfacePortSchema>;

export const OpticalRuleOverrideTypeSchema = z.enum([
  "backfocus_target",
  "thread_compatibility",
  "reducer_requirement",
  "flange_distance",
  "note",
]);
export type OpticalRuleOverrideType = z.infer<typeof OpticalRuleOverrideTypeSchema>;

export const OpticalRuleOverrideSchema = z
  .object({
    id: SlugIdSchema,
    otaSlug: SlugSchema,
    accessorySlug: SlugSchema.nullable().optional(),
    cameraSlug: SlugSchema.nullable().optional(),
    overrideType: OpticalRuleOverrideTypeSchema,
    targetBackfocusMm: z.number().positive().max(400).nullable().optional(),
    allowConnection: z.boolean().nullable().optional(),
    reason: z.string().min(1).max(800),
    provenance: ProvenanceSchema,
  })
  .superRefine((rule, ctx) => {
    if (
      rule.overrideType === "backfocus_target" &&
      (rule.targetBackfocusMm === undefined || rule.targetBackfocusMm === null)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["targetBackfocusMm"],
        message: 'overrideType "backfocus_target" requires targetBackfocusMm',
      });
    }
    if (
      rule.overrideType === "thread_compatibility" &&
      (rule.allowConnection === undefined || rule.allowConnection === null)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["allowConnection"],
        message: 'overrideType "thread_compatibility" requires allowConnection',
      });
    }
  });
export type OpticalRuleOverride = z.infer<typeof OpticalRuleOverrideSchema>;
