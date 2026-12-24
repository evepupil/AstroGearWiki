import type { CSSProperties } from "react";
import { cn } from "@/components/ui";
import type { EquipmentCategory, ProductImageMeta } from "@/lib/types";

export interface ProductTileProps {
  readonly image?: ProductImageMeta | null | undefined;
  readonly alt: string;
  readonly sizes?: string | undefined;
  readonly priority?: boolean | undefined;
  /** card: square product card (opaque photos cover, transparent pad 8%); contain: centered full image with 8% pad */
  readonly fit?: "card" | "contain" | undefined;
  readonly fallbackCategory?: EquipmentCategory | undefined;
  readonly className?: string | undefined;
  readonly imageClassName?: string | undefined;
}

function MinimalCategorySilhouette({ category }: { readonly category: EquipmentCategory }) {
  switch (category) {
    case "smart_telescope":
      return (
        <svg viewBox="0 0 120 120" fill="none" stroke="currentColor" strokeWidth="1.5" className="size-16 opacity-30">
          <path d="M46 92 L36 108 M60 94 L60 110 M74 92 L84 108" strokeLinecap="round" />
          <rect x="42" y="84" width="36" height="8" rx="3" />
          <rect x="44" y="42" width="10" height="42" rx="2" />
          <g transform="rotate(-22 65 54)">
            <rect x="50" y="40" width="36" height="22" rx="4" />
            <ellipse cx="86" cy="51" rx="3" ry="9" />
          </g>
        </svg>
      );
    case "ota":
      return (
        <svg viewBox="0 0 120 120" fill="none" stroke="currentColor" strokeWidth="1.5" className="size-16 opacity-30">
          <rect x="64" y="42" width="36" height="32" rx="3" />
          <rect x="30" y="46" width="34" height="24" rx="2" />
          <rect x="18" y="51" width="12" height="14" rx="1.5" />
          <rect x="38" y="74" width="38" height="6" rx="1.5" />
        </svg>
      );
    case "mount":
      return (
        <svg viewBox="0 0 120 120" fill="none" stroke="currentColor" strokeWidth="1.5" className="size-16 opacity-30">
          <rect x="44" y="88" width="32" height="8" rx="2" />
          <path d="M48 96 L38 110 M72 96 L82 110" strokeLinecap="round" />
          <path d="M48 88 L52 68 L68 68 L72 88 Z" />
          <g transform="rotate(-32 60 58)">
            <rect x="44" y="48" width="34" height="18" rx="5" />
            <rect x="52" y="34" width="28" height="10" rx="2" />
          </g>
        </svg>
      );
    case "camera":
      return (
        <svg viewBox="0 0 120 120" fill="none" stroke="currentColor" strokeWidth="1.5" className="size-16 opacity-30">
          <rect x="28" y="38" width="52" height="44" rx="8" />
          <rect x="80" y="44" width="10" height="32" rx="2" />
          <rect x="90" y="50" width="8" height="20" rx="1.5" />
          <line x1="42" y1="38" x2="42" y2="82" strokeOpacity="0.6" />
          <line x1="50" y1="38" x2="50" y2="82" strokeOpacity="0.6" />
        </svg>
      );
    case "filter":
      return (
        <svg viewBox="0 0 120 120" fill="none" stroke="currentColor" strokeWidth="1.5" className="size-16 opacity-30">
          <circle cx="60" cy="60" r="32" />
          <circle cx="60" cy="60" r="24" strokeDasharray="3 3" />
          <circle cx="60" cy="60" r="18" />
        </svg>
      );
    case "optical_accessory":
    default:
      return (
        <svg viewBox="0 0 120 120" fill="none" stroke="currentColor" strokeWidth="1.5" className="size-16 opacity-30">
          <rect x="24" y="46" width="12" height="28" rx="2" />
          <rect x="36" y="38" width="48" height="44" rx="3" />
          <rect x="84" y="48" width="12" height="24" rx="2" />
        </svg>
      );
  }
}

/**
 * Product image tile aligned with wiki-tpl.
 * - Light mode: uses the photo's sampled background (`--tile-bg`) when opaque, or `--tile` (#ffffff).
 * - Dark mode: `.product-tile-surface` enforces `--tile` (#ececec) + `dark:mix-blend-multiply` so white studio photos blend smoothly.
 * - Red Night mode: `.product-tile-surface` enforces `--tile` (#240808) and `data-slot="equipment-image"` applies red-dimmed filter.
 */
export function ProductTile({
  image,
  alt,
  priority = false,
  fit = "card",
  fallbackCategory = "ota",
  className,
  imageClassName,
}: ProductTileProps) {
  const style = image?.background ? ({ "--tile-bg": image.background } as CSSProperties) : undefined;

  return (
    <div
      data-slot="equipment-image"
      className={cn(
        "product-tile-surface relative flex items-center justify-center overflow-hidden bg-[var(--tile-bg,var(--tile))] text-muted-foreground",
        className,
      )}
      style={style}
    >
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element -- static export uses unoptimized WebP assets directly
        <img
          src={image.src}
          alt={alt || image.alt || ""}
          width={image.width}
          height={image.height}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          className={cn(
            "size-full dark:mix-blend-multiply",
            fit === "card" && image.opaque ? "object-cover" : "object-contain p-[8%]",
            imageClassName,
          )}
        />
      ) : (
        <MinimalCategorySilhouette category={fallbackCategory} />
      )}
    </div>
  );
}
