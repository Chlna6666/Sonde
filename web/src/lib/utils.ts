import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// tailwind-merge reads an unknown `text-*` as a text colour, so the custom sizes and shadows
// declared in styles/tokens.css are named here. Without this, `text-caption text-secondary`
// would silently lose its font size, and `shadow-thumb` would not replace another shadow.
const twMerge = extendTailwindMerge({
  extend: { theme: { text: ["caption"], shadow: ["tip", "thumb", "popover"] } },
});

/** Joins class names; a later class replaces an earlier one only when they set the same thing. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
