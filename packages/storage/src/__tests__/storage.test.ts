import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import type { CatalogDataset } from "@astrogear/catalog";
import { describe, expect, it } from "vitest";
import { INITIAL_MIGRATION } from "../migrations/001-initial.js";
import {
  backupCatalogDatabase,
  deleteAssetByKey,
  getAssetByKey,
  getCatalogStats,
  ingestCatalogDataset,
  loadFullDataset,
  openCatalogDatabase,
  runMigrations,
  updateEquipmentImageKey,
  upsertAsset,
  upsertCatalogItem,
  verifyDatabaseIntegrity,
} from "../index.js";

const BASE_PROVENANCE = {
  sourceUrl: "https://www.zwoastro.com/product/seestar-s50/",
  sourceType: "official_api" as const,
  verifiedAt: "2026-12-24",
  confidence: "high" as const,
};

function createFixtureDataset(): CatalogDataset {
  return {
    brands: [
      {
        id: "zwo",
        slug: "zwo",
        name: "ZWO / Seestar",
        countryCode: "CN",
        crawlTrack: "zwo_api",
        lifecycleStatus: "active",
        websiteUrl: "https://www.zwoastro.com",
      },
      {
        id: "askar-sharpstar",
        slug: "askar-sharpstar",
        name: "Askar / Sharpstar",
        countryCode: "CN",
        crawlTrack: "public_html",
        lifecycleStatus: "active",
        websiteUrl: "https://www.sharpstar-optics.com",
      },
      {
        id: "orion",
        slug: "orion",
        name: "Orion",
        countryCode: "US",
        crawlTrack: "pdf_curated",
        lifecycleStatus: "bankrupt_legacy",
      },
    ],
    interfacePorts: [
      {
        id: "m42x075-female",
        label: "M42x0.75 Female",
        threadStandard: "M42x0.75",
        diameterMm: 42,
        pitchMm: 0.75,
        gender: "female",
      },
      {
        id: "m48x075-male",
        label: "M48x0.75 Male",
        threadStandard: "M48x0.75",
        diameterMm: 48,
        pitchMm: 0.75,
        gender: "male",
      },
      {
        id: "m68x100-female",
        label: "M68x1.0 Female",
        threadStandard: "M68x1.0",
        diameterMm: 68,
        pitchMm: 1.0,
        gender: "female",
      },
    ],
    items: [
      {
        id: "zwo-seestar-s50",
        slug: "zwo-seestar-s50",
        brandId: "zwo",
        category: "smart_telescope",
        name: "Seestar S50",
        weightKg: 2.5,
        priceUsd: 499,
        priceEur: 599,
        priceJpy: 84900,
        lifecycleStatus: "active",
        provenance: BASE_PROVENANCE,
        replacementSlugs: [],
        specs: {
          apertureMm: 50,
          focalLengthMm: 250,
          focalRatio: 5.0,
          sensorName: "Sony IMX462",
          sensorWidthMm: 3.13,
          sensorHeightMm: 5.57,
          pixelSizeUm: 2.9,
          resolutionW: 1080,
          resolutionH: 1920,
          nativeFovWdeg: 0.73,
          nativeFovHdeg: 1.29,
          supportsMosaic: true,
          maxMosaicFovWdeg: 1.46,
          maxMosaicFovHdeg: 2.58,
          batteryHours: 6.0,
          builtInFilters: ["UV/IR Cut", "Dual-Band LP"],
          eqModeSupported: true,
          totalWeightKg: 2.5,
        },
      },
      {
        id: "askar-fra400",
        slug: "askar-fra400",
        brandId: "askar-sharpstar",
        category: "ota",
        name: "FRA400",
        weightKg: 2.56,
        priceUsd: 1199,
        priceEur: null,
        priceJpy: null,
        lifecycleStatus: "active",
        provenance: BASE_PROVENANCE,
        replacementSlugs: [],
        specs: {
          opticalDesign: "refractor_petzval",
          apertureMm: 72,
          focalLengthMm: 400,
          focalRatio: 5.6,
          imageCircleMm: 44,
          tubeLengthMm: 317,
          backfocusMode: "conditional_reducer",
          nativeBackfocusMm: null,
          conditionalReducerSlugs: ["askar-fra400-07x-reducer"],
          reducedBackfocusMm: 55.0,
          rearPortId: "m48x075-male",
          focuserSizeIn: 3.0,
        },
      },
      {
        id: "askar-fra400-07x-reducer",
        slug: "askar-fra400-07x-reducer",
        brandId: "askar-sharpstar",
        category: "optical_accessory",
        name: "FRA400 0.7x Reducer",
        weightKg: 0.35,
        priceUsd: 269,
        priceEur: null,
        priceJpy: null,
        lifecycleStatus: "active",
        provenance: BASE_PROVENANCE,
        replacementSlugs: [],
        specs: {
          accessoryType: "reducer_flattener",
          magnificationFactor: 0.7,
          targetBackfocusOverrideMm: 55.0,
          opticalLengthMm: 0,
          frontPortId: "m68x100-female",
          rearPortId: "m48x075-male",
          compatibleOtaSlugs: ["askar-fra400"],
          isSpacerLibraryItem: false,
        },
      },
      {
        id: "zwo-am5n",
        slug: "zwo-am5n",
        brandId: "zwo",
        category: "mount",
        name: "AM5N",
        weightKg: 5.5,
        priceUsd: 1999,
        priceEur: null,
        priceJpy: null,
        lifecycleStatus: "active",
        provenance: BASE_PROVENANCE,
        replacementSlugs: [],
        specs: {
          driveType: "harmonic",
          mountHeadWeightKg: 5.5,
          ratedPayloadKg: null,
          recommendedPhotoRatioMin: null,
          recommendedPhotoRatioMax: null,
          harmonicNoCwKg: 15,
          harmonicWithCwKg: 20,
          maxCounterweightKg: 5,
          maxTorqueNm: 30,
          tripodRequired: true,
          periodicErrorArcsec: 10,
          gotoSupported: true,
        },
      },
      {
        id: "zwo-asi2600mc-pro",
        slug: "zwo-asi2600mc-pro",
        brandId: "zwo",
        category: "camera",
        name: "ASI2600MC Pro",
        weightKg: 0.7,
        priceUsd: 1499,
        priceEur: null,
        priceJpy: null,
        lifecycleStatus: "active",
        provenance: BASE_PROVENANCE,
        replacementSlugs: [],
        specs: {
          cameraType: "cooled_cmos",
          colorType: "osc",
          sensorName: "Sony IMX571",
          sensorWidthMm: 23.5,
          sensorHeightMm: 15.7,
          diagonalMm: 28.3,
          resolutionW: 6248,
          resolutionH: 4176,
          pixelSizeUm: 3.76,
          bitDepth: 16,
          qePeakPct: 80,
          flangeDistanceMm: 17.5,
          hasRemovableTiltPlate: true,
          flangeWithoutTiltMm: 12.5,
          frontPortId: "m42x075-female",
        },
      },
      {
        id: "zwo-duoband-2in",
        slug: "zwo-duoband-2in",
        brandId: "zwo",
        category: "filter",
        name: 'ZWO Duo-Band 2" Filter',
        weightKg: 0.03,
        priceUsd: 139,
        priceEur: null,
        priceJpy: null,
        lifecycleStatus: "active",
        provenance: BASE_PROVENANCE,
        replacementSlugs: [],
        specs: {
          filterType: "dual_narrowband",
          sizeSpec: "2in_mounted",
          thicknessMm: 2.0,
          refractiveIndex: 1.5,
        },
      },
      {
        id: "orion-sirius-eq-g",
        slug: "orion-sirius-eq-g",
        brandId: "orion",
        category: "mount",
        name: "Orion Sirius EQ-G",
        weightKg: 9.1,
        priceUsd: null,
        priceEur: null,
        priceJpy: null,
        lifecycleStatus: "bankrupt_legacy",
        provenance: BASE_PROVENANCE,
        replacementSlugs: [],
        specs: {
          driveType: "german_worm",
          mountHeadWeightKg: 9.1,
          ratedPayloadKg: 13.6,
          recommendedPhotoRatioMin: 0.5,
          recommendedPhotoRatioMax: 0.6,
          harmonicNoCwKg: null,
          harmonicWithCwKg: null,
          maxCounterweightKg: 10.2,
          maxTorqueNm: null,
          tripodRequired: true,
          periodicErrorArcsec: 20,
          gotoSupported: true,
        },
      },
    ],
    ruleOverrides: [
      {
        id: "override-fra400-bf55",
        otaSlug: "askar-fra400",
        accessorySlug: "askar-fra400-07x-reducer",
        cameraSlug: null,
        overrideType: "backfocus_target",
        targetBackfocusMm: 55.0,
        allowConnection: null,
        reason: "FRA400 switches to strict 55mm with 0.7x reducer",
        provenance: BASE_PROVENANCE,
      },
    ],
  };
}

