"use client";

import { Layout, LayoutContent, LayoutPanel } from "@astryxdesign/core/Layout";
import { Theme } from "@astryxdesign/core/theme";
import { stoneTheme } from "@astryxdesign/theme-stone/built";
import { useEffect, useReducer, useState, type Dispatch } from "react";
import type { StoredFiles } from "../lib/files";
import { components } from "../lib/settings";
import { loadFiles, useAutosave } from "./autosave";
import { Inspector } from "./inspector";
import { SaveMessages } from "./save-messages";
import { Sidebar } from "./sidebar";
import { emptyState, reducer, type Action, type EditorState } from "./store";
import { StylesModal } from "./styles-modal";
import { Toolbar } from "./toolbar";
import { CompareView } from "./views/compare";
import { FocusView } from "./views/focus";
import { GridView } from "./views/grid";

export type EditorProps = { state: EditorState; dispatch: Dispatch<Action> };

/** What page.tsx reads from a component's folder for the Docs and Specs tabs. */
export type ComponentSource = { docs: string | null; code: string; uses: string[] };
export type Sources = Record<string, ComponentSource>;

const views = { focus: FocusView, compare: CompareView, grid: GridView };

export function Editor({ files, sources = {} }: { files: StoredFiles; sources?: Sources }) {
  const [state, dispatch] = useReducer(reducer, files, (files) =>
    reducer(emptyState, { ...loadFiles(files), components }),
  );
  const [areStylesOpen, setAreStylesOpen] = useState(false);
  const saves = useAutosave(state, dispatch, files);

  // A component folder added or removed while the app runs replaces `components`.
  useEffect(() => dispatch({ type: "load", components }), [components]);

  const View = views[state.workspace.view];
  return (
    <Theme theme={stoneTheme} mode={state.workspace.mode}>
      <Layout
        className="h-dvh bg-surface"
        header={
          <>
            <Toolbar state={state} dispatch={dispatch} onOpenStyles={() => setAreStylesOpen(true)} />
            <SaveMessages saves={saves} />
          </>
        }
        start={
          <LayoutPanel padding={0} hasDivider isScrollable={false}>
            <Sidebar state={state} dispatch={dispatch} />
          </LayoutPanel>
        }
        content={
          <LayoutContent role="main" label="Preview" padding={0} isScrollable={false}>
            <View state={state} dispatch={dispatch} />
          </LayoutContent>
        }
        end={
          <LayoutPanel width={340} padding={0} hasDivider isScrollable={false} role="complementary" label="Component details">
            <Inspector state={state} dispatch={dispatch} sources={sources} />
          </LayoutPanel>
        }
      />
      <StylesModal state={state} dispatch={dispatch} isOpen={areStylesOpen} onOpenChange={setAreStylesOpen} />
    </Theme>
  );
}
