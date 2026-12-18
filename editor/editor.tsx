"use client";

import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { useMediaQuery } from "@astryxdesign/core/hooks";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { Theme } from "@astryxdesign/core/theme";
import { useEffect, useLayoutEffect, useReducer, useRef, useState, type Dispatch } from "react";
import type { StoredFiles } from "../lib/files";
import type { Sources } from "../lib/component-source";
import { brokenComponents, components } from "../lib/settings";
import { loadFiles, useAutosave } from "./autosave";
import { Inspector } from "./inspector";
import { ModalPresence } from "./modal-presence";
import { SaveMessages } from "./save-messages";
import { Sidebar } from "./sidebar";
import { currentMode, emptyState, reducer, type Action, type EditorState } from "./store";
import { StylesModal } from "./styles-modal";
import { ivoryTheme } from "./theme/ivory";
import { Toolbar } from "./toolbar";
import { CompareView } from "./views/compare";
import { FocusView } from "./views/focus";
import { GridView } from "./views/grid";

export type EditorProps = { state: EditorState; dispatch: Dispatch<Action> };

const views = { focus: FocusView, compare: CompareView, grid: GridView };

export function Editor({ files, sources }: { files: StoredFiles; sources: Sources }) {
  const [state, dispatch] = useReducer(reducer, files, (files) =>
    reducer(emptyState, { ...loadFiles(files), components }),
  );
  const [areStylesOpen, setAreStylesOpen] = useState(false);
  const [isUiHidden, setIsUiHidden] = useState(false);
  // False at first, so the panels don't come in when the page loads.
  const [hasLoaded, setHasLoaded] = useState(false);
  useEffect(() => setHasLoaded(true), []);
  const details = useRef<HTMLDivElement>(null);
  const previews = useRef<HTMLDivElement>(null);
  const autosave = useAutosave(state, dispatch, files);
  const saves = {
    ...autosave,
    messages: [...brokenComponents.map((broken) => ({ kind: "broken" as const, ...broken })), ...autosave.messages],
  };

  // A component folder added or removed while the app runs replaces `components`.
  useEffect(() => dispatch({ type: "load", components }), [components]);

  const systemMode = useMediaQuery("(prefers-color-scheme: dark)") ? "dark" : "light";
  useEffect(() => dispatch({ type: "systemMode", mode: systemMode }), [systemMode]);

  // Switching the mode is instant. The colours are applied here, while nothing can fade.
  const mode = currentMode(state);
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.toggleAttribute("data-applying", true);
    getComputedStyle(root).opacity; // makes the browser apply the new colours now
    root.toggleAttribute("data-applying", false);
  }, [mode]);

  // Each panel slides off its own side, and stays mounted, so the search and the open tab are kept. It leaves
  // the layout at once, so the previews take their new size once, under the moving panels. Quicker than
  // Astryx's medium, because switching to Focus brings the right panel back many times a day.
  const panel = (isHidden: boolean, hidden: string, start: string) =>
    `transition-discrete motion-safe:transition-[translate,display] ${
      isHidden
        ? `motion-safe:duration-(--duration-fast-max) absolute hidden ${hidden}`
        : `motion-safe:duration-(--duration-medium-min) ${hasLoaded ? start : ""}`
    }`;

  const { view } = state.workspace;
  const View = views[view];
  // Compare and Grid are for looking at previews next to each other, so they get its room.
  const hasDetails = view === "focus";
  return (
    <Theme theme={ivoryTheme} mode={state.workspace.mode}>
      {/* Clicks between the panels go through to a preview that fills the window. */}
      <VStack gap={2} padding={2} className="pointer-events-none relative isolate h-dvh overflow-clip bg-body">
        {!isUiHidden && (
          <HStack className="pointer-events-auto absolute start-4 top-4 z-20 not-focus-within:sr-only">
            <Button
              label={hasDetails ? "Skip to controls" : "Skip to previews"}
              variant="primary"
              onClick={() => (hasDetails ? details : previews).current?.focus()}
            />
          </HStack>
        )}
        <VStack className="relative *:pointer-events-auto">
          {/* Lies over the toolbar with the same padding, so the button stays in place while the toolbar moves. */}
          <HStack padding={2} className={`z-10 self-start ${isUiHidden ? "relative" : "absolute top-0 left-0"}`}>
            <Button
              label={isUiHidden ? "Show UI" : "Hide UI"}
              width={80}
              elevation={isUiHidden ? "med" : "none"}
              onClick={() => setIsUiHidden(!isUiHidden)}
            />
          </HStack>
          <Toolbar
            state={state}
            dispatch={dispatch}
            onOpenStyles={() => setAreStylesOpen(true)}
            className={panel(
              isUiHidden,
              "inset-x-0 top-0 -translate-y-[calc(100%+--spacing(6))]",
              "starting:-translate-y-[calc(100%+--spacing(6))]",
            )}
          />
          <SaveMessages saves={saves} />
        </VStack>
        <HStack gap={2} hAlign="between" className="relative min-h-0 flex-1 *:pointer-events-auto">
          <Card
            padding={0}
            elevation="med"
            className={`shrink-0 overflow-hidden ${panel(
              isUiHidden,
              "inset-y-0 left-0 -translate-x-[calc(100%+--spacing(6))]",
              "starting:-translate-x-[calc(100%+--spacing(6))]",
            )}`}
          >
            <Sidebar state={state} dispatch={dispatch} saves={saves} />
          </Card>
          {/* Previews sit between the panels, so nothing covers them. With the panels gone, Focus fills the window. */}
          <VStack
            ref={previews}
            tabIndex={-1}
            role="main"
            aria-label="Preview"
            className={view === "focus" && isUiHidden ? "fixed inset-0 -z-10" : "min-w-0 flex-1"}
          >
            <View state={state} dispatch={dispatch} />
          </VStack>
          <Card
            ref={details}
            tabIndex={-1}
            role="complementary"
            aria-label="Component details"
            width={340}
            padding={0}
            elevation="med"
            className={`shrink-0 overflow-hidden ${panel(
              isUiHidden || !hasDetails,
              "inset-y-0 right-0 translate-x-[calc(100%+--spacing(6))]",
              "starting:translate-x-[calc(100%+--spacing(6))]",
            )}`}
          >
            <Inspector state={state} dispatch={dispatch} sources={sources} />
          </Card>
        </HStack>
      </VStack>
      <ModalPresence isOpen={areStylesOpen}>
        {(isOpen) => (
          <StylesModal state={state} dispatch={dispatch} saves={saves} isOpen={isOpen} onOpenChange={setAreStylesOpen} />
        )}
      </ModalPresence>
    </Theme>
  );
}
