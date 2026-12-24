import type { CatalogItem } from "@/lib/types";
import { ProductTile } from "./ProductTile";

export interface ImageStripProps {
  readonly items: readonly CatalogItem[];
  readonly sizes?: string | undefined;
}

/**
 * Three-up product image strip aligned with wiki-tpl (aspect-[9/4], 2px gap, 12px outer radius).
 */
export function ImageStrip({ items, sizes = "(min-width: 1024px) 120px, 30vw" }: ImageStripProps) {
  const shown = items.slice(0, 3);
  if (shown.length === 0) {
    return <div className="aspect-[9/4] rounded-xl bg-secondary" />;
  }

  return (
    <div
      className="grid aspect-[9/4] overflow-hidden rounded-xl border border-border/70 bg-border"
      style={{ gridTemplateColumns: `repeat(${String(shown.length)}, minmax(0, 1fr))`, gap: "2px" }}
    >
      {shown.map((item) => (
        <ProductTile
          key={item.slug}
          image={item.image}
          fallbackCategory={item.category}
          alt=""
          sizes={sizes}
          fit={shown.length === 1 ? "contain" : "card"}
          className="h-full"
          imageClassName="transition-transform duration-300 ease-out motion-safe:group-hover:scale-[1.04]"
        />
      ))}
    </div>
  );
}
