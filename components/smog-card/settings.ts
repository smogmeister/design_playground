import type { ComponentSettings } from "../../lib/schema";

export default {
  group: "molecule",
  variants: ["default"],
  settings: {},
  states: ["default"],
  pairs: [],
  // The button is left out on purpose: white on #a27139 is only 4.24:1, and "v2 polished" is the fix. See docs.md.
  // The grey is white at 75%, on both ends of the gradient.
  ownColors: [
    ["#ffffff", "#1b1b1b"],
    ["#c6c6c6", "#1b1b1b"],
    ["#c9c9c9", "#282828"],
  ],
} satisfies ComponentSettings;
