import { cn } from "@/components/ui";
import type { BrandMark } from "@/lib/types";

export interface BrandLogoProps {
  readonly logo: BrandMark;
  readonly name: string;
  readonly className?: string | undefined;
}

/**
 * Horizontal brand logo block aligned with wiki-tpl (64px tall, 12px radius, 16px horizontal padding, max 36px logo height).
 */
export function BrandLogo({ logo, name, className }: BrandLogoProps) {
  return (
    <span
      data-slot="equipment-image"
      className={cn(
        "inline-flex h-16 max-w-60 shrink-0 items-center rounded-xl px-4 ring-1 ring-border",
        logo.tone === "light" ? "bg-tile-inverse" : "product-tile-surface bg-tile",
        className,
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- static export unoptimized brand logo */}
      <img
        src={logo.src}
        alt={`${name} logo`}
        width={logo.width}
        height={logo.height}
        loading="eager"
        decoding="async"
        className={cn("max-h-9 w-auto max-w-full object-contain", logo.tone === "dark" && "dark:mix-blend-multiply")}
      />
    </span>
  );
}
