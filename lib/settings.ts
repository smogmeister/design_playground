// import.meta.glob only works inside Next, so tests and scripts can't import this file.
import { checkComponents } from "./schema";

const modules = import.meta.glob<unknown>("../components/*/settings.ts", { eager: true, import: "default" });

/** Every component's settings, by folder name, and the components that can't be used. */
export const { components, broken: brokenComponents } = checkComponents(
  Object.fromEntries(Object.entries(modules).map(([path, settings]) => [path.split("/").at(-2)!, settings])),
);
