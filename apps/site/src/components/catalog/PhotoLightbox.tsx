"use client";

import * as React from "react";
import { Maximize2Icon } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui";
import type { EquipmentCategory, ProductImageMeta } from "@/lib/types";
import { ProductTile } from "./ProductTile";

export interface PhotoLightboxProps {
  readonly image?: ProductImageMeta | null | undefined;
  readonly alt: string;
  readonly fallbackCategory: EquipmentCategory;
  readonly viewPhotoLabel: string;
  readonly closeLabel: string;
}

/**
 * Wide centered hero product photo stage modeled after grinderwiki product-desktop.png,
 * with a crisp bottom-right "View photo" button that opens a full-screen lightbox Dialog.
 */
export function PhotoLightbox({ image, alt, fallbackCategory, viewPhotoLabel, closeLabel }: PhotoLightboxProps) {
  const [open, setOpen] = React.useState(false);

  return (
    <>
      <div className="relative overflow-hidden rounded-2xl border border-border/80">
        <ProductTile
          image={image}
          fallbackCategory={fallbackCategory}
          alt={alt}
          fit="contain"
          priority
          className="h-[260px] w-full sm:h-[360px] md:h-[420px]"
        />

        {image ? (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="absolute right-4 bottom-4 inline-flex items-center gap-2 rounded-lg border border-input bg-card/95 px-3.5 py-2 text-sm font-medium text-foreground shadow-sm transition-colors hover:bg-card"
          >
            <Maximize2Icon className="size-4" aria-hidden="true" />
            <span>{viewPhotoLabel}</span>
          </button>
        ) : null}
      </div>

      {image ? (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent closeLabel={closeLabel} className="max-w-4xl gap-3 rounded-2xl p-4 sm:p-6">
            <DialogTitle className="pr-8 text-base font-semibold">{alt}</DialogTitle>
            <ProductTile
              image={image}
              fallbackCategory={fallbackCategory}
              alt={alt}
              fit="contain"
              priority
              className="h-[60vh] max-h-[680px] w-full rounded-xl"
            />
          </DialogContent>
        </Dialog>
      ) : null}
    </>
  );
}
