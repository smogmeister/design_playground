import type { ComponentSettings } from "../../lib/schema";

export default {
  group: "molecule",
  variants: ["default"],
  settings: {},
  states: ["default", "reacting"],
  pairs: [],
  ownColors: [
    ["#fdfcf8", "#075930"],
    ["#d1e4d4", "#075930"],
    ["#fdfcf8", "#004523"],
    ["#d1e4d4", "#004523"],
    ["#4a2010", "#ffb37c"],
    ["#4a2010", "#f68953"],
  ],
} satisfies ComponentSettings;
