"use client";

import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { useMediaQuery } from "@astryxdesign/core/hooks";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { Theme } from "@astryxdesign/core/theme";
import { useEffect, useReducer, useRef, useState, type Dispatch } from "react";
import { flushSync } from "react-dom";
import type { StoredFiles } from "../lib/files";
import { components } from "../lib/settings";
import { loadFiles, useAutosave } from "./autosave";
import { Inspector } from "./inspector";
import { SaveMessages } from "./save-messages";
import { Sidebar } from "./sidebar";
import { emptyState, reducer, type Action, type EditorState } from "./store";
import { StylesModal } from "./styles-modal";
import type { Sources } from "./tabs/docs";
import { ivoryTheme } from "./theme/ivory";
import { Toolbar } from "./toolbar";
import { CompareView } from "./views/compare";
import { FocusView } from "./views/focus";
import { GridView } from "./views/grid";

export type EditorProps = { state: EditorState; dispatch: Dispatch<Action> };

const views = { focus: FocusView, compare: CompareView, grid: GridView };

export function Editor({ files, sources = {} }: { files: StoredFiles; sources?: Sources }) {
  const [state, dispatch] = useReducer(reducer, files, (files) =>
    reducer(emptyState, { ...loadFiles(files), components }),
  );
  const [areStylesOpen, setAreStylesOpen] = useState(false);
  const [isUiHidden, setIsUiHidden] = useState(false);
  const hideButton = useRef<HTMLButtonElement>(null);
  const showButton = useRef<HTMLButtonElement>(null);
  const saves = useAutosave(state, dispatch, files);

  // A component folder added or removed while the app runs replaces `components`.
  useEffect(() => dispatch({ type: "load", components }), [components]);

  const systemMode = useMediaQuery("(prefers-color-scheme: dark)") ? "dark" : "light";
  useEffect(() => dispatch({ type: "systemMode", mode: systemMode }), [systemMode]);

  // The clicked button disappears, so the focus moves to the one that replaces it.
  const toggleUi = (isHidden: boolean) => {
    flushSync(() => setIsUiHidden(isHidden));
    (isHidden ? showButton : hideButton).current?.focus();
  };
  // Hidden panels stay mounted, so the search and the open tab are kept.
  const panel = isUiHidden ? "hidden" : "shrink-0 overflow-hidden";

  const View = views[state.workspace.view];
  return (
    <Theme theme={ivoryTheme} mode={state.workspace.mode}>
      {/* The preview fills the window and the panels lie on top. Between them, clicks go through to the preview. */}
      <VStack gap={2} padding={2} className="pointer-events-none relative isolate h-dvh bg-body">
        <VStack className="*:pointer-events-auto">
          {isUiHidden ? (
            // The toolbar's padding and the Hide UI button's width, so the button stays in place.
            <HStack padding={2} className="self-start">
              <Button ref={showButton} label="Show UI" width={80} elevation="med" onClick={() => toggleUi(false)} />
            </HStack>
          ) : (
            <Toolbar
              state={state}
              dispatch={dispatch}
              onOpenStyles={() => setAreStylesOpen(true)}
              onHide={() => toggleUi(true)}
              hideButton={hideButton}
            />
          )}
          <SaveMessages saves={saves} />
        </VStack>
        <HStack gap={2} hAlign="between" className="min-h-0 flex-1 *:pointer-events-auto">
          <Card padding={0} elevation="med" className={panel}>
            <Sidebar state={state} dispatch={dispatch} />
          </Card>
          {/* Focus lies under the panels. Compare and Grid sit between them, so no preview is covered. */}
          <VStack
            role="main"
            aria-label="Preview"
            className={state.workspace.view === "focus" ? "absolute inset-0 -z-10" : "min-w-0 flex-1"}
          >
            <View state={state} dispatch={dispatch} />
          </VStack>
          <Card
            role="complementary"
            aria-label="Component details"
            width={340}
            padding={0}
            elevation="med"
            className={panel}
          >
            <Inspector state={state} dispatch={dispatch} sources={sources} />
          </Card>
        </HStack>
      </VStack>
      <StylesModal
        state={state}
        dispatch={dispatch}
        saves={saves}
        isOpen={areStylesOpen}
        onOpenChange={setAreStylesOpen}
      />
    </Theme>
  );
}
