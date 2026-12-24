"use client";

import * as React from "react";
import { Slider as SliderPrimitive } from "radix-ui";

import { cn } from "./cn";

export type SliderProps = React.ComponentProps<typeof SliderPrimitive.Root> & {
  variant?: "brand" | "default" | undefined;
};

function Slider({ className, defaultValue, value, min = 0, max = 100, variant = "brand", ...props }: SliderProps) {
  const thumbCount = React.useMemo(() => {
    if (Array.isArray(value)) {
      return Math.max(value.length, 1);
    }
    if (Array.isArray(defaultValue)) {
      return Math.max(defaultValue.length, 1);
    }
    return 1;
  }, [value, defaultValue]);

  return (
    <SliderPrimitive.Root
      data-slot="slider"
      data-variant={variant}
      {...(defaultValue !== undefined ? { defaultValue } : {})}
      {...(value !== undefined ? { value } : {})}
      min={min}
      max={max}
      className={cn(
        "relative flex w-full touch-none items-center py-2 select-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-40 data-[orientation=vertical]:h-full data-[orientation=vertical]:min-h-40 data-[orientation=vertical]:w-auto data-[orientation=vertical]:flex-col",
        className,
      )}
      {...props}
    >
      <SliderPrimitive.Track
        data-slot="slider-track"
        className="relative grow overflow-hidden rounded-full bg-input data-[orientation=horizontal]:h-1.5 data-[orientation=horizontal]:w-full data-[orientation=vertical]:h-full data-[orientation=vertical]:w-1.5"
      >
        <SliderPrimitive.Range
          data-slot="slider-range"
          className={cn(
            "absolute select-none data-[orientation=horizontal]:h-full data-[orientation=vertical]:w-full",
            variant === "brand" ? "bg-brand" : "bg-foreground",
          )}
        />
      </SliderPrimitive.Track>
      {Array.from({ length: thumbCount }, (_, index) => (
        <SliderPrimitive.Thumb
          data-slot="slider-thumb"
          key={index}
          className={cn(
            "block size-4.5 shrink-0 rounded-full shadow-pill select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-40",
            variant === "brand" ? "border-2 border-card bg-brand" : "border border-input bg-card",
          )}
        />
      ))}
    </SliderPrimitive.Root>
  );
}

export { Slider };
