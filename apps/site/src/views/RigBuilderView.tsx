import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/shell";
import { RigBuilderClient } from "@/features/rig-builder/RigBuilderClient";
import { buildRigBuilderLabels } from "@/features/rig-builder/rig-labels";
import { getAllInterfacePorts, getAllRuleOverrides, getItemsByCategory, getTranslator, localizePath } from "@/lib/data";
import { buildBreadcrumbJsonLd, buildPageMetadata, buildWebApplicationJsonLd } from "@/lib/seo";
import type {
  CameraItem,
  CatalogItem,
  FilterItem,
  Locale,
  MountItem,
  OpticalAccessoryItem,
  OtaItem,
} from "@/lib/types";

/**
 * Strip external provenance URLs, notes, skuHints, replacementSlugs, and image metadata
 * before serializing catalog items into the clean /rig-builder client payload.
 */
function stripForCleanRigBuilder<T extends CatalogItem>(item: T): T {
  return {
    ...item,
    officialUrl: undefined,
    notes: undefined,
    skuHints: undefined,
    image: undefined,
    replacementSlugs: [],
    provenance: {
      sourceUrl: "",
      sourceType: "manual_verified",
      verifiedAt: "",
      confidence: item.provenance.confidence,
    },
  };
}

export const RIG_BUILDER_PATHNAME = "/rig-builder";

export function buildRigBuilderMetadata(locale: Locale): Metadata {
  const { t } = getTranslator(locale);
  return buildPageMetadata({
    locale,
    pathname: RIG_BUILDER_PATHNAME,
    title: t("rig.pageTitle"),
    description: t("rig.pageSubtitle"),
  });
}

export interface RigBuilderViewProps {
  readonly locale: Locale;
}

export function RigBuilderView({ locale }: RigBuilderViewProps) {
  const translator = getTranslator(locale);
  const { t } = translator;

  const mounts = getItemsByCategory("mount")
    .filter((item): item is MountItem => item.category === "mount")
    .map(stripForCleanRigBuilder);
  const otas = getItemsByCategory("ota")
    .filter((item): item is OtaItem => item.category === "ota")
    .map(stripForCleanRigBuilder);
  const cameras = getItemsByCategory("camera")
    .filter((item): item is CameraItem => item.category === "camera")
    .map(stripForCleanRigBuilder);
  const accessories = getItemsByCategory("optical_accessory")
    .filter((item): item is OpticalAccessoryItem => item.category === "optical_accessory")
    .map(stripForCleanRigBuilder);
  const filters = getItemsByCategory("filter")
    .filter((item): item is FilterItem => item.category === "filter")
    .map(stripForCleanRigBuilder);
  const interfacePorts = getAllInterfacePorts();
  const ruleOverrides = getAllRuleOverrides();

  const labels = buildRigBuilderLabels(locale, translator);

  const webAppJsonLd = buildWebApplicationJsonLd({
    name: t("rig.pageTitle"),
    description: t("rig.pageSubtitle"),
    locale,
    pathname: RIG_BUILDER_PATHNAME,
    applicationCategory: "UtilitiesApplication",
  });

  const breadcrumbJsonLd = buildBreadcrumbJsonLd(
    [
      { name: t("nav.home"), pathname: "/" },
      { name: t("nav.rigBuilder"), pathname: RIG_BUILDER_PATHNAME },
    ],
    locale,
  );

  return (
    <div className="container-wiki py-6 md:py-8">
      <JsonLd data={[webAppJsonLd, breadcrumbJsonLd]} />

      {/* Breadcrumb & Workbench Header */}
      <header className="mb-6 space-y-2.5">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Link href={localizePath(locale, "/")} className="transition-colors hover:text-foreground">
            {t("nav.home")}
          </Link>
          <span aria-hidden="true">/</span>
          <span className="font-medium text-foreground">{t("nav.rigBuilder")}</span>
        </nav>

        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="max-w-3xl space-y-1.5">
            <h1 className="text-2xl sm:text-[28px] leading-tight font-semibold tracking-tight text-foreground">
              {t("rig.pageTitle")}
            </h1>
            <p className="text-sm leading-relaxed text-muted-foreground md:text-[15px]">{t("rig.pageSubtitle")}</p>
          </div>
        </div>
      </header>

      <RigBuilderClient
        locale={locale}
        mounts={mounts}
        otas={otas}
        cameras={cameras}
        accessories={accessories}
        filters={filters}
        interfacePorts={interfacePorts}
        ruleOverrides={ruleOverrides}
        labels={labels}
      />
    </div>
  );
}
