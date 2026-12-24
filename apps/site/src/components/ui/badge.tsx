import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "./cn";

const badgeVariants = cva(
  "inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs leading-4 font-medium whitespace-nowrap transition-colors select-none [&_svg]:pointer-events-none [&_svg]:size-3",
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary text-primary-foreground",
        brand: "border-transparent bg-brand text-brand-foreground",
        secondary: "border-transparent bg-secondary text-secondary-foreground",
        outline: "border-input bg-card text-foreground",
        safe: "border-status-safe-stroke/50 bg-status-safe-bg text-status-safe-fg",
        caution: "border-dashed border-status-caution-stroke bg-status-caution-bg text-status-caution-fg",
        adapter: "border-status-adapter-stroke/60 bg-status-adapter-bg text-status-adapter-fg",
        danger: "border-status-danger-stroke bg-status-danger-bg text-status-danger-fg",
        legacy: "border-dashed border-status-legacy-stroke bg-status-legacy-bg text-status-legacy-fg",
      },
    },
    defaultVariants: {
      variant: "secondary",
    },
  },
);

export type BadgeProps = React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>;

function Badge({ className, variant = "secondary", ...props }: BadgeProps) {
  return (
    <span
      data-slot="badge"
      data-variant={variant ?? "secondary"}
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  );
}

export { Badge, badgeVariants };
