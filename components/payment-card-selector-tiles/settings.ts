import type { ComponentSettings } from "../../lib/schema";

export default {
  group: "molecule",
  variants: ["default"],
  settings: {
    cards: { section: "content", type: "number", min: 1, max: 4, step: 1, default: 3 },
    expiredCard: { section: "content", type: "toggle", default: false },
    addCard: { section: "content", type: "toggle", default: true },
    title: { section: "content", type: "text", default: "Payment method" },
    buttonLabel: { section: "content", type: "text", default: "Pay €48.00" },
  },
  states: ["default", "paying"],
  pairs: [
    // The tiles sit on the page, and their text on surface.
    ["foreground", "surface"],
    ["muted", "surface"],
    ["foreground", "background"],
  ],
} satisfies ComponentSettings;
