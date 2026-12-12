import { Center } from "@astryxdesign/core/Center";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import type { EditorProps } from "../editor";

// Placeholder, built in step 14.
export function CompareView(_: EditorProps) {
  return (
    <Center height="100%">
      <EmptyState title="Compare is not built yet" description="Use Focus for now." />
    </Center>
  );
}
