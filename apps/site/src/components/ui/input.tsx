import * as React from "react";

import { cn } from "./cn";

export type InputProps = React.ComponentProps<"input">;

function Input({ className, type = "text", ...props }: InputProps) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "flex h-9 w-full min-w-0 rounded-md border border-input bg-card px-3 py-1.5 text-sm leading-5 text-foreground transition-colors outline-none placeholder:text-muted-foreground hover:not-disabled:border-[var(--input-hover)] focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:bg-secondary/60 disabled:opacity-40 aria-invalid:border-status-danger-stroke aria-invalid:ring-2 aria-invalid:ring-status-danger-stroke/25",
        type === "number" && "tabular-nums font-mono",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
