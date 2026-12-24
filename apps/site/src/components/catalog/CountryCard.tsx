import Link from "next/link";
import type { CatalogItem } from "@/lib/types";
import { ImageStrip } from "./ImageStrip";

export interface CountryCardProps {
  readonly name: string;
  readonly href: string;
  readonly subtitle: string;
  readonly showcase: readonly CatalogItem[];
}

/**
 * Country origin card faithfully ported from wiki-tpl:
 * 3-up real product ImageStrip (aspect-[9/4]), country name, and single muted metadata line.
 */
export function CountryCard({ name, href, subtitle, showcase }: CountryCardProps) {
  return (
    <article className="group relative min-w-0">
      <ImageStrip items={showcase} />
      <h3 className="mt-3 truncate text-[15px] leading-5 font-medium text-foreground">
        <Link href={href} className="after:absolute after:inset-0 after:rounded-xl">
          {name}
        </Link>
      </h3>
      <p className="truncate text-sm leading-5 text-muted-foreground">{subtitle}</p>
    </article>
  );
}
