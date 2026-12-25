import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { solveBackfocusRig } from "@astrogear/astro-core";
import type {
  CameraItem,
  CatalogDataset,
  CatalogItem,
  FilterItem,
  OpticalAccessoryItem,
  OtaItem,
} from "@astrogear/catalog";
import {
  parseCuratedBackfocusFile,
  parseCuratedVsFile,
  parseGlossaryFile,
  parseGuidesFile,
  type LoadedCuratedContent,
} from "../types.js";

export interface CuratedValidationIssue {
  readonly severity: "error" | "warning";
  readonly sourceFile: "curated-vs.json" | "curated-backfocus.json" | "glossary.json" | "guides.json";
  readonly code: string;
  readonly path: string;
  readonly message: string;
}

export interface CuratedValidationResult {
  readonly valid: boolean;
  readonly issues: readonly CuratedValidationIssue[];
  readonly counts: {
    readonly curatedVs: number;
    readonly curatedBackfocus: number;
    readonly glossary: number;
    readonly guides: number;
  };
}

export type CuratedValidationDataset = Pick<CatalogDataset, "items"> &
  Partial<Pick<CatalogDataset, "interfacePorts" | "ruleOverrides">>;

export async function loadCuratedContentFromDir(contentDir: string): Promise<LoadedCuratedContent> {
  const [vsRaw, bfRaw, glossaryRaw, guidesRaw] = await Promise.all([
    readFile(join(contentDir, "curated-vs.json"), "utf8"),
    readFile(join(contentDir, "curated-backfocus.json"), "utf8"),
    readFile(join(contentDir, "glossary.json"), "utf8"),
    readFile(join(contentDir, "guides.json"), "utf8"),
  ]);

  return {
    curatedVs: parseCuratedVsFile(JSON.parse(vsRaw) as unknown),
    curatedBackfocus: parseCuratedBackfocusFile(JSON.parse(bfRaw) as unknown),
    glossary: parseGlossaryFile(JSON.parse(glossaryRaw) as unknown),
    guides: parseGuidesFile(JSON.parse(guidesRaw) as unknown),
  };
}

