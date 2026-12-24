export type ClassValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | readonly ClassValue[]
  | { readonly [className: string]: boolean | null | undefined };

function appendClass(value: ClassValue, out: string[]): void {
  if (!value || typeof value === "boolean") {
    return;
  }
  if (typeof value === "string" || typeof value === "number") {
    const trimmed = String(value).trim();
    if (trimmed !== "") {
      out.push(trimmed);
    }
    return;
  }
  if (Array.isArray(value)) {
    for (const entry of value) {
      appendClass(entry, out);
    }
    return;
  }
  if (typeof value === "object") {
    for (const [key, enabled] of Object.entries(value)) {
      if (enabled) {
        const trimmed = key.trim();
        if (trimmed !== "") {
          out.push(trimmed);
        }
      }
    }
  }
}

export function cn(...inputs: readonly ClassValue[]): string {
  const classes: string[] = [];
  for (const input of inputs) {
    appendClass(input, classes);
  }
  return classes.join(" ");
}
