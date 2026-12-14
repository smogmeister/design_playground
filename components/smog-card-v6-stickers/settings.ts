import type { ComponentSettings } from "../../lib/schema";

export default {
  group: "molecule",
  variants: ["default"],
  settings: {},
  states: ["default", "reacting"],
  pairs: [],
  ownColors: [
    ["#1b1813", "#f5f0e7"],
    ["#1b1813", "#cae649"],
    ["#fefdfb", "#1b1813"],
    ["#fefdfb", "#d3036a"],
    ["#fefdfb", "#b30057"],
  ],
} satisfies ComponentSettings;
