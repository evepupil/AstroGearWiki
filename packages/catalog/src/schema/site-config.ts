import { z } from "zod";
import { GeoRegionSchema, LocaleSchema } from "../i18n/index";
import { EquipmentCategorySchema } from "./equipment-base";

export const SiteConfigSchema = z.object({
  siteName: z.string().min(1),
  domain: z.string().min(1),
  siteOrigin: z.url(),
  defaultLocale: LocaleSchema,
  supportedLocales: z.array(LocaleSchema).min(1),
  defaultRegion: GeoRegionSchema,
  analyticsEnabled: z.boolean(),
  adsEnabled: z.boolean(),
  toolPagesAffiliateFree: z.boolean(),
});
export type SiteConfig = z.infer<typeof SiteConfigSchema>;

export const RetailerProgramSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  regions: z.array(GeoRegionSchema).min(1),
  priority: z.number().int().min(1).max(100),
  commissionRatePct: z.number().nonnegative().max(100),
  cookieWindowDays: z.number().int().nonnegative(),
  attributionModel: z.enum(["first_click", "last_click", "direct", "session"]),
  baseUrl: z.url(),
  searchUrlTemplate: z.string().min(1).optional(),
  affiliateParamTemplate: z.string().min(1).optional(),
  supportedCategories: z.array(EquipmentCategorySchema).min(1),
  blockedForHighTicketOta: z.boolean().default(false),
  zeroCommissionSkuPrefixes: z.array(z.string().min(1)).default([]),
  zeroCommissionSlugs: z.array(z.string().min(1)).default([]),
  accessoryBoost: z.boolean().default(false),
  notes: z.string().max(600).optional(),
});
export type RetailerProgram = z.infer<typeof RetailerProgramSchema>;

export const RetailersConfigSchema = z.object({
  version: z.string().min(1),
  relAttribute: z.literal("sponsored nofollow noopener"),
  blockedRetailers: z
    .array(
      z.object({
        id: z.string().min(1),
        name: z.string().min(1),
        regions: z.array(GeoRegionSchema).min(1),
        reason: z.string().min(1),
      }),
    )
    .default([]),
  retailers: z.array(RetailerProgramSchema).min(1),
});
export type RetailersConfig = z.infer<typeof RetailersConfigSchema>;
