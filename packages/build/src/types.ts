import {
  EquipmentCategorySchema,
  LocaleSchema,
  SUPPORTED_LOCALES,
  type Brand,
  type CatalogItem,
  type EquipmentCategory,
  type InterfacePort,
  type Locale,
  type OpticalRuleOverride,
  type RetailersConfig,
  type SiteConfig,
} from "@astrogear/catalog";

export const MAX_CATALOG_CORE_BYTES = 400 * 1024;
export const MAX_CLOUDFLARE_WORKERS_FILES = 20_000;

export interface LocalizedStringRecord {
  readonly en: string;
  readonly de: string;
  readonly fr: string;
  readonly es: string;
  readonly ja: string;
  readonly zh: string;
}

export interface CuratedVsRawEntry {
  readonly slug: string;
  readonly leftSlug: string;
  readonly rightSlug: string;
  readonly category: EquipmentCategory;
  readonly titles: LocalizedStringRecord;
  readonly verdicts: LocalizedStringRecord;
}

export interface CuratedVsFile {
  readonly version: string;
  readonly pairs: readonly CuratedVsRawEntry[];
}

export interface CuratedBackfocusRawEntry {
  readonly slug: string;
  readonly otaSlug: string;
  readonly cameraSlug: string;
  readonly reducerSlug: string | null;
  readonly filterSlug: string | null;
  readonly removeTiltPlate: boolean;
  readonly titles: LocalizedStringRecord;
  readonly summaries: LocalizedStringRecord;
}

export interface CuratedBackfocusFile {
  readonly version: string;
  readonly combos: readonly CuratedBackfocusRawEntry[];
}

export interface GlossaryRawEntry {
  readonly slug: string;
  readonly category: string;
  readonly titles: LocalizedStringRecord;
  readonly definitions: LocalizedStringRecord;
}

export interface GlossaryFile {
  readonly version: string;
  readonly terms: readonly GlossaryRawEntry[];
}

export interface GuideSectionRaw {
  readonly headings: LocalizedStringRecord;
  readonly bodies: LocalizedStringRecord;
}

export interface GuideRawEntry {
  readonly slug: string;
  readonly category: string;
  readonly updatedAt: string;
  readonly readingMinutes: number;
  readonly relatedTool: string;
  readonly relatedSlugs: readonly string[];
  readonly titles: LocalizedStringRecord;
  readonly summaries: LocalizedStringRecord;
  readonly sections: readonly GuideSectionRaw[];
}

export interface GuidesFile {
  readonly version: string;
  readonly guides: readonly GuideRawEntry[];
}

function assertRecord(value: unknown, path: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`${path} must be an object`);
  }
  return value as Record<string, unknown>;
}

function assertNonEmptyString(value: unknown, path: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`${path} must be a non-empty string`);
  }
  return value;
}

function assertNullableNonEmptyString(value: unknown, path: string): string | null {
  if (value === null) {
    return null;
  }
  return assertNonEmptyString(value, path);
}

function assertBoolean(value: unknown, path: string): boolean {
  if (typeof value !== "boolean") {
    throw new Error(`${path} must be a boolean`);
  }
  return value;
}

function assertPositiveInt(value: unknown, path: string): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value <= 0) {
    throw new Error(`${path} must be a positive integer`);
  }
  return value;
}

function assertArray(value: unknown, path: string, minLength = 0): unknown[] {
  if (!Array.isArray(value) || value.length < minLength) {
    throw new Error(`${path} must be an array with at least ${String(minLength)} item(s)`);
  }
  return value;
}

export function parseLocalizedStringRecord(value: unknown, path: string): LocalizedStringRecord {
  const rec = assertRecord(value, path);
  return {
    en: assertNonEmptyString(rec["en"], `${path}.en`),
    de: assertNonEmptyString(rec["de"], `${path}.de`),
    fr: assertNonEmptyString(rec["fr"], `${path}.fr`),
    es: assertNonEmptyString(rec["es"], `${path}.es`),
    ja: assertNonEmptyString(rec["ja"], `${path}.ja`),
    zh: assertNonEmptyString(rec["zh"], `${path}.zh`),
  };
}

