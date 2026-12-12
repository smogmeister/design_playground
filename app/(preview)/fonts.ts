import { Hanken_Grotesk, Source_Serif_4 } from "next/font/google";
import type { FontId } from "../../lib/schema";

// Not preloaded, because a style uses one or two of these. The fallbacks come from lib/schema.ts.
const hankenGrotesk = Hanken_Grotesk({ variable: "--pg-face-hanken-grotesk", preload: false, adjustFontFallback: false });
const sourceSerif4 = Source_Serif_4({ variable: "--pg-face-source-serif-4", preload: false, adjustFontFallback: false });

const faces = {
  "hanken-grotesk": hankenGrotesk.variable,
  "source-serif-4": sourceSerif4.variable,
} satisfies Record<Exclude<FontId, "system">, string>;

/** Classes for <html> that make every font available to the styles. */
export const fontClasses = Object.values(faces).join(" ");
