import { cn } from "@/components/ui";
import type { BrandMark } from "@/lib/types";

export function brandInitials(name: string): string {
  const trimmed = name.trim();
  if (trimmed === "") return "?";
  if (/^\d/.test(trimmed)) {
    return trimmed.slice(0, 2).toUpperCase();
  }
  const parts = trimmed.split(/[\s/-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]?.[0] ?? ""}${parts[1]?.[0] ?? ""}`.toUpperCase();
  }
  return trimmed.slice(0, 2).toUpperCase();
}

export interface BrandAvatarProps {
  readonly name: string;
  readonly icon?: BrandMark | null | undefined;
  readonly className?: string | undefined;
}

/**
 * Circular brand emblem aligned with wiki-tpl.
 * Uses the brand's square icon when available (dark backdrop for light icons, tile backdrop + multiply for dark icons),
 * otherwise falls back to a crisp high-contrast monogram circle.
 */
export function BrandAvatar({ name, icon, className }: BrandAvatarProps) {
  if (icon) {
    return (
      <span
        aria-hidden="true"
        data-slot="equipment-image"
        className={cn(
          "relative block size-10 shrink-0 overflow-hidden rounded-full ring-1 ring-border",
          icon.tone === "light" ? "bg-tile-inverse" : "product-tile-surface bg-tile",
          className,
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- static export unoptimized brand icon */}
        <img
          src={icon.src}
          alt=""
          width={icon.width}
          height={icon.height}
          loading="lazy"
          decoding="async"
          className={cn("size-full object-cover", icon.tone === "dark" && "dark:mix-blend-multiply")}
        />
      </span>
    );
  }

  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid size-10 shrink-0 place-items-center rounded-full bg-foreground text-xs font-semibold tracking-tight text-background",
        className,
      )}
    >
      {brandInitials(name)}
    </span>
  );
}
