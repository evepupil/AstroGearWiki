import type { Metadata } from "next";
import Link from "next/link";
import { isLegacyOrClosed } from "@astrogear/catalog";
import { ChevronRightIcon, DatabaseIcon, DownloadIcon, FileCode2Icon, ShieldCheckIcon } from "lucide-react";
import { JsonLd } from "@/components/shell";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, StatusPill } from "@/components/ui";
import {
  getAllBrands,
  getAllInterfacePorts,
  getAllItems,
  getAllRuleOverrides,
  getCatalogCore,
  getOpenDataSummary,
  getTranslator,
  localizePath,
} from "@/lib/data";
import { buildBreadcrumbJsonLd, buildDatasetJsonLd, buildPageMetadata } from "@/lib/seo";
import type { Locale } from "@/lib/types";

export function buildOpenDataMetadata(locale: Locale): Metadata {
  const { t } = getTranslator(locale);
  return buildPageMetadata({
    locale,
    pathname: "/data",
    title: t("data.pageTitle"),
    description: t("data.pageSubtitle"),
  });
}

function formatByteSize(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  if (bytes >= 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${bytes} B`;
}

export interface OpenDataViewProps {
  readonly locale: Locale;
}

export function OpenDataView({ locale }: OpenDataViewProps) {
  const { t } = getTranslator(locale);
  const openData = getOpenDataSummary();
  const catalogCore = getCatalogCore();
  const allItems = getAllItems();
  const allBrands = getAllBrands();
  const ports = getAllInterfacePorts();
  const overrides = getAllRuleOverrides();
  const legacyCount = allItems.filter((item) => isLegacyOrClosed(item.lifecycleStatus)).length;

  const breadcrumbs = [
    { name: t("nav.home"), pathname: "/" },
    { name: t("nav.data"), pathname: "/data" },
  ];

  const datasetJsonLd = buildDatasetJsonLd({
    name: t("data.pageTitle"),
    description: t("data.pageSubtitle"),
    locale,
    pathname: "/data",
  });

  const stats = [
    { label: t("data.recordCount"), value: openData.totalItems },
    { label: t("data.brandCount"), value: allBrands.length },
    { label: t("data.portCount"), value: ports.length },
    { label: t("data.overrideCount"), value: overrides.length },
    { label: t("data.legacyCount"), value: legacyCount },
  ];

  return (
    <div className="container-wiki py-8">
      <JsonLd data={[buildBreadcrumbJsonLd(breadcrumbs, locale), datasetJsonLd]} />

      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
        <Link href={localizePath(locale, "/")} className="hover:text-brand">
          {t("nav.home")}
        </Link>
        <ChevronRightIcon className="size-3.5" aria-hidden="true" />
        <span className="font-medium text-foreground">{t("nav.data")}</span>
      </nav>

      {/* Header */}
      <header className="mb-8 flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <StatusPill tone="safe">{openData.license}</StatusPill>
          <Badge variant="outline" className="font-mono">
            open-astro-gear-db
          </Badge>
          <Badge variant="secondary" className="font-mono tabular-nums">
            {catalogCore.generatedAt.slice(0, 10)}
          </Badge>
        </div>

        <h1 className="text-[var(--text-2xl)] leading-[var(--leading-2xl)] font-bold tracking-tight text-foreground">
          {t("data.pageTitle")}
        </h1>
        <p className="max-w-3xl text-[var(--text-md)] leading-[var(--leading-md)] text-muted-foreground">
          {t("data.pageSubtitle")}
        </p>
      </header>

      {/* Dataset Snapshot KPI Strip */}
      <section aria-labelledby="dataset-stats-heading" className="mb-8 flex flex-col gap-3">
        <h2 id="dataset-stats-heading" className="flex items-center gap-2 text-lg font-bold text-foreground">
          <DatabaseIcon className="size-4 text-brand" aria-hidden="true" />
          <span>{t("data.statsHeading")}</span>
        </h2>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {stats.map((stat) => (
            <Card key={stat.label}>
              <CardContent className="flex flex-col gap-1 p-4">
                <span className="text-xs text-muted-foreground">{stat.label}</span>
                <span className="font-mono text-2xl font-bold text-foreground tabular-nums">{stat.value}</span>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Complete 10-File Zero-Affiliate Download Table */}
      <section aria-labelledby="open-data-files-heading" className="mb-8 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="open-data-files-heading" className="flex items-center gap-2 text-lg font-bold text-foreground">
            <FileCode2Icon className="size-4 text-brand" aria-hidden="true" />
            <span>open-astro-gear-db ({openData.files.length})</span>
          </h2>
          <Badge variant="outline" className="font-mono">
            {openData.license}
          </Badge>
        </div>

        <Card className="overflow-hidden">
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-sm">
              <thead className="border-b border-border bg-secondary/60">
                <tr>
                  <th className="sticky left-0 z-10 border-r border-border bg-secondary px-3.5 py-2.5 text-left text-xs font-semibold text-muted-foreground uppercase">
                    File
                  </th>
                  <th className="px-3.5 py-2.5 text-left text-xs font-semibold text-muted-foreground uppercase">
                    Format
                  </th>
                  <th className="px-3.5 py-2.5 text-right text-xs font-semibold text-muted-foreground uppercase">
                    Rows
                  </th>
                  <th className="px-3.5 py-2.5 text-right text-xs font-semibold text-muted-foreground uppercase">
                    Size
                  </th>
                  <th className="px-3.5 py-2.5 text-right text-xs font-semibold text-muted-foreground uppercase">
                    {t("common.download")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {openData.files.map((file) => {
                  const buttonLabel =
                    file.format === "csv"
                      ? t("data.downloadCsv")
                      : file.format === "json-schema"
                        ? t("data.downloadSchema")
                        : file.format === "json"
                          ? t("data.downloadJson")
                          : t("common.download");

                  return (
                    <tr key={file.name} className="border-b border-border last:border-b-0 hover:bg-secondary/40">
                      <td className="sticky left-0 z-10 border-r border-border bg-card px-3.5 py-2.5 font-mono text-xs font-semibold text-foreground">
                        {file.name}
                      </td>
                      <td className="px-3.5 py-2.5">
                        <Badge variant="secondary" className="font-mono uppercase">
                          {file.format}
                        </Badge>
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono text-xs text-foreground tabular-nums">
                        {file.rowCount}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono text-xs text-muted-foreground tabular-nums">
                        {formatByteSize(file.sizeBytes)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right">
                        <Button asChild variant="outline" size="xs">
                          <a href={file.urlPath} download={file.name}>
                            <DownloadIcon className="size-3.5" aria-hidden="true" />
                            <span>{buttonLabel}</span>
                          </a>
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      </section>

      {/* License & Attribution Note */}
      <Card variant="subtle">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheckIcon className="size-4 text-status-safe-fg" aria-hidden="true" />
            <span>CC-BY-4.0 License & Neutral Attribution</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 pt-3 text-sm leading-6 text-muted-foreground">
          <p>{t("data.aiUsageNote")}</p>
          <p>
            Every record includes structured provenance fields (
            <code className="font-mono text-foreground">sourceUrl</code>,{" "}
            <code className="font-mono text-foreground">sourceType</code>,{" "}
            <code className="font-mono text-foreground">verifiedAt</code>) and excludes affiliate tracking parameters.
          </p>
          <div className="flex flex-wrap gap-3 pt-1 text-xs">
            <Link href={localizePath(locale, "/about")} className="font-semibold text-brand hover:underline">
              {t("nav.about")} →
            </Link>
            <Link href={localizePath(locale, "/contact")} className="font-semibold text-brand hover:underline">
              {t("nav.contact")} →
            </Link>
            <Link href={localizePath(locale, "/disclosure")} className="font-semibold text-brand hover:underline">
              {t("nav.disclosure")} →
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
