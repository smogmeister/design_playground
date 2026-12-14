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
  // The labels keep the colours of the product they show.
  ownColors: [["#003513", "#e7efe6"]],
} satisfies ComponentSettings;
