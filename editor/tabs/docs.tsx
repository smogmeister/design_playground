import { EmptyState } from "@astryxdesign/core/EmptyState";
import type { ComponentSource, EditorProps } from "../editor";

/** `component` is the selected preview's, and `source` what page.tsx read from its folder. */
export type AboutProps = { state: EditorProps["state"]; component?: string; source?: ComponentSource };

// Placeholder, built in step 8.
export function DocsTab(_: AboutProps) {
  return <EmptyState isCompact title="Docs are not built yet" />;
}
