import type { Dispatch } from "react";
import type { StoredFile, StoredFiles } from "../lib/files";
import type { Action, EditorState } from "./store";

/** The files that could be read. Missing and broken ones are left out. */
export function loadFiles({ styles, looks, workspace }: StoredFiles) {
  return {
    type: "load",
    styles: readable(styles),
    looks: readable(looks),
    workspace: workspace.data ?? undefined,
  } satisfies Action;
}

function readable<T>(files: Record<string, StoredFile<T>>): Record<string, T> {
  return Object.fromEntries(Object.entries(files).flatMap(([id, { data }]) => (data === null ? [] : [[id, data]])));
}

/** What SaveMessages has to show. */
export type Saves = null;

// Placeholder, built in step 7. `files` is new after every router.refresh().
export function useAutosave(_state: EditorState, _dispatch: Dispatch<Action>, _files: StoredFiles): Saves {
  return null;
}
