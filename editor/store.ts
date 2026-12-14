import {
  DEFAULT_STYLE,
  isValidSetting,
  nameSchema,
  own,
  styleSchema,
  zoomLimits,
  type ColorToken,
  type Components,
  type ComponentInfo,
  type ComponentSettings,
  type Mode,
  type Preview,
  type PreviewState,
  type SettingValue,
  type Setup,
  type Style,
  type Styles,
  type StyleValues,
  type Workspace,
} from "../lib/schema";
import { mergeValues, styleVars } from "../lib/style-vars";

/**
 * Every file is its own object, replaced only when its content changes, so autosave can find
 * changed files by comparing references. `components` comes from settings.ts and is never saved.
 */
export type EditorState = {
  components: Components;
  styles: Styles;
  /** Names, by component id. A component without a component.json is not in here. */
  info: Record<string, ComponentInfo>;
  workspace: Workspace;
  /** What the workspace's "system" mode means on this computer right now. Never saved. */
  systemMode: Mode;
  /** The selected preview before and after the last reset, so it can be undone. Never saved. */
  lastReset?: { before: Preview; after: Preview };
};

/** Setup actions apply to the selected preview. Names that are blank or too long are ignored. */
export type Action =
  // Files. Anything left out stays as it is; a style or info that is null no longer exists on disk.
  | {
      type: "load";
      components?: Components;
      styles?: Record<string, Style | null>;
      info?: Record<string, ComponentInfo | null>;
      workspace?: Workspace;
    }
  // Toolbar
  | { type: "view"; view: Workspace["view"] }
  | { type: "grid"; target: Workspace["grid"] } // also opens the Grid view
  | { type: "activeStyle"; style: string }
  | { type: "mode"; mode: Workspace["mode"] }
  | { type: "systemMode"; mode: Mode }
  | { type: "zoom"; zoom: number }
  // Previews
  | { type: "select"; preview: number }
  | { type: "show"; component: string }
  | { type: "addPreview" } // a copy of the selected one
  | { type: "removePreview"; preview: number } // ignored for the last two
  // Setup
  | { type: "variant"; variant: string; component?: string } // without a component: the one the preview shows
  | { type: "setting"; name: string; value: SettingValue }
  | { type: "state"; state: string }
  | { type: "resetDraft" }
  | { type: "undoReset" } // ignored once the preview has changed again
  // Components
  | { type: "renameComponent"; component: string; name: string }
  // These two follow after the server has copied or removed the folder. Use Saver's copy() and remove().
  | { type: "addVariation"; id: string; from: string; info: ComponentInfo }
  | { type: "removeComponent"; component: string }
  // Styles
  | { type: "addStyle"; id: string; from: string; name: string } // a copy. Get the id from Saver's newStyleId().
  | { type: "renameStyle"; style: string; name: string }
  | { type: "editStyle"; style: string; values: StyleValues }
  | { type: "renameColor"; style: string; color: ColorToken; name: string } // blank brings back the default name
  | { type: "deleteStyle"; style: string }; // ignored for the active style

export const emptyState: EditorState = {
  components: {},
  styles: {},
  info: {},
  workspace: {
    view: "focus",
    grid: { group: "atom" },
    activeStyle: DEFAULT_STYLE,
    mode: "light",
    zoom: 1,
    selected: 0,
    previews: [],
  },
  systemMode: "light",
};

export function reducer(state: EditorState, action: Action): EditorState {
  return showSelectedInGrid(reduce(state, action));
}

