"use client";

import { Card } from "@astryxdesign/core/Card";
import { useMediaQuery } from "@astryxdesign/core/hooks";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { Theme } from "@astryxdesign/core/theme";
import { useEffect, useReducer, useState, type Dispatch } from "react";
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
  const saves = useAutosave(state, dispatch, files);

  // A component folder added or removed while the app runs replaces `components`.
  useEffect(() => dispatch({ type: "load", components }), [components]);

  const systemMode = useMediaQuery("(prefers-color-scheme: dark)") ? "dark" : "light";
  useEffect(() => dispatch({ type: "systemMode", mode: systemMode }), [systemMode]);

  const View = views[state.workspace.view];
  return (
    <Theme theme={ivoryTheme} mode={state.workspace.mode}>
      {/* The preview fills the window and the panels lie on top. Between them, clicks go through to the preview. */}
      <VStack gap={2} padding={2} className="pointer-events-none relative isolate h-dvh bg-body">
        <VStack className="*:pointer-events-auto">
          <Toolbar state={state} dispatch={dispatch} onOpenStyles={() => setAreStylesOpen(true)} />
          <SaveMessages saves={saves} />
        </VStack>
        <HStack gap={2} hAlign="between" className="min-h-0 flex-1 *:pointer-events-auto">
          <Card padding={0} elevation="med" className="shrink-0 overflow-hidden">
            <Sidebar state={state} dispatch={dispatch} />
          </Card>
          <VStack role="main" aria-label="Preview" className="absolute inset-0 -z-10">
            <View state={state} dispatch={dispatch} />
          </VStack>
          <Card
            role="complementary"
            aria-label="Component details"
            width={340}
            padding={0}
            elevation="med"
            className="shrink-0 overflow-hidden"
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
