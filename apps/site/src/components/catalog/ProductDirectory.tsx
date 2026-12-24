import Link from "next/link";
import { roundTo } from "@astrogear/catalog";
import { formatFocalRatio } from "@/lib/format";
import { getGearPath } from "@/lib/data";
import type { CatalogItem, Locale } from "@/lib/types";
import { DirectoryTabs, type DirectoryPanel } from "./DirectoryTabs";

export interface ProductDirectoryGroup {
  readonly id: string;
  readonly label: string;
  readonly items: readonly CatalogItem[];
}

export interface ProductDirectoryProps {
  readonly title: string;
  readonly showMoreLabel: string;
  readonly locale: Locale;
  readonly groups: readonly ProductDirectoryGroup[];
  readonly enumLabels: Readonly<Record<string, string>>;
}

function itemDirectorySubline(item: CatalogItem, enumLabels: Readonly<Record<string, string>>): string {
  switch (item.category) {
    case "smart_telescope":
      return `${String(roundTo(item.specs.apertureMm, 0))} mm · ${formatFocalRatio(item.specs.focalRatio)}`;
    case "ota":
      return `${String(roundTo(item.specs.apertureMm, 0))} mm · ${String(roundTo(item.specs.focalLengthMm, 0))} mm`;
    case "mount": {
      const payload =
        item.specs.driveType === "harmonic"
          ? (item.specs.harmonicWithCwKg ?? item.specs.harmonicNoCwKg ?? 0)
          : (item.specs.ratedPayloadKg ?? 0);
      const drive = enumLabels[`driveType.${item.specs.driveType}`] ?? item.specs.driveType;
      return `${roundTo(payload, 1)} kg · ${drive}`;
    }
    case "camera":
      return `${item.specs.sensorName} · ${roundTo(item.specs.pixelSizeUm, 2)} μm`;
    case "optical_accessory":
      return `${roundTo(item.specs.opticalLengthMm, 1)} mm · ${enumLabels[`accessoryType.${item.specs.accessoryType}`] ?? item.specs.accessoryType}`;
    case "filter":
      return `${roundTo(item.specs.thicknessMm, 1)} mm · ${enumLabels[`filterType.${item.specs.filterType}`] ?? item.specs.filterType}`;
  }
}

/**
 * 6-column SEO directory index at the bottom of the homepage (ported from wiki-tpl).
 */
export function ProductDirectory({ title, showMoreLabel, locale, groups, enumLabels }: ProductDirectoryProps) {
  const nonEmpty = groups.filter((g) => g.items.length > 0);
  if (nonEmpty.length === 0) return null;

  const panels: DirectoryPanel[] = nonEmpty.map((group) => ({
    id: group.id,
    label: group.label,
    count: group.items.length,
    items: group.items.map((item) => (
      <li key={item.slug}>
        <Link href={getGearPath(item, locale)}>
          <span>{item.name}</span>
          <span>{itemDirectorySubline(item, enumLabels)}</span>
        </Link>
      </li>
    )),
  }));

  return (
    <section aria-labelledby="product-directory-heading" className="w-full pt-2">
      <h2
        id="product-directory-heading"
        className="mb-2 text-xl leading-7 font-semibold tracking-[-0.01em] text-foreground md:text-[22px]"
      >
        {title}
      </h2>
      <DirectoryTabs panels={panels} showMore={showMoreLabel} />
    </section>
  );
}