function reduce(state: EditorState, action: Action): EditorState {
  switch (action.type) {
    case "load":
      return load(state, action);

    case "view":
      return setWorkspace(state, {
        view: action.view,
        ...(action.view === "compare" && { previews: atLeastTwo(state.workspace.previews) }),
      });
    case "grid": {
      const next = setWorkspace(state, { view: "grid", grid: action.target });
      const shown = gridComponents(next);
      // The sidebar marks the selected preview, so it has to be one that Grid shows.
      const selected = next.workspace.previews[next.workspace.selected]?.component;
      return shown.length === 0 || shown.includes(selected) ? next : reduce(next, { type: "show", component: shown[0] });
    }
    case "activeStyle":
      return own(state.styles, action.style) ? setWorkspace(state, { activeStyle: action.style }) : state;
    case "mode":
      return setWorkspace(state, { mode: action.mode });
    case "systemMode":
      return state.systemMode === action.mode ? state : { ...state, systemMode: action.mode };
    case "zoom":
      return setWorkspace(state, { zoom: Math.min(zoomLimits.max, Math.max(zoomLimits.min, action.zoom)) });

    case "select":
      return state.workspace.previews[action.preview] ? setWorkspace(state, { selected: action.preview }) : state;
    case "show":
      return setPreview(state, (preview) => {
        const component = own(state.components, action.component);
        if (!component) return preview;
        return {
          ...preview,
          component: action.component,
          state: preview.component === action.component ? preview.state : component.states[0],
        };
      });
    case "addPreview": {
      const { previews, selected } = state.workspace;
      return previews[selected] ? setWorkspace(state, { previews: [...previews, previews[selected]] }) : state;
    }
    case "removePreview": {
      const { previews, selected } = state.workspace;
      if (previews.length <= 2 || !previews[action.preview]) return state;
      return setWorkspace(state, {
        previews: previews.toSpliced(action.preview, 1),
        selected: action.preview < selected ? selected - 1 : Math.min(selected, previews.length - 2),
      });
    }

    case "variant":
      return editSetup(
        state,
        (setup, component) =>
          component.variants.includes(action.variant) ? { ...setup, variant: action.variant } : setup,
        action.component,
      );
    case "setting":
      return editSetup(state, (setup) => ({ ...setup, settings: { ...setup.settings, [action.name]: action.value } }));
    case "state":
      return setPreview(state, (preview) =>
        own(state.components, preview.component)?.states.includes(action.state)
          ? { ...preview, state: action.state }
          : preview,
      );
    case "resetDraft": {
      const reset = setPreview(state, (preview) => withoutDraft(preview, preview.component));
      const [before, after] = [state, reset].map(({ workspace }) => workspace.previews[workspace.selected]);
      return reset === state ? state : { ...reset, lastReset: { before, after } };
    }
    case "undoReset":
      return canUndoReset(state) ? setPreview(state, () => state.lastReset!.before) : state;

    case "renameComponent": {
      const name = nameSchema.safeParse(action.name);
      if (!name.success || !own(state.components, action.component)) return state;
      return setInfo(state, action.component, { ...own(state.info, action.component), name: name.data });
    }
    case "addVariation": {
      const { id, from, info } = action;
      const component = own(state.components, from);
      if (!component) return state;
      const added = { ...setInfo(state, id, info), components: { ...state.components, [id]: component } };
      // Starts with the changes you see on the component it was made from, and none of an earlier one with this id.
      const shown = setPreview(removeDrafts(added, id), (preview) => {
        const draft = own(preview.drafts, from);
        return draft ? { ...preview, drafts: { ...preview.drafts, [id]: draft } } : preview;
      });
      return reducer(shown, { type: "show", component: id });
    }
    case "removeComponent": {
      const { [action.component]: _, ...components } = state.components;
      const { [action.component]: __, ...info } = state.info;
      const moved = { ...state, components };
      const repaired = { ...moved, workspace: repairWorkspace(moved) }; // needs the info to find the component it belongs to
      return removeDrafts({ ...repaired, info }, action.component);
    }

    case "addStyle": {
      const name = nameSchema.safeParse(action.name);
      const source = own(state.styles, action.from);
      if (!name.success || !source || own(state.styles, action.id)) return state;
      return setStyle(state, action.id, { ...source, name: name.data });
    }
    case "renameStyle": {
      const name = nameSchema.safeParse(action.name);
      const style = own(state.styles, action.style);
      return name.success && style ? setStyle(state, action.style, { ...style, name: name.data }) : state;
    }
    case "editStyle": {
      const style = own(state.styles, action.style);
      const edited = style && styleSchema.safeParse(mergeValues(style, action.values));
      return edited?.success ? setStyle(state, action.style, edited.data) : state;
    }
    case "renameColor": {
      const style = own(state.styles, action.style);
      if (!style) return state;
      const { colorNames, ...rest } = style;
      const names = { ...colorNames };
      delete names[action.color];
      if (action.name.trim()) names[action.color] = action.name;
      const renamed = styleSchema.safeParse(Object.keys(names).length > 0 ? { ...rest, colorNames: names } : rest);
      return renamed.success ? setStyle(state, action.style, renamed.data) : state;
    }
    case "deleteStyle": {
      if (action.style === state.workspace.activeStyle) return state;
      const { [action.style]: _, ...styles } = state.styles;
      return { ...state, styles };
    }

    default:
      return action satisfies never;
  }
}

