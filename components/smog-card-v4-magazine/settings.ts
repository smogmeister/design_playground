import type { ComponentSettings } from "../../lib/schema";

export default {
  group: "molecule",
  variants: ["default"],
  settings: {},
  states: ["default", "reacting"],
  pairs: [],
  ownColors: [
    ["#0c0d12", "#f7f5f0"],
    ["#615d57", "#f7f5f0"],
    ["#f7f5f0", "#0c0d12"],
    ["#f7f5f0", "#2a2b31"],
  ],
} satisfies ComponentSettings;
