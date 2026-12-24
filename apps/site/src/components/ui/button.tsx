import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2Icon } from "lucide-react";
import { Slot } from "radix-ui";

import { cn } from "./cn";

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center rounded-md border border-transparent bg-clip-padding text-sm leading-5 font-medium whitespace-nowrap transition-[color,background-color,border-color,filter,transform] duration-150 outline-none select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring enabled:active:translate-y-px disabled:cursor-not-allowed disabled:opacity-40 aria-disabled:pointer-events-none aria-disabled:opacity-40 aria-invalid:border-status-danger-stroke aria-invalid:ring-2 aria-invalid:ring-status-danger-stroke/30 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        brand: "bg-brand text-brand-foreground enabled:hover:brightness-[0.92]",
        default: "bg-primary text-primary-foreground enabled:hover:brightness-[0.92]",
        outline:
          "border-input bg-card text-foreground enabled:hover:border-foreground enabled:hover:bg-secondary/60 aria-expanded:bg-secondary",
        secondary: "bg-secondary text-secondary-foreground enabled:hover:brightness-95 aria-expanded:bg-secondary",
        ghost: "text-foreground enabled:hover:bg-secondary aria-expanded:bg-secondary",
        destructive:
          "border-status-danger-stroke/50 bg-status-danger-bg text-status-danger-fg enabled:hover:brightness-95",
        link: "border-none bg-transparent px-0 text-brand underline-offset-4 enabled:hover:underline",
      },
      size: {
        xs: "h-7 gap-1 px-2.5 text-xs [&_svg:not([class*='size-'])]:size-3.5",
        sm: "h-8 gap-1.5 px-3 text-sm",
        default: "h-9 gap-1.5 px-3.5 text-sm",
        lg: "h-10 gap-2 px-4 text-sm",
        pill: "h-9 gap-1.5 rounded-full px-4 text-sm",
        "pill-sm": "h-8 gap-1.5 rounded-full px-3 text-xs",
        icon: "size-9",
        "icon-sm": "size-8",
        "icon-lg": "size-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export type ButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean | undefined;
    loading?: boolean | undefined;
  };

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  loading = false,
  disabled,
  children,
  type = "button",
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot.Root : "button";
  const isDisabled = Boolean(disabled) || Boolean(loading);

  return (
    <Comp
      data-slot="button"
      data-variant={variant ?? "default"}
      data-size={size ?? "default"}
      data-loading={loading ? "" : undefined}
      aria-busy={loading || undefined}
      {...(!asChild ? { type } : {})}
      {...(!asChild && isDisabled ? { disabled: true } : {})}
      {...(asChild && isDisabled ? { "aria-disabled": true } : {})}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    >
      {!asChild && loading ? (
        <>
          <Loader2Icon className="size-3.5 animate-spin" aria-hidden="true" />
          <span>{children}</span>
        </>
      ) : (
        children
      )}
    </Comp>
  );
}

export { Button, buttonVariants };