// Reading

/** A component's own name, or its id when it has none. */
export function nameOf({ info }: EditorState, component: string): string {
  return own(info, component)?.name ?? component;
}

/** The name to use where a variation isn't listed under its component: "Card: Quiet". */
export function fullName(state: EditorState, component: string): string {
  const parent = parentOf(state, component);
  return parent === undefined ? nameOf(state, component) : `${nameOf(state, parent)}: ${nameOf(state, component)}`;
}

/** The component that this one is a variation of. Undefined when that one is gone, or is a variation itself. */
export function parentOf({ components, info }: EditorState, component: string): string | undefined {
  const parent = own(info, component)?.variationOf;
  return parent !== undefined && own(components, parent) && own(info, parent)?.variationOf === undefined ? parent : undefined;
}

/** What a preview shows: its draft, else the component's defaults. Undefined for an unknown component. */
export function currentSetup(state: EditorState, preview: Pick<Preview, "component" | "drafts">): Setup | undefined {
  const component = own(state.components, preview.component);
  return component && fitSetup(component, own(preview.drafts, preview.component) ?? defaultSetup(component));
}

/** Whether a preview has changes of its own. A draft that matches the defaults is dropped, so this means "differs". */
export function hasDraft(preview: Preview): boolean {
  return own(preview.drafts, preview.component) !== undefined;
}

/** Whether the selected preview is still as Reset left it. */
export function canUndoReset({ workspace, lastReset }: EditorState): boolean {
  return lastReset !== undefined && lastReset.after === workspace.previews[workspace.selected];
}

/** The components that Grid shows. A variation stands for the component it belongs to. */
export function gridComponents(state: EditorState): string[] {
  const { grid } = state.workspace;
  const ids = Object.keys(state.components);
  if ("group" in grid) return ids.filter((id) => state.components[id].group === grid.group);
  const original = parentOf(state, grid.component) ?? grid.component;
  return [original, ...ids.filter((id) => parentOf(state, id) === original)];
}

/** Light or dark, also when the workspace follows the system. */
export function currentMode({ workspace, systemMode }: EditorState): Mode {
  return workspace.mode === "system" ? systemMode : workspace.mode;
}

/** The complete state to send to a preview iframe. Grid passes previews that are not in the workspace. */
export function previewState(
  state: EditorState,
  preview: Pick<Preview, "component" | "drafts" | "state">,
): PreviewState | undefined {
  const component = own(state.components, preview.component);
  const setup = currentSetup(state, preview);
  if (!component || !setup) return undefined;
  const mode = currentMode(state);
  return {
    component: preview.component,
    variant: setup.variant,
    state: preview.state,
    settings: Object.fromEntries(
      Object.entries(component.settings).map(([name, setting]) => [name, own(setup.settings, name) ?? setting.default]),
    ),
    mode,
    vars: styleVars(own(state.styles, state.workspace.activeStyle), mode),
  };
}

// Repair

/**
 * Points a workspace away from things that no longer exist. Drafts are kept even when their component is
 * gone, because a file that is broken for a moment must not cost you your changes.
 */
export function repairWorkspace({ components, info, styles, workspace }: EditorState): Workspace {
  const [firstComponent] = Object.keys(components);
  let { grid, activeStyle, previews } = workspace;

  if (!own(styles, activeStyle)) {
    activeStyle = own(styles, DEFAULT_STYLE) ? DEFAULT_STYLE : (Object.keys(styles)[0] ?? activeStyle);
  }
  // With no components there is nothing to point at instead.
  if (firstComponent !== undefined) {
    /** A variation that is gone gives way to the component it belonged to. */
    const existing = (id: string) => [id, own(info, id)?.variationOf].find((id) => id !== undefined && own(components, id));
    if ("component" in grid) {
      const component = existing(grid.component);
      grid = component === undefined ? { group: "atom" } : { component };
    }
    if (previews.length === 0) previews = [{ component: firstComponent, state: "", drafts: {} }];
    previews = previews.map((preview) => {
      const component = existing(preview.component) ?? firstComponent;
      const { states } = components[component];
      return { ...preview, component, state: states.includes(preview.state) ? preview.state : states[0] };
    });
  }

  const selected = Math.min(workspace.selected, Math.max(0, previews.length - 1));
  const repaired = { ...workspace, grid, activeStyle, previews, selected };
  if (repaired.view === "compare") repaired.previews = atLeastTwo(previews);
  return same(repaired, workspace) ? workspace : repaired;
}

