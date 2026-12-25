import Link from "next/link";
import { isLegacyOrClosed } from "@astrogear/catalog";
import { ArchiveIcon, ArrowRightIcon, InfoIcon } from "lucide-react";
import { StatusPill } from "@/components/ui";
import { getBrandPath, getGearPath } from "@/lib/data";
import type { SiteTranslator } from "@/lib/i18n";
import type { Brand, CatalogItem, Locale } from "@/lib/types";

export interface LegacyBannerProps {
  readonly item: CatalogItem;
  readonly brand?: Brand | undefined;
  readonly replacementItems: readonly CatalogItem[];
  readonly replacementBrand?: Brand | undefined;
  readonly locale: Locale;
  readonly translator: SiteTranslator;
}

export function LegacyBanner({
  item,
  brand,
  replacementItems,
  replacementBrand,
  locale,
  translator,
}: LegacyBannerProps) {
  const { t } = translator;
  const legacy =
    isLegacyOrClosed(item.lifecycleStatus) || (brand !== undefined && isLegacyOrClosed(brand.lifecycleStatus));

  if (!legacy && item.lifecycleStatus !== "discontinued") {
    return null;
  }

  const statusLabel = t(`lifecycle.${item.lifecycleStatus}`);
  const rawLegacyNotice = t("warning.legacyNotice", { status: statusLabel });
  // Prevent double parentheses if a locale template wraps {status} in parens when statusLabel already contains parens
  const cleanLegacyNotice = rawLegacyNotice.replace(/\(([^()]*\([^()]*\)[^()]*)\)/g, "$1");
  const noticeText = legacy ? cleanLegacyNotice : t("detail.discontinuedBanner");

  const brandNoteKey = brand !== undefined ? `brandNotes.${brand.slug}` : null;
  const localizedBrandNote = brandNoteKey !== null && translator.has(brandNoteKey) ? t(brandNoteKey) : brand?.notes;
  const compatibilityNote = localizedBrandNote ?? item.notes;

  return (
    <section
      aria-label={legacy ? t("detail.legacyBannerTitle") : statusLabel}
      className="flex flex-col gap-3 rounded-lg border border-dashed border-status-legacy-stroke bg-status-legacy-bg p-4 text-status-legacy-fg"
    >
      <div className="flex flex-wrap items-center gap-2">
        <StatusPill tone={legacy ? "legacy" : "caution"} size="sm">
          {statusLabel}
        </StatusPill>
        <h2 className="flex items-center gap-1.5 text-sm leading-5 font-semibold text-foreground">
          {legacy ? (
            <ArchiveIcon className="size-4 shrink-0 text-status-legacy-fg" aria-hidden="true" />
          ) : (
            <InfoIcon className="size-4 shrink-0 text-status-caution-fg" aria-hidden="true" />
          )}
          <span>{legacy ? t("detail.legacyBannerTitle") : statusLabel}</span>
        </h2>
      </div>

      <p className="text-sm leading-5 text-foreground/90">{noticeText}</p>

      {legacy && compatibilityNote !== undefined && compatibilityNote !== "" ? (
        <p className="text-xs leading-5 text-muted-foreground">{compatibilityNote}</p>
      ) : null}

      {replacementItems.length > 0 || replacementBrand !== undefined ? (
        <div className="flex flex-col gap-2 border-t border-status-legacy-stroke/35 pt-3">
          <div className="text-xs leading-4 font-semibold tracking-wide text-foreground uppercase">
            {t("detail.recommendedReplacements")}
          </div>

          <div className="flex flex-wrap gap-2">
            {replacementItems.map((replacement) => (
              <Link
                key={replacement.slug}
                href={getGearPath(replacement, locale)}
                className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-md border border-border bg-card px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:border-brand hover:text-brand"
              >
                <span className="truncate">{replacement.name}</span>
                <ArrowRightIcon className="size-3.5 shrink-0 text-brand" aria-hidden="true" />
              </Link>
            ))}

            {replacementBrand !== undefined ? (
              <Link
                href={getBrandPath(replacementBrand.slug, locale)}
                className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-md border border-input bg-card/80 px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:border-brand hover:text-brand"
              >
                <span className="truncate">{t("brand.itemsHeading", { brand: replacementBrand.name })}</span>
                <ArrowRightIcon className="size-3 shrink-0" aria-hidden="true" />
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}
