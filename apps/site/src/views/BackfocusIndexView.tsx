import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRightIcon, LayersIcon, WrenchIcon } from "lucide-react";
import { JsonLd } from "@/components/shell";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  StatusPill,
  type OpticalStatusTone,
} from "@/components/ui";
import { getBackfocusPath, getEditorial, getItemBySlug, getTranslator, localizePath } from "@/lib/data";
import { buildBreadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";
import type { BackfocusMode } from "@astrogear/catalog";
import type { CuratedBackfocusEntry, Locale, OtaItem } from "@/lib/types";

export function buildBackfocusIndexMetadata(locale: Locale): Metadata {
  const { t } = getTranslator(locale);
  return buildPageMetadata({
    locale,
    pathname: "/backfocus",
    title: t("backfocusPage.pageTitle"),
    description: t("backfocusPage.pageSubtitle"),
  });
}

export interface BackfocusIndexViewProps {
  readonly locale: Locale;
}

function getBackfocusModeTone(mode: BackfocusMode): OpticalStatusTone {
  switch (mode) {
    case "none_petzval":
      return "safe";
    case "conditional_reducer":
      return "adapter";
    case "requires_corrector":
      return "caution";
    case "strict_fixed":
      return "caution";
    case "sct_native_or_reduced":
      return "adapter";
  }
}

export function BackfocusIndexView({ locale }: BackfocusIndexViewProps) {
  const translator = getTranslator(locale);
  const { t } = translator;
  const editorial = getEditorial(locale);

  const modeLabels: Readonly<Record<BackfocusMode, string>> = {
    none_petzval: t("rig.backfocusMode.none_petzval"),
    conditional_reducer: t("rig.backfocusMode.conditional_reducer"),
    requires_corrector: translator.has("rig.backfocusMode.requires_corrector")
      ? t("rig.backfocusMode.requires_corrector")
      : "Requires Flattener / Reducer",
    strict_fixed: t("rig.backfocusMode.strict_fixed"),
    sct_native_or_reduced: t("rig.backfocusMode.sct_native_or_reduced"),
  };

  // Group all 55 combos by OTA for fast browsing
  const groupedByOta = new Map<string, { readonly ota: OtaItem; readonly entries: CuratedBackfocusEntry[] }>();
  for (const entry of editorial.curatedBackfocus) {
    const item = getItemBySlug(entry.otaSlug);
    if (!item || item.category !== "ota") {
      continue;
    }
    const existing = groupedByOta.get(item.slug);
    if (existing) {
      existing.entries.push(entry);
    } else {
      groupedByOta.set(item.slug, { ota: item, entries: [entry] });
    }
  }

  const otaGroups = Array.from(groupedByOta.values());

  const breadcrumbs = [
    { name: t("nav.home"), pathname: "/" },
    { name: t("nav.backfocus"), pathname: "/backfocus" },
  ];

  return (
    <div className="container-wiki py-8">
      <JsonLd data={buildBreadcrumbJsonLd(breadcrumbs, locale)} />

      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
        <Link href={localizePath(locale, "/")} className="hover:text-brand">
          {t("nav.home")}
        </Link>
        <ChevronRightIcon className="size-3.5" aria-hidden="true" />
        <span className="font-medium text-foreground">{t("nav.backfocus")}</span>
      </nav>

      {/* Header */}
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="font-mono tabular-nums">
              {editorial.curatedBackfocus.length}
            </Badge>
            <span className="text-xs font-medium text-muted-foreground">{t("rig.backfocusHeading")}</span>
          </div>
          <h1 className="text-2xl leading-tight font-semibold tracking-[-0.015em] text-foreground sm:text-[28px]">
            {t("backfocusPage.pageTitle")}
          </h1>
          <p className="max-w-3xl text-sm leading-6 text-muted-foreground sm:text-base">
            {t("backfocusPage.pageSubtitle")}
          </p>
        </div>

        <Button asChild variant="brand" size="sm">
          <Link href={localizePath(locale, "/rig-builder")}>
            <WrenchIcon className="size-4" aria-hidden="true" />
            <span>{t("home.ctaRig")}</span>
          </Link>
        </Button>
      </header>

      {/* Pure CSS Mode Filter + OTA Quick-Jump Index */}
      <div className="flex flex-col gap-6">
        <input id="bf-mode-all" type="radio" name="bf-mode-filter" defaultChecked className="peer/all sr-only" />
        <input id="bf-mode-petzval" type="radio" name="bf-mode-filter" className="peer/petzval sr-only" />
        <input id="bf-mode-conditional" type="radio" name="bf-mode-filter" className="peer/conditional sr-only" />
        <input id="bf-mode-strict" type="radio" name="bf-mode-filter" className="peer/strict sr-only" />
        <input id="bf-mode-sct" type="radio" name="bf-mode-filter" className="peer/sct sr-only" />

        <Card>
          <CardContent className="flex flex-col gap-4 p-4">
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t("spec.backfocusMode")}>
              <span className="mr-1 text-xs font-semibold text-muted-foreground">{t("spec.backfocusMode")}:</span>
              <label
                htmlFor="bf-mode-all"
                className="cursor-pointer rounded-full border border-input bg-card px-3 py-1 text-xs font-medium text-foreground transition-colors hover:border-foreground peer-checked/all:border-primary peer-checked/all:bg-primary peer-checked/all:text-primary-foreground"
              >
                {t("common.all")} ({editorial.curatedBackfocus.length})
              </label>
              <label
                htmlFor="bf-mode-petzval"
                className="cursor-pointer rounded-full border border-input bg-card px-3 py-1 text-xs font-medium text-foreground transition-colors hover:border-foreground peer-checked/petzval:border-primary peer-checked/petzval:bg-primary peer-checked/petzval:text-primary-foreground"
              >
                {modeLabels.none_petzval}
              </label>
              <label
                htmlFor="bf-mode-conditional"
                className="cursor-pointer rounded-full border border-input bg-card px-3 py-1 text-xs font-medium text-foreground transition-colors hover:border-foreground peer-checked/conditional:border-primary peer-checked/conditional:bg-primary peer-checked/conditional:text-primary-foreground"
              >
                {modeLabels.conditional_reducer}
              </label>
              <label
                htmlFor="bf-mode-strict"
                className="cursor-pointer rounded-full border border-input bg-card px-3 py-1 text-xs font-medium text-foreground transition-colors hover:border-foreground peer-checked/strict:border-primary peer-checked/strict:bg-primary peer-checked/strict:text-primary-foreground"
              >
                {modeLabels.strict_fixed}
              </label>
              <label
                htmlFor="bf-mode-sct"
                className="cursor-pointer rounded-full border border-input bg-card px-3 py-1 text-xs font-medium text-foreground transition-colors hover:border-foreground peer-checked/sct:border-primary peer-checked/sct:bg-primary peer-checked/sct:text-primary-foreground"
              >
                {modeLabels.sct_native_or_reduced}
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 border-t border-border pt-3">
              <span className="mr-1 text-xs font-semibold text-muted-foreground">{t("nav.telescopes")}:</span>
              {otaGroups.map(({ ota, entries }) => (
                <a
                  key={ota.slug}
                  href={`#ota-${ota.slug}`}
                  className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-foreground transition-colors hover:bg-brand hover:text-brand-foreground"
                >
                  {ota.name} ({entries.length})
                </a>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Grouped OTA Sections */}
        <div className="flex flex-col gap-8 peer-checked/petzval:[&_[data-bf-mode]:not([data-bf-mode='none_petzval'])]:hidden peer-checked/conditional:[&_[data-bf-mode]:not([data-bf-mode='conditional_reducer'])]:hidden peer-checked/strict:[&_[data-bf-mode]:not([data-bf-mode='strict_fixed'])]:hidden peer-checked/sct:[&_[data-bf-mode]:not([data-bf-mode='sct_native_or_reduced'])]:hidden">
          {otaGroups.map(({ ota, entries }) => {
            const mode = ota.specs.backfocusMode;
            return (
              <section
                key={ota.slug}
                id={`ota-${ota.slug}`}
                data-bf-mode={mode}
                className="scroll-mt-24 flex flex-col gap-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <LayersIcon className="size-4 text-brand" aria-hidden="true" />
                    <h2 className="text-lg font-bold text-foreground">{ota.name}</h2>
                    <StatusPill tone={getBackfocusModeTone(mode)} size="sm">
                      {modeLabels[mode]}
                    </StatusPill>
                  </div>
                  <span className="font-mono text-xs text-muted-foreground tabular-nums">
                    {ota.specs.apertureMm}mm · {ota.specs.focalLengthMm}mm f/{ota.specs.focalRatio}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
                  {entries.map((combo) => (
                    <Link key={combo.slug} href={getBackfocusPath(combo.slug, locale)} className="group block">
                      <Card className="h-full transition-colors group-hover:border-brand">
                        <CardHeader className="gap-2 pb-2.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant={combo.reducerSlug ? "adapter" : "secondary"}>
                              {combo.reducerSlug ? t("backfocusPage.withReducer") : t("backfocusPage.withoutReducer")}
                            </Badge>
                            {combo.filterSlug && <Badge variant="outline">{t("backfocusPage.withFilter")}</Badge>}
                            {combo.removeTiltPlate && <Badge variant="caution">-Tilt</Badge>}
                          </div>
                          <CardTitle className="line-clamp-2 text-sm font-semibold group-hover:text-brand">
                            {combo.title}
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="pt-2.5">
                          <p className="line-clamp-2 text-xs leading-5 text-muted-foreground">{combo.summary}</p>
                        </CardContent>
                      </Card>
                    </Link>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
