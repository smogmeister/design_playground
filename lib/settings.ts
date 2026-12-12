// import.meta.glob only works inside Next, so tests and scripts can't import this file.
import type { Components, ComponentSettings } from "./schema";

const modules = import.meta.glob<ComponentSettings>("../components/*/settings.ts", { eager: true, import: "default" });

/** Every component's settings, by folder name. */
export const components: Components = Object.fromEntries(
  Object.entries(modules).map(([path, settings]) => [path.split("/").at(-2)!, settings]),
);
