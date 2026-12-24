"use client";

import * as React from "react";
import { CheckIcon, ShareIcon } from "lucide-react";

export interface ShareCopyButtonProps {
  readonly shareLabel: string;
  readonly copiedLabel: string;
}

export function ShareCopyButton({ shareLabel, copiedLabel }: ShareCopyButtonProps) {
  const [copied, setCopied] = React.useState(false);

  const handleCopy = React.useCallback(async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
  }, []);

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-muted"
    >
      {copied ? (
        <CheckIcon className="size-4" aria-hidden="true" />
      ) : (
        <ShareIcon className="size-4" aria-hidden="true" />
      )}
      <span className="underline underline-offset-2">{copied ? copiedLabel : shareLabel}</span>
    </button>
  );
}