export function parseCuratedVsFile(value: unknown): CuratedVsFile {
  const root = assertRecord(value, "curated-vs.json");
  const version = assertNonEmptyString(root["version"], "curated-vs.json.version");
  const pairsRaw = assertArray(root["pairs"], "curated-vs.json.pairs", 1);
  const pairs: CuratedVsRawEntry[] = pairsRaw.map((entry, idx) => {
    const p = `curated-vs.json.pairs[${String(idx)}]`;
    const rec = assertRecord(entry, p);
    return {
      slug: assertNonEmptyString(rec["slug"], `${p}.slug`),
      leftSlug: assertNonEmptyString(rec["leftSlug"], `${p}.leftSlug`),
      rightSlug: assertNonEmptyString(rec["rightSlug"], `${p}.rightSlug`),
      category: EquipmentCategorySchema.parse(rec["category"]),
      titles: parseLocalizedStringRecord(rec["titles"], `${p}.titles`),
      verdicts: parseLocalizedStringRecord(rec["verdicts"], `${p}.verdicts`),
    };
  });
  return { version, pairs };
}

export function parseCuratedBackfocusFile(value: unknown): CuratedBackfocusFile {
  const root = assertRecord(value, "curated-backfocus.json");
  const version = assertNonEmptyString(root["version"], "curated-backfocus.json.version");
  const combosRaw = assertArray(root["combos"], "curated-backfocus.json.combos", 1);
  const combos: CuratedBackfocusRawEntry[] = combosRaw.map((entry, idx) => {
    const p = `curated-backfocus.json.combos[${String(idx)}]`;
    const rec = assertRecord(entry, p);
    return {
      slug: assertNonEmptyString(rec["slug"], `${p}.slug`),
      otaSlug: assertNonEmptyString(rec["otaSlug"], `${p}.otaSlug`),
      cameraSlug: assertNonEmptyString(rec["cameraSlug"], `${p}.cameraSlug`),
      reducerSlug: assertNullableNonEmptyString(rec["reducerSlug"], `${p}.reducerSlug`),
      filterSlug: assertNullableNonEmptyString(rec["filterSlug"], `${p}.filterSlug`),
      removeTiltPlate: assertBoolean(rec["removeTiltPlate"], `${p}.removeTiltPlate`),
      titles: parseLocalizedStringRecord(rec["titles"], `${p}.titles`),
      summaries: parseLocalizedStringRecord(rec["summaries"], `${p}.summaries`),
    };
  });
  return { version, combos };
}

export function parseGlossaryFile(value: unknown): GlossaryFile {
  const root = assertRecord(value, "glossary.json");
  const version = assertNonEmptyString(root["version"], "glossary.json.version");
  const termsRaw = assertArray(root["terms"], "glossary.json.terms", 1);
  const terms: GlossaryRawEntry[] = termsRaw.map((entry, idx) => {
    const p = `glossary.json.terms[${String(idx)}]`;
    const rec = assertRecord(entry, p);
    return {
      slug: assertNonEmptyString(rec["slug"], `${p}.slug`),
      category: assertNonEmptyString(rec["category"], `${p}.category`),
      titles: parseLocalizedStringRecord(rec["titles"], `${p}.titles`),
      definitions: parseLocalizedStringRecord(rec["definitions"], `${p}.definitions`),
    };
  });
  return { version, terms };
}

export function parseGuidesFile(value: unknown): GuidesFile {
  const root = assertRecord(value, "guides.json");
  const version = assertNonEmptyString(root["version"], "guides.json.version");
  const guidesRaw = assertArray(root["guides"], "guides.json.guides", 1);
  const guides: GuideRawEntry[] = guidesRaw.map((entry, idx) => {
    const p = `guides.json.guides[${String(idx)}]`;
    const rec = assertRecord(entry, p);
    const relatedSlugsRaw = assertArray(rec["relatedSlugs"], `${p}.relatedSlugs`, 0);
    const sectionsRaw = assertArray(rec["sections"], `${p}.sections`, 1);
    return {
      slug: assertNonEmptyString(rec["slug"], `${p}.slug`),
      category: assertNonEmptyString(rec["category"], `${p}.category`),
      updatedAt: assertNonEmptyString(rec["updatedAt"], `${p}.updatedAt`),
      readingMinutes: assertPositiveInt(rec["readingMinutes"], `${p}.readingMinutes`),
      relatedTool: assertNonEmptyString(rec["relatedTool"], `${p}.relatedTool`),
      relatedSlugs: relatedSlugsRaw.map((slug, sIdx) =>
        assertNonEmptyString(slug, `${p}.relatedSlugs[${String(sIdx)}]`),
      ),
      titles: parseLocalizedStringRecord(rec["titles"], `${p}.titles`),
      summaries: parseLocalizedStringRecord(rec["summaries"], `${p}.summaries`),
      sections: sectionsRaw.map((sec, secIdx) => {
        const sp = `${p}.sections[${String(secIdx)}]`;
        const secRec = assertRecord(sec, sp);
        return {
          headings: parseLocalizedStringRecord(secRec["headings"], `${sp}.headings`),
          bodies: parseLocalizedStringRecord(secRec["bodies"], `${sp}.bodies`),
        };
      }),
    };
  });
  return { version, guides };
}

