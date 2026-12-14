import {
  Anybody,
  Bagel_Fat_One,
  Bowlby_One_SC,
  Bricolage_Grotesque,
  Gabarito,
  Hanken_Grotesk,
  Instrument_Sans,
  Manrope,
  Plus_Jakarta_Sans,
  Shrikhand,
  Sofia_Sans,
  Source_Serif_4,
} from "next/font/google";
import localFont from "next/font/local";
import type { FontId } from "../../lib/schema";

// Not preloaded, because a style uses one or two of these. The fallbacks come from lib/schema.ts.
const hankenGrotesk = Hanken_Grotesk({ variable: "--pg-face-hanken-grotesk", preload: false, adjustFontFallback: false });
const sourceSerif4 = Source_Serif_4({ variable: "--pg-face-source-serif-4", preload: false, adjustFontFallback: false });
const plusJakartaSans = Plus_Jakarta_Sans({ variable: "--pg-face-plus-jakarta-sans", preload: false, adjustFontFallback: false });
// Not on Google. It only comes in bold.
const zodiak = localFont({ src: "./zodiak-700.woff2", weight: "700", variable: "--pg-face-zodiak", preload: false, adjustFontFallback: false });

const faces = {
  "hanken-grotesk": hankenGrotesk.variable,
  "source-serif-4": sourceSerif4.variable,
  "plus-jakarta-sans": plusJakartaSans.variable,
  zodiak: zodiak.variable,
} satisfies Record<Exclude<FontId, "system">, string>;

// Only for components with `ownColors`, which name the variable themselves. Styles can't pick these.
const instrumentSans = Instrument_Sans({ variable: "--pg-face-instrument-sans", preload: false, adjustFontFallback: false });
const bricolageGrotesque = Bricolage_Grotesque({
  variable: "--pg-face-bricolage-grotesque",
  axes: ["opsz", "wdth"],
  preload: false,
  adjustFontFallback: false,
});
const gabarito = Gabarito({ variable: "--pg-face-gabarito", preload: false, adjustFontFallback: false });
const manrope = Manrope({ variable: "--pg-face-manrope", preload: false, adjustFontFallback: false });
const bowlbyOneSC = Bowlby_One_SC({ weight: "400", variable: "--pg-face-bowlby-one-sc", preload: false, adjustFontFallback: false });
const sofiaSans = Sofia_Sans({ variable: "--pg-face-sofia-sans", preload: false, adjustFontFallback: false });
const bagelFatOne = Bagel_Fat_One({ weight: "400", variable: "--pg-face-bagel-fat-one", preload: false, adjustFontFallback: false });
const anybody = Anybody({ variable: "--pg-face-anybody", axes: ["wdth"], preload: false, adjustFontFallback: false });
const shrikhand = Shrikhand({ weight: "400", variable: "--pg-face-shrikhand", preload: false, adjustFontFallback: false });

const ownFaces = [
  instrumentSans,
  bricolageGrotesque,
  gabarito,
  manrope,
  bowlbyOneSC,
  sofiaSans,
  bagelFatOne,
  anybody,
  shrikhand,
].map((font) => font.variable);

/** Classes for <html> that make every font available. The browser only fetches the ones that are used. */
export const fontClasses = [...Object.values(faces), ...ownFaces].join(" ");