// Helpers

function load(state: EditorState, files: Extract<Action, { type: "load" }>): EditorState {
  const styles = { ...state.styles };
  for (const [id, style] of Object.entries(files.styles ?? {})) {
    if (style) styles[id] = style;
    else delete styles[id];
  }
  const info = { ...state.info };
  for (const [id, value] of Object.entries(files.info ?? {})) {
    if (value) info[id] = value;
    else delete info[id];
  }
  const loaded = {
    ...state,
    components: files.components ?? state.components,
    styles,
    info,
    workspace: files.workspace ?? state.workspace,
  };
  return { ...loaded, workspace: repairWorkspace(loaded) };
}

function setWorkspace(state: EditorState, change: Partial<Workspace>): EditorState {
  const workspace = { ...state.workspace, ...change };
  return same(workspace, state.workspace) ? state : { ...state, workspace };
}

/** Changes the selected preview. */
function setPreview(state: EditorState, change: (preview: Preview) => Preview): EditorState {
  const { previews, selected } = state.workspace;
  if (!previews[selected]) return state;
  const changed = change(previews[selected]);
  return changed === previews[selected] ? state : setWorkspace(state, { previews: previews.with(selected, changed) });
}

/** Compare needs something to compare with, so a single preview gets a copy. */
function atLeastTwo(previews: Preview[]): Preview[] {
  return previews.length === 1 ? [...previews, ...previews] : previews;
}

/** Grid follows the selected component, or the sidebar would mark one you can't see. An empty group stays empty. */
function showSelectedInGrid(state: EditorState): EditorState {
  const { view, previews, selected } = state.workspace;
  const component = previews[selected]?.component;
  if (view !== "grid" || component === undefined) return state;
  const shown = gridComponents(state);
  return shown.length === 0 || shown.includes(component) ? state : setWorkspace(state, { grid: { component } });
}

function setInfo(state: EditorState, id: string, info: ComponentInfo): EditorState {
  return same(info, own(state.info, id)) ? state : { ...state, info: { ...state.info, [id]: info } };
}

function setStyle(state: EditorState, id: string, style: Style): EditorState {
  return same(style, own(state.styles, id)) ? state : { ...state, styles: { ...state.styles, [id]: style } };
}

function defaultSetup(component: ComponentSettings): Setup {
  return { variant: component.variants[0], settings: {} };
}

/** Drops what the component no longer has, and settings that equal their default. */
function fitSetup(component: ComponentSettings, { variant, settings }: Setup): Setup {
  return {
    variant: component.variants.includes(variant) ? variant : component.variants[0],
    settings: Object.fromEntries(
      Object.entries(settings).filter(([name, value]) => {
        const setting = own(component.settings, name);
        return setting && value !== setting.default && isValidSetting(setting, value);
      }),
    ),
  };
}

/** Writes the change to a draft in the selected preview. A draft that ends up changing nothing is removed. */
function editSetup(
  state: EditorState,
  change: (setup: Setup, component: ComponentSettings) => Setup,
  id?: string,
): EditorState {
  return setPreview(state, (preview) => {
    const key = id ?? preview.component;
    const component = own(state.components, key);
    const setup = currentSetup(state, { ...preview, component: key });
    if (!component || !setup) return preview;
    const changed = fitSetup(component, change(setup, component));
    if (same(changed, setup)) return preview;
    if (same(changed, defaultSetup(component))) return withoutDraft(preview, key);
    return { ...preview, drafts: { ...preview.drafts, [key]: changed } };
  });
}

function withoutDraft(preview: Preview, key: string): Preview {
  if (!own(preview.drafts, key)) return preview;
  const { [key]: _, ...drafts } = preview.drafts;
  return { ...preview, drafts };
}

/** Removes a draft from every preview. */
function removeDrafts(state: EditorState, key: string): EditorState {
  return setWorkspace(state, { previews: state.workspace.previews.map((preview) => withoutDraft(preview, key)) });
}

/** Deep equality for stored data. Key order does not matter. */
function same(a: unknown, b: unknown): boolean {
  const sorted = (_: string, value: unknown) =>
    typeof value === "object" && value !== null && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value).sort(([x], [y]) => (x < y ? -1 : 1)))
      : value;
  return JSON.stringify(a, sorted) === JSON.stringify(b, sorted);
}
