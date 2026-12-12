import type { ComponentSettings } from "../../lib/schema";

export default {
  name: "Button",
  group: "atom",
  variants: ["default"],
  settings: {
    size: { section: "layout", type: "select", options: ["default", "small"], default: "default" },
    emphasis: {
      section: "appearance",
      type: "select",
      options: ["primary", "outline", "ghost", "destructive"],
      default: "primary",
    },
    radius: { section: "appearance", type: "select", options: ["auto", "8px", "12px", "16px"], default: "auto" },
    label: { section: "content", type: "text", default: "Save changes" },
  },
  states: ["default", "disabled", "loading"],
  parts: {},
  pairs: [
    ["on-primary", "primary"],
    ["foreground", "background"],
    ["foreground", "surface"],
    ["error", "background"],
    ["error", "surface"],
  ],
} satisfies ComponentSettings;
