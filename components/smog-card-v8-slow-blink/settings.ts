import type { ComponentSettings } from "../../lib/schema";

export default {
  group: "molecule",
  variants: ["default"],
  settings: {},
  states: ["default", "reacting"],
  pairs: [],
  ownColors: [
    ["#eef1ff", "#1f35d6"],
    ["#141a5c", "#f3e64a"],
    ["#141a5c", "#ffd21f"],
  ],
} satisfies ComponentSettings;
