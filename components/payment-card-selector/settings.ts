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
    ["foreground", "surface"],
    ["muted", "surface"],
    ["foreground", "background"],
    ["muted", "background"],
    // The selected radio: an on-accent centre inside an accent ring. No text sits on it.
    ["on-accent", "accent"],
  ],
} satisfies ComponentSettings;
