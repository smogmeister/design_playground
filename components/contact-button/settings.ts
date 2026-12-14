import type { ComponentSettings } from "../../lib/schema";

export default {
  group: "atom",
  variants: ["linkedin", "email"],
  settings: {},
  states: ["default"],
  pairs: [
    ["foreground", "background"],
    ["foreground", "surface"],
    // The fill is accent at 20%, behind foreground text. Contrast on that tint is checked by hand.
    ["accent", "background"],
  ],
} satisfies ComponentSettings;
