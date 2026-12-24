import { z } from "zod";
import { LifecycleStatusSchema, SlugIdSchema, SlugSchema } from "./equipment-base";

export const CrawlTrackSchema = z.enum(["zwo_api", "public_html", "pdf_curated"]);
export type CrawlTrack = z.infer<typeof CrawlTrackSchema>;

export const CountryCodeSchema = z
  .string()
  .regex(/^[A-Z]{2}$/, "Country code must be an uppercase ISO 3166-1 alpha-2 code (e.g. CN, JP, US, FR, DE, TW)");
export type CountryCode = z.infer<typeof CountryCodeSchema>;

export const BrandMarkSchema = z.object({
  src: z.string().min(1).max(260),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  tone: z.enum(["light", "dark"]),
});
export type BrandMark = z.infer<typeof BrandMarkSchema>;

export const BrandSchema = z.object({
  id: SlugIdSchema,
  slug: SlugSchema,
  name: z.string().min(1).max(120),
  countryCode: CountryCodeSchema,
  crawlTrack: CrawlTrackSchema,
  lifecycleStatus: LifecycleStatusSchema,
  websiteUrl: z.url().optional(),
  parentGroup: z.string().min(1).max(120).optional(),
  replacementBrandSlug: SlugSchema.optional(),
  logo: BrandMarkSchema.optional(),
  icon: BrandMarkSchema.optional(),
  notes: z.string().max(1000).optional(),
});
export type Brand = z.infer<typeof BrandSchema>;
