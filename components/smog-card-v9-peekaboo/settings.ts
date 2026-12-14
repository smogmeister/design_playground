import type { ComponentSettings } from "../../lib/schema";

export default {
  group: "molecule",
  variants: ["default"],
  settings: {},
  states: ["default", "reacting"],
  pairs: [],
  ownColors: [
    ["#3b0a30", "#ff8a3d"],
    ["#3b0a30", "#ffe9d6"],
    ["#3b0a30", "#ffd3ae"],
  ],
} satisfies ComponentSettings;
