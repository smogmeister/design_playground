import type { ComponentSettings } from "../../lib/schema";

export default {
  group: "molecule",
  variants: ["default"],
  settings: {
    title: { section: "content", type: "text", default: "Project name" },
    description: { section: "content", type: "text", default: "One or two lines about the project and your part in it." },
  },
  states: ["default"],
  pairs: [
    ["foreground", "background"],
    ["muted", "background"],
    // The empty panel uses surface. No text sits on it.
    ["foreground", "surface"],
  ],
} satisfies ComponentSettings;
