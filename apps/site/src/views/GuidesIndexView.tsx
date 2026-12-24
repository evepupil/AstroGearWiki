import type { Metadata } from "next";
import Link from "next/link";
import { BookOpenIcon, ChevronRightIcon, ClockIcon, WrenchIcon } from "lucide-react";
import { JsonLd } from "@/components/shell";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui";
import { getEditorial, getGuidePath, getTranslator, localizePath } from "@/lib/data";
import { buildBreadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";
import type { Locale } from "@/lib/types";

export function buildGuidesIndexMetadata(locale: Locale): Metadata {
  const { t } = getTranslator(locale);
  return buildPageMetadata({
    locale,
    pathname: "/guides",
    title: t("guides.pageTitle"),
    description: t("guides.pageSubtitle"),
  });
}

export interface GuidesIndexViewProps {
  readonly locale: Locale;
}

export function GuidesIndexView({ locale }: GuidesIndexViewProps) {
  const { t } = getTranslator(locale);
  const editorial = getEditorial(locale);

  const breadcrumbs = [
    { name: t("nav.home"), pathname: "/" },
    { name: t("nav.guides"), pathname: "/guides" },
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
        <span className="font-medium text-foreground">{t("nav.guides")}</span>
      </nav>

      {/* Header */}
      <header className="mb-8 flex flex-col gap-2">
        <h1 className="text-[var(--text-2xl)] leading-[var(--leading-2xl)] font-bold tracking-tight text-foreground">
          {t("guides.pageTitle")}
        </h1>
        <p className="max-w-3xl text-[var(--text-md)] leading-[var(--leading-md)] text-muted-foreground">
          {t("guides.pageSubtitle")}
        </p>
      </header>

      {/* 6 Structured Guides Grid */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {editorial.guides.map((guide) => (
          <Card key={guide.slug} className="transition-colors hover:border-brand">
            <CardHeader className="gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Badge variant="outline" className="uppercase">
                  {guide.category.replace(/_/g, " ")}
                </Badge>
                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                  <ClockIcon className="size-3.5" aria-hidden="true" />
                  <span>{t("guides.readingTime", { minutes: guide.readingMinutes })}</span>
                </span>
              </div>
              <CardTitle className="text-lg">
                <Link href={getGuidePath(guide.slug, locale)} className="transition-colors hover:text-brand">
                  {guide.title}
                </Link>
              </CardTitle>
            </CardHeader>

            <CardContent className="flex flex-1 flex-col gap-4">
              <p className="text-sm leading-6 text-muted-foreground">{guide.summary}</p>

              <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3 text-xs">
                <div className="flex items-center gap-3 text-muted-foreground">
                  <span>{t("guides.updatedAt", { date: guide.updatedAt })}</span>
                  <Link
                    href={localizePath(locale, guide.relatedTool)}
                    className="inline-flex items-center gap-1 font-medium text-foreground hover:text-brand"
                  >
                    <WrenchIcon className="size-3" aria-hidden="true" />
                    <span>{guide.relatedTool}</span>
                  </Link>
                </div>

                <Link
                  href={getGuidePath(guide.slug, locale)}
                  className="inline-flex items-center gap-1 font-semibold text-brand hover:underline"
                >
                  <BookOpenIcon className="size-3.5" aria-hidden="true" />
                  <span>{t("guides.readMore")} →</span>
                </Link>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
