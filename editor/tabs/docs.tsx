import { EmptyState } from "@astryxdesign/core/EmptyState";
import type { EditorProps } from "../editor";

/** What page.tsx reads from a component's folder for the Docs and Specs tabs. */
export type ComponentSource = { docs: string | null; code: string; uses: string[] };
export type Sources = Record<string, ComponentSource>;

/** `component` is the selected preview's, and `source` what page.tsx read from its folder. */
export type AboutProps = { state: EditorProps["state"]; component?: string; source?: ComponentSource };

// Placeholder, built in step 8.
export function DocsTab(_: AboutProps) {
  return <EmptyState isCompact title="Docs are not built yet" />;
}
