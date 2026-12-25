"use client";

import {
  isVerificationStale,
  type ConfidenceLevel,
  type FieldProvenance,
  type Provenance,
  type SourceType,
} from "@astrogear/catalog/runtime";
import { AlertTriangleIcon, ExternalLinkIcon, FileTextIcon, ShieldCheckIcon } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
  StatusPill,
  cn,
  type OpticalStatusTone,
} from "@/components/ui";

export interface ProvenanceBadgeLabels {
  readonly heading: string;
  readonly sourceLabel: string;
  readonly officialSource: string;
  readonly lastVerified: string;
  readonly staleWarning: string;
  readonly sourceTypes: Readonly<Record<SourceType, string>>;
  readonly confidenceLabels: Readonly<Record<ConfidenceLevel, string>>;
}

export interface ProvenanceBadgeProps {
  readonly provenance: Provenance;
  readonly fieldProvenance?: FieldProvenance | undefined;
  readonly labels: ProvenanceBadgeLabels;
  readonly triggerLabel?: string | undefined;
  readonly compact?: boolean | undefined;
  readonly className?: string | undefined;
}

const CONFIDENCE_TONE: Readonly<Record<ConfidenceLevel, OpticalStatusTone>> = {
  high: "safe",
  medium: "caution",
  low: "danger",
};

function formatIsoDate(value: string): string {
  const idx = value.indexOf("T");
  return idx > 0 ? value.slice(0, idx) : value;
}

export function ProvenanceBadge({
  provenance,
  fieldProvenance,
  labels,
  triggerLabel,
  compact = false,
  className,
}: ProvenanceBadgeProps) {
  const sourceUrl = fieldProvenance?.sourceUrl ?? provenance.sourceUrl;
  const sourceType = fieldProvenance?.sourceType ?? provenance.sourceType;
  const verifiedAt = fieldProvenance?.verifiedAt ?? provenance.verifiedAt;
  const note = fieldProvenance?.note ?? provenance.notes;
  const stale = isVerificationStale(verifiedAt);
  const formattedDate = formatIsoDate(verifiedAt);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={triggerLabel ?? `${labels.heading}: ${labels.sourceTypes[sourceType]} (${formattedDate})`}
          className={cn(
            "inline-flex shrink-0 items-center justify-center gap-1 rounded-full border border-border bg-secondary text-muted-foreground transition-colors hover:border-primary hover:bg-primary hover:text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
            compact ? "size-5" : "h-6 px-2 text-xs leading-4 font-medium",
            className,
          )}
        >
          {sourceType === "official_pdf" ? (
            <FileTextIcon className="size-3 shrink-0" aria-hidden="true" />
          ) : (
            <ShieldCheckIcon className="size-3 shrink-0" aria-hidden="true" />
          )}
          {!compact ? <span className="tabular-nums">{formattedDate}</span> : null}
        </button>
      </PopoverTrigger>

      <PopoverContent align="end" className="w-72">
        <PopoverHeader className="gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <PopoverTitle className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              {labels.heading}
            </PopoverTitle>
            <StatusPill tone={CONFIDENCE_TONE[provenance.confidence]} size="sm">
              {labels.confidenceLabels[provenance.confidence]}
            </StatusPill>
          </div>
          <PopoverDescription className="text-foreground">{labels.sourceTypes[sourceType]}</PopoverDescription>
        </PopoverHeader>

        <div className="flex flex-col gap-2 border-t border-border pt-2 text-xs leading-4">
          <div className="flex items-center justify-between gap-2 text-muted-foreground">
            <span>{labels.lastVerified}</span>
            <span className="font-mono font-medium text-foreground tabular-nums">{formattedDate}</span>
          </div>

          {stale ? (
            <div className="flex items-start gap-1.5 rounded-md border border-dashed border-status-caution-stroke bg-status-caution-bg px-2 py-1.5 text-status-caution-fg">
              <AlertTriangleIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              <span>{labels.staleWarning}</span>
            </div>
          ) : null}

          {note !== undefined && note !== "" ? <p className="text-xs leading-4 text-muted-foreground">{note}</p> : null}

          <a
            href={sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-0.5 inline-flex items-center justify-between gap-1.5 rounded-md border border-input bg-card px-2.5 py-1.5 text-xs font-medium text-brand transition-colors hover:border-brand hover:bg-secondary/60"
          >
            <span className="truncate">{labels.officialSource}</span>
            <ExternalLinkIcon className="size-3.5 shrink-0" aria-hidden="true" />
          </a>
        </div>
      </PopoverContent>
    </Popover>
  );
}