describe("L3 SQLite storage migrations, transactions, idempotency, and backup", () => {
  it("runs versioned migrations idempotently on in-memory SQLite", () => {
    const db = openCatalogDatabase(":memory:");
    try {
      expect(runMigrations(db)).toEqual([]);
      verifyDatabaseIntegrity(db);
    } finally {
      db.close();
    }
  });

  it("rolls back on foreign key violations", () => {
    const db = openCatalogDatabase(":memory:");
    try {
      expect(() => {
        upsertCatalogItem(db, {
          id: "orphan-camera",
          slug: "orphan-camera",
          brandId: "missing-brand",
          category: "camera",
          name: "Orphan Cam",
          lifecycleStatus: "active",
          provenance: BASE_PROVENANCE,
          replacementSlugs: [],
          specs: {
            cameraType: "cooled_cmos",
            colorType: "osc",
            sensorName: "IMX571",
            sensorWidthMm: 23.5,
            sensorHeightMm: 15.7,
            diagonalMm: 28.3,
            resolutionW: 6248,
            resolutionH: 4176,
            pixelSizeUm: 3.76,
            bitDepth: 16,
            flangeDistanceMm: 17.5,
            hasRemovableTiltPlate: false,
            frontPortId: "missing-port",
          },
        });
      }).toThrow();

      const stats = getCatalogStats(db);
      expect(stats.totalItems).toBe(0);
    } finally {
      db.close();
    }
  });

  it("ingests full dataset idempotently and round-trips all six categories cleanly", () => {
    const db = openCatalogDatabase(":memory:");
    try {
      const fixture = createFixtureDataset();
      const first = ingestCatalogDataset(db, fixture);
      expect(first.itemsUpserted).toBe(7);

      const second = ingestCatalogDataset(db, fixture);
      expect(second.itemsUpserted).toBe(7);

      const loaded = loadFullDataset(db);
      expect(loaded.brands).toHaveLength(fixture.brands.length);
      expect(loaded.interfacePorts).toHaveLength(fixture.interfacePorts.length);
      expect(loaded.items).toHaveLength(fixture.items.length);
      expect(loaded.ruleOverrides).toHaveLength(fixture.ruleOverrides.length);

      const stats = getCatalogStats(db);
      expect(stats.totalItems).toBe(7);
      expect(stats.byCategory["smart_telescope"]).toBe(1);
      expect(stats.byCategory["ota"]).toBe(1);
      expect(stats.byCategory["mount"]).toBe(2);
      expect(stats.byCategory["camera"]).toBe(1);
      expect(stats.byCategory["optical_accessory"]).toBe(1);
      expect(stats.byCategory["filter"]).toBe(1);
      expect(stats.byLifecycle["bankrupt_legacy"]).toBe(1);
    } finally {
      db.close();
    }
  });

  it("deduplicates binary assets by SHA-256 digest", () => {
    const db = openCatalogDatabase(":memory:");
    try {
      const bytes = new Uint8Array([1, 2, 3, 4, 5, 6]);
      const first = upsertAsset(db, {
        assetKey: "seestar-s50-hero",
        mimeType: "image/webp",
        localPath: "workspace-data/assets/seestar-s50.webp",
        byteSize: bytes.byteLength,
        contentBuffer: bytes,
      });
      expect(first.deduplicated).toBe(false);

      const second = upsertAsset(db, {
        assetKey: "seestar-s50-duplicate",
        mimeType: "image/webp",
        localPath: "workspace-data/assets/seestar-s50-dup.webp",
        byteSize: bytes.byteLength,
        contentBuffer: bytes,
      });
      expect(second.deduplicated).toBe(true);
      expect(second.asset.sha256).toBe(first.asset.sha256);

      // Replacing the image for an existing asset_key with new bytes updates sha256 cleanly
      const updatedBytes = new Uint8Array([9, 8, 7, 6, 5, 4, 3, 2, 1]);
      const replaced = upsertAsset(db, {
        assetKey: "seestar-s50-hero",
        mimeType: "image/png",
        localPath: "workspace-data/media/items/zwo-seestar-s50.png",
        byteSize: updatedBytes.byteLength,
        width: 800,
        height: 800,
        sourceUrl: "https://www.zwoastro.com/seestar-s50.png",
        contentBuffer: updatedBytes,
      });
      expect(replaced.deduplicated).toBe(false);
      expect(replaced.asset.sha256).not.toBe(first.asset.sha256);
      expect(getAssetByKey(db, "seestar-s50-hero")?.localPath).toBe("workspace-data/media/items/zwo-seestar-s50.png");

      // Re-ingesting identical bytes for the same assetKey updates metadata idempotently
      const sameAgain = upsertAsset(db, {
        assetKey: "seestar-s50-hero",
        mimeType: "image/png",
        localPath: "workspace-data/media/items/zwo-seestar-s50.png",
        byteSize: updatedBytes.byteLength,
        width: 800,
        height: 800,
        sourceUrl: "https://www.zwoastro.com/seestar-s50-v2.png",
        contentBuffer: updatedBytes,
      });
      expect(sameAgain.deduplicated).toBe(true);
      expect(sameAgain.asset.sourceUrl).toBe("https://www.zwoastro.com/seestar-s50-v2.png");

      ingestCatalogDataset(db, createFixtureDataset());
      expect(updateEquipmentImageKey(db, "zwo-seestar-s50", "seestar-s50-hero")).toBe(true);
      expect(loadFullDataset(db).items.find((i) => i.slug === "zwo-seestar-s50")?.imageKey).toBe("seestar-s50-hero");
      expect(deleteAssetByKey(db, "seestar-s50-hero")).toBe(true);
      expect(getAssetByKey(db, "seestar-s50-hero")).toBeUndefined();
    } finally {
      db.close();
    }
  });

  it("creates an online hot backup and verifies readability", async () => {
    const tempDir = await mkdtemp(join(tmpdir(), "astrogear-storage-test-"));
    const dbPath = join(tempDir, "source.sqlite");
    const backupPath = join(tempDir, "backups", "hot-backup.sqlite");

    const db = openCatalogDatabase(dbPath);
    try {
      ingestCatalogDataset(db, createFixtureDataset());
      const finalBackupPath = await backupCatalogDatabase(db, backupPath, dbPath);
      expect(finalBackupPath).toBe(backupPath);

      const restoredDb = openCatalogDatabase(finalBackupPath, { readonly: true, runMigrations: false });
      try {
        verifyDatabaseIntegrity(restoredDb);
        const loaded = loadFullDataset(restoredDb);
        expect(loaded.items).toHaveLength(7);
      } finally {
        restoredDb.close();
      }
    } finally {
      db.close();
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  it("upgrades legacy v1 SQLite database idempotently with migration 002 and round-trips frontPortWithoutTiltId + requires_corrector", () => {
    // Simulate a pre-migration v1 database that only ran 001_initial_astrogear_schema
    const legacyDb = new Database(":memory:");
    try {
      legacyDb.pragma("foreign_keys = ON");
      legacyDb.exec(`
        CREATE TABLE schema_migrations (
          version INTEGER PRIMARY KEY,
          name TEXT NOT NULL,
          applied_at TEXT NOT NULL
        );
      `);
      legacyDb.exec(INITIAL_MIGRATION.sql);
      legacyDb
        .prepare("INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)")
        .run(1, INITIAL_MIGRATION.name, "2026-12-24T00:00:00.000Z");

      // Applying migrations upgrades legacy v1 DB cleanly to v2
      expect(runMigrations(legacyDb)).toEqual([2]);
      expect(runMigrations(legacyDb)).toEqual([]);
      verifyDatabaseIntegrity(legacyDb);

      const fixture = createFixtureDataset();
      const upgradedFixture: CatalogDataset = {
        ...fixture,
        interfacePorts: [
          ...fixture.interfacePorts,
          {
            id: "m54x075-female",
            label: "M54x0.75 Female",
            threadStandard: "M54x0.75",
            diameterMm: 54,
            pitchMm: 0.75,
            gender: "female",
          },
        ],
        items: fixture.items.map((item) => {
          if (item.category === "camera" && item.slug === "zwo-asi2600mc-pro") {
            return {
              ...item,
              specs: {
                ...item.specs,
                frontPortWithoutTiltId: "m54x075-female",
              },
            };
          }
          if (item.category === "ota" && item.slug === "askar-fra400") {
            return {
              ...item,
              specs: {
                ...item.specs,
                opticalDesign: "refractor_triplet",
                backfocusMode: "requires_corrector",
                nativeBackfocusMm: null,
                conditionalReducerSlugs: [],
                reducedBackfocusMm: null,
              },
            };
          }
          return item;
        }),
      };

      ingestCatalogDataset(legacyDb, upgradedFixture);
      const reloaded = loadFullDataset(legacyDb);
      const cam = reloaded.items.find((i) => i.slug === "zwo-asi2600mc-pro");
      expect(cam?.category).toBe("camera");
      if (cam?.category === "camera") {
        expect(cam.specs.frontPortWithoutTiltId).toBe("m54x075-female");
      }
      const ota = reloaded.items.find((i) => i.slug === "askar-fra400");
      expect(ota?.category).toBe("ota");
      if (ota?.category === "ota") {
        expect(ota.specs.backfocusMode).toBe("requires_corrector");
      }
    } finally {
      legacyDb.close();
    }
  });
});
