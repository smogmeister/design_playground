import { Banner, type BannerProps } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { useEffect, useRef, useState } from "react";
import type { Message, Saves } from "./autosave";

/** In milliseconds. A little longer than the close, which takes --duration-fast. */
const LEAVE = 150;

/** A message that is gone keeps its last words while it closes. */
type Row = { title: string; message: Message; isLeaving: boolean };

/**
 * Sits under the toolbar. Each message stays until its problem is gone, or until you dismiss a notice.
 * A message opens and closes its own height, so the panels below move with it instead of jumping.
 */
export function SaveMessages({ saves }: { saves: Saves }) {
  const list = useRef<HTMLDivElement>(null);
  const answer = (action: () => void) => () => {
    list.current?.focus(); // the button is about to disappear
    action();
  };
  const current = saves.messages.map((message) => ({ title: String(toBanner(message, saves, answer).title), message }));
  const [rows, setRows] = useState<Row[]>(() => current.map((row) => ({ ...row, isLeaving: false })));
  // False at first, so the messages the page loads with don't open.
  const [hasLoaded, setHasLoaded] = useState(false);
  useEffect(() => setHasLoaded(true), []);

  const shown = rows.filter((row) => !row.isLeaving).map((row) => row.title);
  if (shown.length !== current.length || current.some(({ title }) => !shown.includes(title))) {
    // Each row keeps its place. One that comes back stops leaving.
    setRows([
      ...rows.map((row) => {
        const now = current.find(({ title }) => title === row.title);
        return now ? { ...now, isLeaving: false } : { ...row, isLeaving: true };
      }),
      ...current.filter(({ title }) => !rows.some((row) => row.title === title)).map((row) => ({ ...row, isLeaving: false })),
    ]);
  }
  useEffect(() => {
    if (!rows.some((row) => row.isLeaving)) return;
    const timer = setTimeout(() => setRows((rows) => rows.filter((row) => !row.isLeaving)), LEAVE);
    return () => clearTimeout(timer);
  }, [rows]);

  return (
    <VStack ref={list} role="group" aria-label="Messages" tabIndex={-1} className="outline-none">
      {rows.map(({ title, message, isLeaving }, index) => {
        // A message that is still here says what it says now.
        const props = toBanner(current.find((row) => row.title === title)?.message ?? message, saves, answer);
        return (
          <VStack
            key={title}
            inert={isLeaving}
            className={`grid motion-safe:transition-[grid-template-rows,opacity] ${
              isLeaving
                ? "grid-rows-[0fr] opacity-0 motion-safe:duration-(--duration-fast)"
                : `grid-rows-[1fr] motion-safe:duration-(--duration-medium-min) ${hasLoaded ? "starting:grid-rows-[0fr] starting:opacity-0" : ""}`
            }`}
          >
            <VStack className="min-h-0 overflow-hidden">
              {/* The gap to the toolbar is a margin in here, so it opens and closes with the first message. */}
              <VStack
                className={`overflow-hidden ${index === 0 ? "mt-2 rounded-t-lg" : ""} ${index === rows.length - 1 ? "rounded-b-lg" : ""}`}
              >
                <Banner container="section" role="alert" {...props} />
              </VStack>
            </VStack>
          </VStack>
        );
      })}
    </VStack>
  );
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
