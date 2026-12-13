import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { HStack, Layout, LayoutContent, LayoutFooter } from "@astryxdesign/core/Layout";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useEffect, useRef, useState } from "react";
import { nameSchema } from "../lib/schema";

const NAME_ERROR = "Use 1 to 60 characters";

type Props = {
  isOpen: boolean;
  title: string;
  subtitle?: string;
  submitLabel: string;
  initialName: string;
  /** Names that are already used. One of these gets a warning, but is allowed. */
  taken?: string[];
  /** Can answer later with a reason why it didn't work. That is shown, and the dialog has to stay open. */
  onSubmit: (name: string) => void | Promise<string | undefined>;
  onClose: () => void;
};

export function NameDialog({ isOpen, title, subtitle, submitLabel, initialName, taken = [], onSubmit, onClose }: Props) {
  const [text, setText] = useState(initialName);
  const [problem, setProblem] = useState<string>();
  const [isBusy, setIsBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  // Not hasAutoFocus: in development React runs effects twice, and the second time the title takes the focus.
  useEffect(() => input.current?.focus(), []);

  const typed = text.trim().toLowerCase();
  const isTaken = taken.some((name) => name.toLowerCase() === typed);

  const submit = async () => {
    if (isBusy) return;
    const name = nameSchema.safeParse(text).data;
    if (name === undefined) return setProblem(NAME_ERROR);
    setIsBusy(true);
    setProblem((await onSubmit(name)) ?? undefined);
    setIsBusy(false);
  };
  return (
    <Dialog isOpen={isOpen} purpose="form" onOpenChange={onClose}>
      <Layout
        height="auto"
        header={<DialogHeader title={title} subtitle={subtitle} onOpenChange={onClose} />}
        content={
          <LayoutContent>
            <TextInput
              label="Name"
              width="100%"
              ref={input}
              value={text}
              status={
                problem !== undefined
                  ? { type: "error", message: problem }
                  : isTaken
                    ? { type: "warning", message: "This name is already used" }
                    : undefined
              }
              onChange={(value) => {
                setText(value);
                setProblem(undefined);
              }}
              onKeyDown={(event) => {
                if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
                event.preventDefault(); // the focus goes back to the button, which would get this Enter too
                void submit();
              }}
            />
          </LayoutContent>
        }
        footer={
          <LayoutFooter>
            <HStack gap={2} hAlign="end">
              <Button label="Cancel" variant="ghost" onClick={onClose} />
              <Button label={submitLabel} variant="primary" isLoading={isBusy} onClick={() => void submit()} />
            </HStack>
          </LayoutFooter>
        }
      />
    </Dialog>
  );
}
