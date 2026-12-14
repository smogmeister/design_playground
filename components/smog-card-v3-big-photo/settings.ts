import type { ComponentSettings } from "../../lib/schema";

export default {
  group: "molecule",
  variants: ["default"],
  settings: {},
  states: ["default", "reacting"],
  pairs: [],
  ownColors: [
    ["#ffffff", "#1b1b1b"],
    ["#c6c6c6", "#1b1b1b"],
    ["#ffffff", "#946632"],
    ["#ffffff", "#8a5f2e"],
  ],
} satisfies ComponentSettings;
