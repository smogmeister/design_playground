import { Center } from "@astryxdesign/core/Center";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import type { EditorProps } from "../editor";
import { PreviewFrame } from "../preview-frame";
import { fullName, previewState } from "../store";

/** The selected preview, large. */
export function FocusView({ state }: EditorProps) {
  const { previews, selected, zoom } = state.workspace;
  const preview = previews[selected];
  const shown = preview && previewState(state, preview);
  if (!shown) return <NoComponents />;
  return (
    <PreviewFrame
      title={`${fullName(state, shown.component)} preview`}
      state={shown}
      zoom={zoom}
    />
  );
}

export function NoComponents() {
  return (
    <Center height="100%">
      <EmptyState title="No components yet" description="Ask Claude Code to add one. It appears here by itself." />
    </Center>
  );
}
