import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import type { EditorProps } from "./editor";

type Props = EditorProps & { isOpen: boolean; onOpenChange: (isOpen: boolean) => void };

// Placeholder, built in step 11.
export function StylesModal({ isOpen, onOpenChange }: Props) {
  return (
    <Dialog isOpen={isOpen} onOpenChange={onOpenChange}>
      <DialogHeader title="Styles" onOpenChange={onOpenChange} />
      <EmptyState isCompact title="The style editor is not built yet" />
    </Dialog>
  );
}
