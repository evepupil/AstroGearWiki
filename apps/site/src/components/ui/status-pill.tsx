import * as React from "react";
import { AlertTriangleIcon, ArchiveIcon, CheckCircle2Icon, InfoIcon, WrenchIcon, XCircleIcon } from "lucide-react";

import { cn } from "./cn";

export type OpticalStatusTone = "safe" | "caution" | "adapter" | "danger" | "legacy";

export interface StatusPillProps extends React.ComponentProps<"span"> {
  readonly tone: OpticalStatusTone;
  readonly iconVariant?: "default" | "info" | undefined;
  readonly size?: "sm" | "md" | undefined;
}

const TONE_CLASSES: Record<OpticalStatusTone, string> = {
  safe: "border-solid border-status-safe-stroke bg-status-safe-bg text-status-safe-fg",
  caution: "border-dashed border-status-caution-stroke bg-status-caution-bg text-status-caution-fg",
  adapter: "border-dotted border-status-adapter-stroke bg-status-adapter-bg text-status-adapter-fg",
  danger: "border-solid border-status-danger-stroke bg-status-danger-bg text-status-danger-fg font-semibold",
  legacy: "border-dashed border-status-legacy-stroke bg-status-legacy-bg text-status-legacy-fg",
};

function renderToneIcon(tone: OpticalStatusTone, iconVariant: "default" | "info"): React.ReactNode {
  const iconClass = "size-3.5 shrink-0";
  switch (tone) {
    case "safe":
      return <CheckCircle2Icon className={iconClass} aria-hidden="true" />;
    case "caution":
      return <AlertTriangleIcon className={iconClass} aria-hidden="true" />;
    case "adapter":
      return iconVariant === "info" ? (
        <InfoIcon className={iconClass} aria-hidden="true" />
      ) : (
        <WrenchIcon className={iconClass} aria-hidden="true" />
      );
    case "danger":
      return <XCircleIcon className={iconClass} aria-hidden="true" />;
    case "legacy":
      return <ArchiveIcon className={iconClass} aria-hidden="true" />;
  }
}

function StatusPill({ tone, iconVariant = "default", size = "md", className, children, ...props }: StatusPillProps) {
  return (
    <span
      data-slot="status-pill"
      data-tone={tone}
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full border font-medium whitespace-nowrap select-none",
        size === "sm"
          ? "px-2 py-0.5 text-[var(--text-2xs)] leading-[var(--leading-2xs)]"
          : "px-2.5 py-0.5 text-xs leading-4",
        TONE_CLASSES[tone],
        className,
      )}
      {...props}
    >
      {renderToneIcon(tone, iconVariant)}
      <span>{children}</span>
    </span>
  );
}

export { StatusPill };
