import type { ComponentSettings } from "../../lib/schema";

export default {
  group: "molecule",
  variants: ["default"],
  settings: {},
  states: ["default"],
  pairs: [
    ["foreground", "background"],
    ["muted", "background"],
  ],
  // The prompt field keeps the colours of the product it shows.
  ownColors: [["#545454", "#fcfcf9"]],
} satisfies ComponentSettings;