export function validateCuratedContent(
  dataset: CuratedValidationDataset,
  curated: LoadedCuratedContent,
): CuratedValidationResult {
  const issues: CuratedValidationIssue[] = [];
  const itemBySlug = new Map<string, CatalogItem>(dataset.items.map((item) => [item.slug, item]));
  const spacerLibrary: OpticalAccessoryItem[] = dataset.items.filter(
    (item): item is OpticalAccessoryItem => item.category === "optical_accessory" && item.specs.isSpacerLibraryItem,
  );

  // 1. Validate curated-vs.json
  const vsSlugs = new Set<string>();
  for (const pair of curated.curatedVs.pairs) {
    if (vsSlugs.has(pair.slug)) {
      issues.push({
        severity: "error",
        sourceFile: "curated-vs.json",
        code: "DUPLICATE_VS_SLUG",
        path: `pairs.${pair.slug}`,
        message: `Duplicate curated comparison slug "${pair.slug}"`,
      });
    }
    vsSlugs.add(pair.slug);

    if (pair.leftSlug === pair.rightSlug) {
      issues.push({
        severity: "error",
        sourceFile: "curated-vs.json",
        code: "SELF_COMPARISON",
        path: `pairs.${pair.slug}`,
        message: `Comparison "${pair.slug}" compares "${pair.leftSlug}" against itself`,
      });
    }

    const leftItem = itemBySlug.get(pair.leftSlug);
    if (leftItem === undefined) {
      issues.push({
        severity: "error",
        sourceFile: "curated-vs.json",
        code: "MISSING_LEFT_SLUG",
        path: `pairs.${pair.slug}.leftSlug`,
        message: `Comparison "${pair.slug}" references missing leftSlug "${pair.leftSlug}"`,
      });
    } else if (leftItem.category !== pair.category) {
      issues.push({
        severity: "error",
        sourceFile: "curated-vs.json",
        code: "CATEGORY_MISMATCH",
        path: `pairs.${pair.slug}.leftSlug`,
        message: `Left item "${pair.leftSlug}" has category "${leftItem.category}", expected "${pair.category}"`,
      });
    }

    const rightItem = itemBySlug.get(pair.rightSlug);
    if (rightItem === undefined) {
      issues.push({
        severity: "error",
        sourceFile: "curated-vs.json",
        code: "MISSING_RIGHT_SLUG",
        path: `pairs.${pair.slug}.rightSlug`,
        message: `Comparison "${pair.slug}" references missing rightSlug "${pair.rightSlug}"`,
      });
    } else if (rightItem.category !== pair.category) {
      issues.push({
        severity: "error",
        sourceFile: "curated-vs.json",
        code: "CATEGORY_MISMATCH",
        path: `pairs.${pair.slug}.rightSlug`,
        message: `Right item "${pair.rightSlug}" has category "${rightItem.category}", expected "${pair.category}"`,
      });
    }
  }

  // 2. Validate curated-backfocus.json (existence + hard solvability gate)
  const comboSlugs = new Set<string>();
  for (const combo of curated.curatedBackfocus.combos) {
    if (comboSlugs.has(combo.slug)) {
      issues.push({
        severity: "error",
        sourceFile: "curated-backfocus.json",
        code: "DUPLICATE_BACKFOCUS_SLUG",
        path: `combos.${combo.slug}`,
        message: `Duplicate curated backfocus slug "${combo.slug}"`,
      });
    }
    comboSlugs.add(combo.slug);

    const ota = itemBySlug.get(combo.otaSlug);
    let validOta: OtaItem | null = null;
    if (ota === undefined) {
      issues.push({
        severity: "error",
        sourceFile: "curated-backfocus.json",
        code: "MISSING_OTA_SLUG",
        path: `combos.${combo.slug}.otaSlug`,
        message: `Backfocus combo "${combo.slug}" references missing otaSlug "${combo.otaSlug}"`,
      });
    } else if (ota.category !== "ota") {
      issues.push({
        severity: "error",
        sourceFile: "curated-backfocus.json",
        code: "INVALID_OTA_CATEGORY",
        path: `combos.${combo.slug}.otaSlug`,
        message: `Backfocus combo "${combo.slug}" otaSlug "${combo.otaSlug}" has category "${ota.category}", expected "ota"`,
      });
    } else {
      validOta = ota;
    }

    const camera = itemBySlug.get(combo.cameraSlug);
    let validCamera: CameraItem | null = null;
    if (camera === undefined) {
      issues.push({
        severity: "error",
        sourceFile: "curated-backfocus.json",
        code: "MISSING_CAMERA_SLUG",
        path: `combos.${combo.slug}.cameraSlug`,
        message: `Backfocus combo "${combo.slug}" references missing cameraSlug "${combo.cameraSlug}"`,
      });
    } else if (camera.category !== "camera") {
      issues.push({
        severity: "error",
        sourceFile: "curated-backfocus.json",
        code: "INVALID_CAMERA_CATEGORY",
        path: `combos.${combo.slug}.cameraSlug`,
        message: `Backfocus combo "${combo.slug}" cameraSlug "${combo.cameraSlug}" has category "${camera.category}", expected "camera"`,
      });
    } else {
      validCamera = camera;
    }

    let validReducer: OpticalAccessoryItem | null = null;
    let reducerInvalid = false;
    if (combo.reducerSlug !== null) {
      const reducer = itemBySlug.get(combo.reducerSlug);
      if (reducer === undefined) {
        reducerInvalid = true;
        issues.push({
          severity: "error",
          sourceFile: "curated-backfocus.json",
          code: "MISSING_REDUCER_SLUG",
          path: `combos.${combo.slug}.reducerSlug`,
          message: `Backfocus combo "${combo.slug}" references missing reducerSlug "${combo.reducerSlug}"`,
        });
      } else if (reducer.category !== "optical_accessory") {
        reducerInvalid = true;
        issues.push({
          severity: "error",
          sourceFile: "curated-backfocus.json",
          code: "INVALID_REDUCER_CATEGORY",
          path: `combos.${combo.slug}.reducerSlug`,
          message: `Backfocus combo "${combo.slug}" reducerSlug "${combo.reducerSlug}" has category "${reducer.category}", expected "optical_accessory"`,
        });
      } else {
        validReducer = reducer;
      }
    }

    let validFilter: FilterItem | null = null;
    let filterInvalid = false;
    if (combo.filterSlug !== null) {
      const filterItem = itemBySlug.get(combo.filterSlug);
      if (filterItem === undefined) {
        filterInvalid = true;
        issues.push({
          severity: "error",
          sourceFile: "curated-backfocus.json",
          code: "MISSING_FILTER_SLUG",
          path: `combos.${combo.slug}.filterSlug`,
          message: `Backfocus combo "${combo.slug}" references missing filterSlug "${combo.filterSlug}"`,
        });
      } else if (filterItem.category !== "filter") {
        filterInvalid = true;
        issues.push({
          severity: "error",
          sourceFile: "curated-backfocus.json",
          code: "INVALID_FILTER_CATEGORY",
          path: `combos.${combo.slug}.filterSlug`,
          message: `Backfocus combo "${combo.slug}" filterSlug "${combo.filterSlug}" has category "${filterItem.category}", expected "filter"`,
        });
      } else {
        validFilter = filterItem;
      }
    }

    // Hard solvability gate: every curated backfocus guide must solve without thread_blocked / insufficient_backfocus
    if (
      dataset.interfacePorts !== undefined &&
      validOta !== null &&
      validCamera !== null &&
      !reducerInvalid &&
      !filterInvalid
    ) {
      const solution = solveBackfocusRig({
        ota: validOta,
        camera: validCamera,
        reducerOrFlattener: validReducer,
        filter: validFilter,
        removeTiltPlate: combo.removeTiltPlate,
        spacerLibrary,
        ports: dataset.interfacePorts,
        ruleOverrides: dataset.ruleOverrides,
      });

      const isSolvable =
        (solution.status === "solved_exact" ||
          solution.status === "solved_within_tolerance" ||
          solution.status === "petzval_exempt") &&
        solution.threadIssues.length === 0;

      if (!isSolvable) {
        const issueSummary =
          solution.threadIssues.length > 0
            ? solution.threadIssues.map((ti) => `${ti.code}(${ti.upstreamPort.id}->${ti.downstreamPort.id})`).join(", ")
            : (solution.blockReason ?? solution.status);
        issues.push({
          severity: "error",
          sourceFile: "curated-backfocus.json",
          code: "UNSOLVABLE_BACKFOCUS_COMBO",
          path: `combos.${combo.slug}`,
          message: `Backfocus combo "${combo.slug}" is not solvable (status=${solution.status}, blockReason=${solution.blockReason ?? "none"}): ${issueSummary}`,
        });
      }
    }
  }

  // 3. Validate glossary.json
  const glossarySlugs = new Set<string>();
  for (const term of curated.glossary.terms) {
    if (glossarySlugs.has(term.slug)) {
      issues.push({
        severity: "error",
        sourceFile: "glossary.json",
        code: "DUPLICATE_GLOSSARY_SLUG",
        path: `terms.${term.slug}`,
        message: `Duplicate glossary slug "${term.slug}"`,
      });
    }
    glossarySlugs.add(term.slug);
  }

  // 4. Validate guides.json
  const guideSlugs = new Set<string>();
  for (const guide of curated.guides.guides) {
    if (guideSlugs.has(guide.slug)) {
      issues.push({
        severity: "error",
        sourceFile: "guides.json",
        code: "DUPLICATE_GUIDE_SLUG",
        path: `guides.${guide.slug}`,
        message: `Duplicate guide slug "${guide.slug}"`,
      });
    }
    guideSlugs.add(guide.slug);

    for (const relatedSlug of guide.relatedSlugs) {
      if (!itemBySlug.has(relatedSlug)) {
        issues.push({
          severity: "error",
          sourceFile: "guides.json",
          code: "MISSING_GUIDE_RELATED_SLUG",
          path: `guides.${guide.slug}.relatedSlugs`,
          message: `Guide "${guide.slug}" references missing equipment slug "${relatedSlug}"`,
        });
      }
    }
  }

  const hasError = issues.some((issue) => issue.severity === "error");
  return {
    valid: !hasError,
    issues,
    counts: {
      curatedVs: curated.curatedVs.pairs.length,
      curatedBackfocus: curated.curatedBackfocus.combos.length,
      glossary: curated.glossary.terms.length,
      guides: curated.guides.guides.length,
    },
  };
}

export function assertCuratedContentValid(
  dataset: CuratedValidationDataset,
  curated: LoadedCuratedContent,
): CuratedValidationResult {
  const result = validateCuratedContent(dataset, curated);
  if (!result.valid) {
    const formatted = result.issues
      .filter((issue) => issue.severity === "error")
      .map((issue) => `[${issue.sourceFile}:${issue.code}] ${issue.path} — ${issue.message}`)
      .join("\n");
    throw new Error(`Curated content validation failed:\n${formatted}`);
  }
  return result;
}