export interface OpenDataFileSummary {
  readonly name: string;
  readonly format: string;
  readonly urlPath: string;
  readonly sizeBytes: number;
  readonly rowCount: number;
}

export interface OpenDataSummary {
  readonly totalItems: number;
  readonly totalBrands: number;
  readonly license: "CC-BY-4.0";
  readonly files: readonly OpenDataFileSummary[];
}

export interface CatalogCoreBundle {
  readonly generatedAt: string;
  readonly site: SiteConfig;
  readonly retailers: RetailersConfig;
  readonly brands: readonly Brand[];
  readonly interfacePorts: readonly InterfacePort[];
  readonly ruleOverrides: readonly OpticalRuleOverride[];
  readonly items: readonly CatalogItem[];
  readonly openDataSummary: OpenDataSummary;
}

export interface EditorialCuratedVsEntry {
  readonly slug: string;
  readonly leftSlug: string;
  readonly rightSlug: string;
  readonly category: string;
  readonly title: string;
  readonly verdict: string;
}

export interface EditorialCuratedBackfocusEntry {
  readonly slug: string;
  readonly otaSlug: string;
  readonly cameraSlug: string;
  readonly reducerSlug: string | null;
  readonly filterSlug: string | null;
  readonly removeTiltPlate: boolean;
  readonly title: string;
  readonly summary: string;
}

export interface EditorialGlossaryEntry {
  readonly slug: string;
  readonly category: string;
  readonly title: string;
  readonly definition: string;
}

export interface EditorialGuideSection {
  readonly heading: string;
  readonly body: string;
}

export interface EditorialGuideEntry {
  readonly slug: string;
  readonly category: string;
  readonly updatedAt: string;
  readonly readingMinutes: number;
  readonly relatedTool: string;
  readonly relatedSlugs: readonly string[];
  readonly title: string;
  readonly summary: string;
  readonly sections: readonly EditorialGuideSection[];
}

export interface EditorialLocaleBundle {
  readonly locale: Locale;
  readonly curatedVs: readonly EditorialCuratedVsEntry[];
  readonly curatedBackfocus: readonly EditorialCuratedBackfocusEntry[];
  readonly glossary: readonly EditorialGlossaryEntry[];
  readonly guides: readonly EditorialGuideEntry[];
}

export interface LoadedCuratedContent {
  readonly curatedVs: CuratedVsFile;
  readonly curatedBackfocus: CuratedBackfocusFile;
  readonly glossary: GlossaryFile;
  readonly guides: GuidesFile;
}

export function buildEditorialBundleForLocale(locale: Locale, curated: LoadedCuratedContent): EditorialLocaleBundle {
  const checkedLocale = LocaleSchema.parse(locale);
  return {
    locale: checkedLocale,
    curatedVs: curated.curatedVs.pairs.map((pair) => ({
      slug: pair.slug,
      leftSlug: pair.leftSlug,
      rightSlug: pair.rightSlug,
      category: pair.category,
      title: pair.titles[checkedLocale],
      verdict: pair.verdicts[checkedLocale],
    })),
    curatedBackfocus: curated.curatedBackfocus.combos.map((combo) => ({
      slug: combo.slug,
      otaSlug: combo.otaSlug,
      cameraSlug: combo.cameraSlug,
      reducerSlug: combo.reducerSlug,
      filterSlug: combo.filterSlug,
      removeTiltPlate: combo.removeTiltPlate,
      title: combo.titles[checkedLocale],
      summary: combo.summaries[checkedLocale],
    })),
    glossary: curated.glossary.terms.map((term) => ({
      slug: term.slug,
      category: term.category,
      title: term.titles[checkedLocale],
      definition: term.definitions[checkedLocale],
    })),
    guides: curated.guides.guides.map((guide) => ({
      slug: guide.slug,
      category: guide.category,
      updatedAt: guide.updatedAt,
      readingMinutes: guide.readingMinutes,
      relatedTool: guide.relatedTool,
      relatedSlugs: [...guide.relatedSlugs],
      title: guide.titles[checkedLocale],
      summary: guide.summaries[checkedLocale],
      sections: guide.sections.map((section) => ({
        heading: section.headings[checkedLocale],
        body: section.bodies[checkedLocale],
      })),
    })),
  };
}

export { SUPPORTED_LOCALES };
