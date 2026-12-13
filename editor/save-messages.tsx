import { Banner, type BannerProps } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { useEntryAnimation } from "@astryxdesign/core/hooks";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { useRef } from "react";
import type { Message, Saves } from "./autosave";

/** Sits under the toolbar. Each message stays until its problem is gone, or until you dismiss a notice. */
export function SaveMessages({ saves }: { saves: Saves }) {
  const list = useRef<HTMLDivElement>(null);
  const answer = (action: () => void) => () => {
    list.current?.focus(); // the button is about to disappear
    action();
  };
  return (
    <VStack ref={list} role="group" aria-label="Messages" tabIndex={-1} className="overflow-hidden rounded-lg outline-none not-empty:mt-2">
      {saves.messages.map((message) => {
        const props = toBanner(message, saves, answer);
        return <NewBanner key={`${props.title}`} container="section" role="alert" {...props} />;
      })}
    </VStack>
  );
}

/** Slides in, except when the page loads with it. */
function NewBanner(props: BannerProps) {
  return <Banner {...props} xstyle={useEntryAnimation("slideDown")} />;
}

type Answer = (action: () => void) => () => void;

function toBanner(message: Message, { keepMine, loadTheirs, dismiss }: Saves, answer: Answer): BannerProps {
  // The workspace waits for the other files, and it holds everything that is not a style or a name.
  const waiting = "path" in message && message.path !== "workspace.json" ? " Your other changes are saved after that." : "";
  switch (message.kind) {
    case "offline":
      return {
        status: "error",
        title: "Your changes are not being saved",
        description:
          "The app's server doesn't answer. Check that npm run dev is still running, and keep this page open. Your changes are saved as soon as the server is back.",
      };
    case "failed":
      return {
        status: "error",
        title: `${message.path} could not be saved`,
        description: `Your change is still here, and the app tries again after your next change.${waiting} ${message.detail}`,
      };
    case "broken":
      return {
        status: "error",
        title: `${message.path} can't be read`,
        description: `The app won't overwrite it, so please correct it yourself. ${message.detail}`,
      };
    case "changed":
      return {
        status: "warning",
        title: `${message.path} was changed outside this window`,
        description: `Your own latest changes to it are not saved yet. Which version do you want to keep?${waiting}`,
        endContent: (
          <HStack gap={2}>
            <Button label="Keep mine" size="sm" onClick={answer(() => keepMine(message.file))} />
            <Button label="Load theirs" size="sm" onClick={answer(() => loadTheirs(message.file))} />
          </HStack>
        ),
      };
    case "notice":
      return {
        status: "warning",
        title: message.title,
        description: message.detail,
        isDismissable: true,
        onDismiss: answer(() => dismiss(message)),
      };
  }
}
