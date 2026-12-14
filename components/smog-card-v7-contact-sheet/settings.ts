import type { ComponentSettings } from "../../lib/schema";

export default {
  group: "molecule",
  variants: ["default"],
  settings: {},
  states: ["default", "reacting"],
  pairs: [],
  ownColors: [
    ["#4a0820", "#ffb8cd"],
    ["#ffe6ee", "#4a0820"],
    ["#ffe6ee", "#6b1233"],
  ],
} satisfies ComponentSettings;
