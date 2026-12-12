import type { ComponentSettings } from "../../lib/schema";

export default {
  name: "Card",
  group: "molecule",
  variants: ["stacked", "side-by-side"],
  settings: {
    padding: { section: "layout", type: "select", options: ["24px", "32px"], default: "24px" },
    radius: { section: "appearance", type: "select", options: ["8px", "12px", "16px"], default: "16px" },
    title: { section: "content", type: "text", default: "Weekly summary" },
    text: {
      section: "content",
      type: "text",
      default: "A short email every Monday with what changed in your projects.",
    },
    buttonLabel: { section: "content", type: "text", default: "Turn on" },
  },
  states: ["default"],
  parts: { action: "button" },
  pairs: [
    ["foreground", "surface"],
    ["muted", "surface"],
  ],
} satisfies ComponentSettings;
