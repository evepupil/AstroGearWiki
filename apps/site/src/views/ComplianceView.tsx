import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangleIcon,
  ChevronRightIcon,
  DatabaseIcon,
  FileCheck2Icon,
  InfoIcon,
  LockIcon,
  MailIcon,
  ShieldAlertIcon,
} from "lucide-react";
import { JsonLd } from "@/components/shell";
import { Badge, Card, CardContent, CardHeader, CardTitle, StatusPill } from "@/components/ui";
import { getRetailersConfig, getSiteConfig, getTranslator, localizePath } from "@/lib/data";
import type { SiteTranslator } from "@/lib/i18n";
import { buildBreadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";
import type { Locale } from "@/lib/types";

export type CompliancePageKind = "about" | "contact" | "disclosure" | "disclaimer" | "privacy";

const COMPLIANCE_META_KEYS: Readonly<
  Record<CompliancePageKind, { readonly titleKey: string; readonly summaryKey: string; readonly navKey: string }>
> = {
  about: { titleKey: "legal.aboutTitle", summaryKey: "legal.aboutSummary", navKey: "nav.about" },
  contact: { titleKey: "legal.contactTitle", summaryKey: "legal.contactSummary", navKey: "nav.contact" },
  disclosure: { titleKey: "legal.disclosureTitle", summaryKey: "legal.disclosureSummary", navKey: "nav.disclosure" },
  disclaimer: { titleKey: "legal.disclaimerTitle", summaryKey: "legal.disclaimerSummary", navKey: "nav.disclaimer" },
  privacy: { titleKey: "legal.privacyTitle", summaryKey: "legal.privacySummary", navKey: "nav.privacy" },
};

const ALL_COMPLIANCE_KINDS: readonly CompliancePageKind[] = ["about", "contact", "disclosure", "disclaimer", "privacy"];

function tr(
  translator: SiteTranslator,
  key: string,
  fallback: string,
  values?: Record<string, string | number>,
): string {
  return translator.has(key) ? translator.t(key, values) : fallback;
}

export function buildComplianceMetadata(locale: Locale, kind: CompliancePageKind): Metadata {
  const { t } = getTranslator(locale);
  const keys = COMPLIANCE_META_KEYS[kind];
  const title = t(keys.titleKey);
  return buildPageMetadata({
    locale,
    pathname: `/${kind}`,
    title,
    description: t(keys.summaryKey),
    absoluteTitle: title.includes("AstroGearWiki"),
  });
}

export interface ComplianceViewProps {
  readonly locale: Locale;
  readonly kind: CompliancePageKind;
}

export function ComplianceView({ locale, kind }: ComplianceViewProps) {
  const translator = getTranslator(locale);
  const { t } = translator;
  const keys = COMPLIANCE_META_KEYS[kind];
  const site = getSiteConfig();
  const retailers = getRetailersConfig();

  const breadcrumbs = [
    { name: t("nav.home"), pathname: "/" },
    { name: t(keys.navKey), pathname: `/${kind}` },
  ];

  const renderIcon = () => {
    switch (kind) {
      case "about":
        return <InfoIcon className="size-5 text-brand" aria-hidden="true" />;
      case "contact":
        return <MailIcon className="size-5 text-brand" aria-hidden="true" />;
      case "disclosure":
        return <FileCheck2Icon className="size-5 text-brand" aria-hidden="true" />;
      case "disclaimer":
        return <ShieldAlertIcon className="size-5 text-status-caution-fg" aria-hidden="true" />;
      case "privacy":
        return <LockIcon className="size-5 text-brand" aria-hidden="true" />;
    }
  };

  return (
    <div className="container-wiki py-8">
      <JsonLd data={buildBreadcrumbJsonLd(breadcrumbs, locale)} />

      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
        <Link href={localizePath(locale, "/")} className="hover:text-brand">
          {t("nav.home")}
        </Link>
        <ChevronRightIcon className="size-3.5" aria-hidden="true" />
        <span className="font-medium text-foreground">{t(keys.navKey)}</span>
      </nav>

      {/* Sibling Compliance Page Switcher */}
      <nav aria-label={t("nav.legalGroup")} className="mb-6 flex flex-wrap items-center gap-2">
        {ALL_COMPLIANCE_KINDS.map((item) => {
          const active = item === kind;
          return (
            <Link
              key={item}
              href={localizePath(locale, `/${item}`)}
              className={
                active
                  ? "rounded-full bg-brand px-3.5 py-1 text-xs font-semibold text-brand-foreground"
                  : "rounded-full border border-input bg-card px-3.5 py-1 text-xs font-medium text-foreground transition-colors hover:border-brand hover:text-brand"
              }
            >
              {t(COMPLIANCE_META_KEYS[item].navKey)}
            </Link>
          );
        })}
      </nav>

      {/* Main Content Container */}
      <div className="mx-auto flex max-w-4xl flex-col gap-6">
        <header className="flex flex-col gap-3 border-b border-border pb-5">
          <div className="flex items-center gap-2.5">
            {renderIcon()}
            <h1 className="text-2xl leading-tight font-bold tracking-tight text-foreground sm:text-[28px] sm:leading-[34px]">
              {t(keys.titleKey)}
            </h1>
          </div>
          <p className="text-base leading-[26px] text-muted-foreground">{t(keys.summaryKey)}</p>
        </header>

        {kind === "about" && (
          <div className="flex flex-col gap-5">
            <Card>
              <CardHeader>
                <CardTitle>
                  {tr(translator, "compliance.about.engTitle", "Engineering-First Specification Verification")}
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-3 text-sm leading-6 text-foreground">
                <p>
                  {tr(
                    translator,
                    "compliance.about.engP1",
                    `${site.siteName} maintains a structured, six-language optical and mechanical hardware specification reference covering smart telescopes, refractors, SCT/EdgeHD optical tubes, worm and strain-wave harmonic mounts, cooled CMOS cameras, DSLR/mirrorless flanges, thread adapters, and glass filters.`,
                    { siteName: site.siteName },
                  )}
                </p>
                <p>
                  {tr(
                    translator,
                    "compliance.about.engP2",
                    `Every hardware entry records explicit provenance metadata (${t("detail.sourceApi")}, ${t("detail.sourceHtml")}, ${t("detail.sourcePdf")}, or ${t("detail.sourceManual")}) along with verification timestamps. Missing manufacturer measurements are distinguished as undisclosed, conflicting, or inapplicable to eliminate guesswork during rig assembly.`,
                    {
                      sourceApi: t("detail.sourceApi"),
                      sourceHtml: t("detail.sourceHtml"),
                      sourcePdf: t("detail.sourcePdf"),
                      sourceManual: t("detail.sourceManual"),
                    },
                  )}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>
                  {tr(translator, "compliance.about.toolsTitle", "Community-Clean Workbenches & Open Data")}
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-3 text-sm leading-6 text-foreground">
                <p>{t("home.cleanToolsNote")}</p>
                <p>{t("data.aiUsageNote")}</p>
                <div className="flex flex-wrap gap-3 pt-2 text-xs font-semibold">
                  <Link href={localizePath(locale, "/fov-simulator")} className="text-brand hover:underline">
                    {t("nav.fovSimulator")} →
                  </Link>
                  <Link href={localizePath(locale, "/rig-builder")} className="text-brand hover:underline">
                    {t("nav.rigBuilder")} →
                  </Link>
                  <Link
                    href={localizePath(locale, "/data")}
                    className="inline-flex items-center gap-1 text-brand hover:underline"
                  >
                    <DatabaseIcon className="size-3.5" aria-hidden="true" />
                    <span>{t("nav.data")} (CC-BY-4.0) →</span>
                  </Link>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {kind === "contact" && (
          <div className="flex flex-col gap-5">
            <Card>
              <CardHeader>
                <CardTitle>
                  {tr(translator, "compliance.contact.howTitle", "How to Report a Specification Correction")}
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-3 text-sm leading-6 text-foreground">
                <p>
                  {tr(
                    translator,
                    "compliance.contact.howIntro",
                    "Optical hardware manufacturers update focal reducers, rear thread pitches, flange distances, and model availability regularly. When reporting an update or broken PDF manual link, include:",
                  )}
                </p>
                <ul className="list-disc space-y-1.5 pl-5 text-muted-foreground">
                  <li>
                    <strong className="text-foreground">
                      {tr(translator, "compliance.contact.liModelLabel", "Model Slug or Page URL")}
                    </strong>{" "}
                    {tr(translator, "compliance.contact.liModelDesc", "(for example, askar-fra400 or /backfocus/...).")}
                  </li>
                  <li>
                    <strong className="text-foreground">
                      {tr(translator, "compliance.contact.liFieldLabel", "Field & Observed Measurement")}
                    </strong>{" "}
                    {tr(
                      translator,
                      "compliance.contact.liFieldDesc",
                      "(thread pitch, flange distance with/without tilt plate, harmonic counterweight-free limit, or glass thickness).",
                    )}
                  </li>
                  <li>
                    <strong className="text-foreground">
                      {tr(translator, "compliance.contact.liSourceLabel", "Official Source Reference")}
                    </strong>{" "}
                    {tr(
                      translator,
                      "compliance.contact.liSourceDesc",
                      "(manufacturer PDF manual, CAD drawing, or product specification sheet).",
                    )}
                  </li>
                </ul>
              </CardContent>
            </Card>

            <Card variant="subtle">
              <CardHeader>
                <CardTitle>
                  {tr(translator, "compliance.contact.editorialTitle", "Editorial & Dataset Contact")}
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-2 text-sm text-foreground">
                <p>
                  {tr(
                    translator,
                    "compliance.contact.editorialEmailLabel",
                    "Editorial corrections & provenance audits:",
                  )}{" "}
                  <a
                    href={`mailto:corrections@${site.domain}`}
                    className="font-mono font-semibold text-brand hover:underline"
                  >
                    corrections@{site.domain}
                  </a>
                </p>
                <p>
                  {tr(translator, "compliance.contact.datasetEmailLabel", "Open dataset & licensing inquiries:")}{" "}
                  <a href={`mailto:data@${site.domain}`} className="font-mono font-semibold text-brand hover:underline">
                    data@{site.domain}
                  </a>
                </p>
                <p className="pt-1 text-xs text-muted-foreground">
                  {tr(
                    translator,
                    "compliance.contact.beforeSubmitPrefix",
                    "Before submitting, you may inspect the current normalized schema and provenance records on the",
                  )}{" "}
                  <Link href={localizePath(locale, "/data")} className="text-brand hover:underline">
                    {t("nav.data")}
                  </Link>{" "}
                  {tr(translator, "compliance.contact.beforeSubmitSuffix", "page.")}
                </p>
              </CardContent>
            </Card>
          </div>
        )}

        {kind === "disclosure" && (
          <div className="flex flex-col gap-5">
            <Card className="border-brand/30">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle>
                    {tr(
                      translator,
                      "compliance.disclosure.ftcTitle",
                      "FTC 16 CFR Part 255 & International Transparency Statement",
                    )}
                  </CardTitle>
                  <StatusPill tone="adapter" iconVariant="info">
                    rel=&quot;{retailers.relAttribute}&quot;
                  </StatusPill>
                </div>
              </CardHeader>
              <CardContent className="flex flex-col gap-3 text-sm leading-6 text-foreground">
                <p>{t("legal.disclosureSummary")}</p>
                <p className="rounded-lg border border-border bg-secondary/50 px-3.5 py-2.5 font-medium text-foreground">
                  {tr(
                    translator,
                    "compliance.disclosure.amazonAssociateNotice",
                    "As an Amazon Associate I earn from qualifying purchases.",
                  )}
                </p>
                <p>
                  {tr(
                    translator,
                    "compliance.disclosure.p1",
                    `When you click outbound retailer buttons on equipment profile pages, head-to-head comparison pages (/vs/...), or backfocus recipe pages (/backfocus/...) and complete a qualifying purchase, ${site.siteName} may earn an affiliate commission at zero additional cost to you. All outbound commercial links carry ${retailers.relAttribute}.`,
                    { siteName: site.siteName, relAttribute: retailers.relAttribute },
                  )}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>
                  {tr(translator, "compliance.disclosure.routingTitle", "Regional Partner Routing (EU / NA / UK / JP)")}
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-3 text-sm leading-6 text-foreground">
                <ul className="list-disc space-y-2 pl-5 text-muted-foreground">
                  <li>
                    <strong className="text-foreground">{t("detail.region.EU")}:</strong>{" "}
                    {tr(
                      translator,
                      "compliance.disclosure.euDesc",
                      "Prioritizes Astroshop.eu and authorized European / direct manufacturer channels for regional warranty and VAT transparency.",
                    )}
                  </li>
                  <li>
                    <strong className="text-foreground">{t("detail.region.NA")}:</strong>{" "}
                    {tr(
                      translator,
                      "compliance.disclosure.naDesc",
                      "Displays Agena Astro alongside High Point Scientific and official direct links, giving North American imagers transparent pricing and stock visibility.",
                    )}
                  </li>
                  <li>
                    <strong className="text-foreground">{t("detail.region.UK")}:</strong>{" "}
                    {tr(
                      translator,
                      "compliance.disclosure.ukDesc",
                      "Prioritizes UK-fulfilled channels to prevent unexpected cross-border EU import VAT on shipments above £135.",
                    )}
                  </li>
                  <li>
                    <strong className="text-foreground">{t("detail.region.JP")}:</strong>{" "}
                    {tr(
                      translator,
                      "compliance.disclosure.jpDesc",
                      "Prioritizes Amazon JP and official direct storefronts while excluding inflated cross-border marketplace listings.",
                    )}
                  </li>
                  <li>
                    <strong className="text-foreground">
                      {tr(
                        translator,
                        "compliance.disclosure.legacyTitle",
                        "Archived Manufacturers (Orion / Meade / Coronado):",
                      )}
                    </strong>{" "}
                    {tr(
                      translator,
                      "compliance.disclosure.legacyDesc",
                      "Bankrupt, closed, and discontinued legacy models never display affiliate purchase buttons; pages remain published solely for mechanical compatibility and active replacement lookup.",
                    )}
                  </li>
                </ul>
              </CardContent>
            </Card>

            <Card variant="subtle">
              <CardHeader>
                <CardTitle>
                  {tr(
                    translator,
                    "compliance.disclosure.cleanBoundaryTitle",
                    "Zero-Affiliate Community Workbench Boundary",
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm leading-6 text-muted-foreground">
                <p>
                  {tr(
                    translator,
                    "compliance.disclosure.cleanBoundaryDesc",
                    `Both interactive engineering tools—${t("nav.fovSimulator")} and ${t("nav.rigBuilder")}—along with ${t("nav.data")} remain strictly free of ads, pop-ups, and affiliate purchase buttons so they can be shared neutrally in astronomy forums and user groups.`,
                    {
                      fovSimulator: t("nav.fovSimulator"),
                      rigBuilder: t("nav.rigBuilder"),
                      openData: t("nav.data"),
                    },
                  )}
                </p>
              </CardContent>
            </Card>
          </div>
        )}

        {kind === "disclaimer" && (
          <div className="flex flex-col gap-5">
            <Card className="border-dashed border-status-caution-stroke">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <AlertTriangleIcon className="size-4 text-status-caution-fg" aria-hidden="true" />
                  <span>
                    {tr(translator, "compliance.disclaimer.mountTitle", "Mount Payload & Tripod Tip-Over Safety")}
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-3 text-sm leading-6 text-foreground">
                <p>{t("legal.disclaimerSummary")}</p>
                <p className="text-muted-foreground">
                  {tr(
                    translator,
                    "compliance.disclaimer.mountBody",
                    "German equatorial worm mount photographic rules (50% safe / 60% caution / 65% overload) and strain-wave harmonic limits (counterweight-free vs. counterweight-assisted ratings) are engineering guidelines calculated from catalog specifications. Long optical tubes increase wind torque and moment arm; unbalanced harmonic setups on lightweight tripods carry tip-over risk. Always test balance, dovetail clamping bolts, cable snag clearance, and tripod ballast before slewing.",
                  )}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>
                  {tr(
                    translator,
                    "compliance.disclaimer.opticalTitle",
                    "Optical Backfocus, Filter Offsets & Mechanical Threads",
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-3 text-sm leading-6 text-muted-foreground">
                <p>
                  {tr(
                    translator,
                    "compliance.disclaimer.opticalP1",
                    "Calculated backfocus targets, +t/3 filter glass offsets, and minimum-part spacer stacks depend on nominal factory tolerances. Always inspect corner stars under real sky conditions and adjust with fine 0.1–0.5 mm shims when needed.",
                  )}
                </p>
                <p>
                  {tr(
                    translator,
                    "compliance.disclaimer.opticalP2",
                    'Never force aluminum threads if resistance is felt within the first half-turn. Verify diameter and pitch carefully—especially M42×0.75 (T2) versus vintage M42×1.0, M68×1.0, and 2"-24 TPI SCT rear cells.',
                  )}
                </p>
              </CardContent>
            </Card>
          </div>
        )}

        {kind === "privacy" && (
          <div className="flex flex-col gap-5">
            <Card>
              <CardHeader>
                <CardTitle>
                  {tr(translator, "compliance.privacy.clientTitle", "Client-Side Computation & Minimal Storage")}
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-3 text-sm leading-6 text-foreground">
                <p>{t("legal.privacySummary")}</p>
                <p className="text-muted-foreground">
                  {tr(
                    translator,
                    "compliance.privacy.clientBody",
                    `${site.siteName} is served as a pure static site. Your FOV overlays, custom rig configurations, and comparison selections execute locally inside your browser without transmitting rig data to an application database.`,
                    { siteName: site.siteName },
                  )}
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <Badge variant="outline" className="font-mono">
                    localStorage: theme
                  </Badge>
                  <Badge variant="outline" className="font-mono">
                    localStorage: unitSystem
                  </Badge>
                  <Badge variant="outline" className="font-mono">
                    localStorage: region
                  </Badge>
                </div>
              </CardContent>
            </Card>

            <Card variant="subtle">
              <CardHeader>
                <CardTitle>
                  {tr(
                    translator,
                    "compliance.privacy.outboundTitle",
                    "Outbound Retailer & Official Manufacturer Links",
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm leading-6 text-muted-foreground">
                <p>
                  {tr(
                    translator,
                    "compliance.privacy.outboundPrefix",
                    "Clicking an outbound official specification URL or regional retailer link transfers you to that external site, where the destination operator's privacy and cookie policies apply. See our",
                  )}{" "}
                  <Link href={localizePath(locale, "/disclosure")} className="font-semibold text-brand hover:underline">
                    {t("nav.disclosure")}
                  </Link>{" "}
                  {tr(translator, "compliance.privacy.outboundSuffix", "for full partner details.")}
                </p>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
