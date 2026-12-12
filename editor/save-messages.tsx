import { Banner, type BannerProps } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/Layout";
import type { Message, Saves } from "./autosave";

/** Sits under the toolbar. Each message stays until its problem is gone, or until you dismiss a notice. */
export function SaveMessages({ saves }: { saves: Saves }) {
  return saves.messages.map((message) => {
    const props = toBanner(message, saves);
    return <Banner key={`${props.title}`} container="section" role="alert" {...props} />;
  });
}

function toBanner(message: Message, { keepMine, loadTheirs, dismiss }: Saves): BannerProps {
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
        description: `Your change is still here, and the app tries again after your next change. ${message.detail}`,
      };
    case "broken":
      return {
        status: "error",
        title: `${message.path} can't be read`,
        description: `The app won't overwrite it, so please correct the file. ${message.detail}`,
      };
    case "changed":
      return {
        status: "warning",
        title: `${message.path} was changed outside this window`,
        description: "Your own latest changes to it are not saved yet. Which version do you want to keep?",
        endContent: (
          <HStack gap={2}>
            <Button label="Keep mine" size="sm" onClick={() => keepMine(message.file)} />
            <Button label="Load theirs" size="sm" onClick={() => loadTheirs(message.file)} />
          </HStack>
        ),
      };
    case "notice":
      return {
        status: "warning",
        title: message.title,
        description: message.detail,
        isDismissable: true,
        onDismiss: () => dismiss(message),
      };
  }
}
