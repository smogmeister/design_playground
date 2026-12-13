"use client";

import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { useMediaQuery } from "@astryxdesign/core/hooks";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { Theme } from "@astryxdesign/core/theme";
import { useEffect, useLayoutEffect, useReducer, useRef, useState, type Dispatch } from "react";
import { flushSync } from "react-dom";
import type { StoredFiles } from "../lib/files";
import type { Sources } from "../lib/component-source";
import { brokenComponents, components } from "../lib/settings";
import { loadFiles, useAutosave } from "./autosave";
import { Inspector } from "./inspector";
import { SaveMessages } from "./save-messages";
import { Sidebar } from "./sidebar";
import { currentMode, emptyState, reducer, type Action, type EditorState } from "./store";
import { StylesPanel } from "./styles-panel";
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
  // Undefined until the first time, so the panels don't come in when the page loads.
  const [isUiHidden, setIsUiHidden] = useState<boolean>();
  const styleButton = useRef<HTMLButtonElement>(null);
  const details = useRef<HTMLDivElement>(null);
  const saves = useAutosave(state, dispatch, files);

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

  const closeStyles = () => {
    flushSync(() => setAreStylesOpen(false));
    styleButton.current?.focus();
  };

  // Each panel slides off its own side, and stays mounted, so the search and the open tab are kept. It leaves
  // the layout at once, so the previews take their new size once, under the moving panels.
  const panel = (hidden: string, start: string) =>
    `transition-discrete motion-safe:transition-[translate,display] ${
      isUiHidden
        ? `motion-safe:duration-(--duration-medium-min) absolute hidden ${hidden}`
        : `motion-safe:duration-(--duration-medium) ${isUiHidden === undefined ? "" : start}`
    }`;

  const View = views[state.workspace.view];
  return (
    <Theme theme={ivoryTheme} mode={state.workspace.mode}>
      {/* Clicks between the panels go through to a preview that fills the window. */}
      <VStack gap={2} padding={2} className="pointer-events-none relative isolate h-dvh overflow-clip bg-body">
        {!isUiHidden && (
          <HStack className="pointer-events-auto absolute start-4 top-4 z-20 not-focus-within:sr-only">
            <Button label="Skip to controls" variant="primary" onClick={() => details.current?.focus()} />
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
            styleButton={styleButton}
            className={panel(
              "inset-x-0 top-0 -translate-y-[calc(100%+--spacing(6))]",
              "starting:-translate-y-[calc(100%+--spacing(6))]",
            )}
          />
          <SaveMessages
            saves={{
              ...saves,
              messages: [...brokenComponents.map((broken) => ({ kind: "broken" as const, ...broken })), ...saves.messages],
            }}
          />
        </VStack>
        <HStack gap={2} hAlign="between" className="relative min-h-0 flex-1 *:pointer-events-auto">
          <Card
            padding={0}
            elevation="med"
            className={`shrink-0 overflow-hidden ${panel(
              "inset-y-0 left-0 -translate-x-[calc(100%+--spacing(6))]",
              "starting:-translate-x-[calc(100%+--spacing(6))]",
            )}`}
          >
            <Sidebar state={state} dispatch={dispatch} saves={saves} />
          </Card>
          {/* Previews sit between the panels, so nothing covers them. With the panels gone, Focus fills the window. */}
          <VStack
            role="main"
            aria-label="Preview"
            className={state.workspace.view === "focus" && isUiHidden ? "fixed inset-0 -z-10" : "min-w-0 flex-1"}
          >
            <View state={state} dispatch={dispatch} />
          </VStack>
          <Card
            ref={details}
            tabIndex={-1}
            role="complementary"
            aria-label={areStylesOpen ? "Styles" : "Component details"}
            width={340}
            padding={0}
            elevation="med"
            className={`shrink-0 overflow-hidden ${panel(
              "inset-y-0 right-0 translate-x-[calc(100%+--spacing(6))]",
              "starting:translate-x-[calc(100%+--spacing(6))]",
            )}`}
          >
            {/* Stays mounted under the styles, so the open tab is kept. */}
            <VStack className={areStylesOpen ? "hidden" : "size-full"}>
              <Inspector state={state} dispatch={dispatch} sources={sources} />
            </VStack>
            {areStylesOpen && <StylesPanel state={state} dispatch={dispatch} saves={saves} onClose={closeStyles} />}
          </Card>
        </HStack>
      </VStack>
    </Theme>
  );
}
