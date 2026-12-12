import {
  draftKey,
  isValidSetting,
  nameSchema,
  overrideSchema,
  own,
  partPaths,
  styleSchema,
  styleUses,
  toId,
  zoomLimits,
  type ColorToken,
  type Components,
  type ComponentSettings,
  type Looks,
  type Mode,
  type Override,
  type Overrides,
  type Preview,
  type PreviewState,
  type SettingValue,
  type Setup,
  type Style,
  type Styles,
  type StyleValues,
  type TypeField,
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
  /** By component id, then look id. */
  looks: Record<string, Looks>;
  workspace: Workspace;
  /** What the workspace's "system" mode means on this computer right now. Never saved. */
  systemMode: Mode;
};

export type ResetTarget = "style" | { color: ColorToken; mode?: Mode } | { type: TypeField };

/** Setup and look actions apply to the selected preview. Names that are blank or too long are ignored. */
export type Action =
  // Files. Anything left out stays as it is; a style that is null no longer exists on disk.
  | {
      type: "load";
      components?: Components;
      styles?: Record<string, Style | null>;
      looks?: Record<string, Looks>;
      workspace?: Workspace;
    }
  // Toolbar
  | { type: "view"; view: Workspace["view"] }
  | { type: "grid"; target: Workspace["grid"] } // also opens the Grid view
  | { type: "activeStyle"; style: string }
  | { type: "mode"; mode: Workspace["mode"] }
  | { type: "systemMode"; mode: Mode }
  | { type: "width"; width: Workspace["width"] }
  | { type: "zoom"; zoom: number }
  // Previews
  | { type: "select"; preview: number }
  | { type: "show"; component: string; look: string | null }
  | { type: "count"; count: number }
  // Setup
  | { type: "variant"; variant: string }
  | { type: "setting"; name: string; value: SettingValue }
  | { type: "state"; state: string }
  | { type: "override"; part: string; override: Override } // merged into what is already overridden
  | { type: "resetOverride"; part: string; target: ResetTarget }
  | { type: "resetDraft" }
  // Looks
  | { type: "saveLook"; name: string }
  | { type: "updateLook" }
  | { type: "renameLook"; component: string; look: string; name: string }
  | { type: "deleteLook"; component: string; look: string }
  // Styles. The new id is toId(name, Object.keys(styles), "style").
  | { type: "createStyle"; name: string } // starts as a copy of the active style
  | { type: "duplicateStyle"; style: string; name: string }
  | { type: "renameStyle"; style: string; name: string }
  | { type: "editStyle"; style: string; values: StyleValues }
  | { type: "deleteStyle"; style: string }; // ignored while styleUses() finds a use

const DEFAULT_STYLE = "warm-neutral";

export const emptyState: EditorState = {
  components: {},
  styles: {},
  looks: {},
  workspace: {
    view: "focus",
    grid: { group: "atom" },
    activeStyle: DEFAULT_STYLE,
    mode: "light",
    width: "full",
    zoom: 1,
    selected: 0,
    previews: [],
  },
  systemMode: "light",
};

export function reducer(state: EditorState, action: Action): EditorState {
  switch (action.type) {
    case "load":
      return load(state, action);

    case "view":
      return setWorkspace(state, {
        view: action.view,
        ...(action.view === "compare" && { previews: evenPreviews(state.workspace) }),
      });
    case "grid":
      return setWorkspace(state, { view: "grid", grid: action.target });
    case "activeStyle":
      return own(state.styles, action.style) ? setWorkspace(state, { activeStyle: action.style }) : state;
    case "mode":
      return setWorkspace(state, { mode: action.mode });
    case "systemMode":
      return state.systemMode === action.mode ? state : { ...state, systemMode: action.mode };
    case "width":
      return setWorkspace(state, { width: action.width });
    case "zoom":
      return setWorkspace(state, { zoom: Math.min(zoomLimits.max, Math.max(zoomLimits.min, action.zoom)) });

    case "select":
      return state.workspace.previews[action.preview] ? setWorkspace(state, { selected: action.preview }) : state;
    case "show":
      return setPreview(state, (preview) => {
        const component = own(state.components, action.component);
        if (!component || (action.look !== null && !findLook(state, action.component, action.look))) return preview;
        return {
          ...preview,
          component: action.component,
          look: action.look,
          state: preview.component === action.component ? preview.state : component.states[0],
        };
      });
    case "count": {
      const { previews, selected } = state.workspace;
      if (!previews[selected]) return state;
      const count = Math.max(2, 2 * Math.ceil(action.count / 2));
      const added = Array<Preview>(Math.max(0, count - previews.length)).fill(previews[selected]);
      return setWorkspace(state, {
        previews: [...previews.slice(0, count), ...added],
        selected: Math.min(selected, count - 1),
      });
    }

    case "variant":
      return editSetup(state, (setup, component) =>
        component.variants.includes(action.variant) ? { ...setup, variant: action.variant } : setup,
      );
    case "setting":
      return editSetup(state, (setup) => ({ ...setup, settings: { ...setup.settings, [action.name]: action.value } }));
    case "state":
      return setPreview(state, (preview) =>
        own(state.components, preview.component)?.states.includes(action.state)
          ? { ...preview, state: action.state }
          : preview,
      );
    case "override": {
      // Previews show a value before it is saved, so it has to be checked here as well as in the save route.
      const override = overrideSchema.safeParse(prune(action.override));
      if (!override.success) return state;
      return editOverride(state, action.part, (current) => ({
        style: override.data.style ?? current.style,
        values: mergeValues(current.values ?? {}, override.data.values ?? {}),
      }));
    }
    case "resetOverride":
      return editOverride(state, action.part, (current) => resetOverride(current, action.target));
    case "resetDraft":
      return setPreview(state, (preview) => withoutDraft(preview, draftKey(preview.component, preview.look)));

    case "saveLook": {
      const name = nameSchema.safeParse(action.name);
      const preview = state.workspace.previews[state.workspace.selected];
      const setup = preview && currentSetup(state, preview);
      if (!name.success || !setup) return state;
      const look = toId(name.data, Object.keys(own(state.looks, preview.component) ?? {}), "look");
      const saved = setLook(state, preview.component, look, { name: name.data, ...setup });
      // A draft may be left over from a look with the same id that was deleted outside the app.
      const cleared = removeDrafts(saved, draftKey(preview.component, look));
      return setPreview(cleared, (current) => ({ ...current, look }));
    }
    case "updateLook": {
      const preview = state.workspace.previews[state.workspace.selected];
      if (!preview || preview.look === null) return state;
      const key = draftKey(preview.component, preview.look);
      const look = findLook(state, preview.component, preview.look);
      const setup = currentSetup(state, preview);
      if (!look || !setup || !own(preview.drafts, key)) return state;
      const updated = setLook(state, preview.component, preview.look, { name: look.name, ...setup });
      return setPreview(updated, (current) => withoutDraft(current, key));
    }
    case "renameLook": {
      const name = nameSchema.safeParse(action.name);
      const look = findLook(state, action.component, action.look);
      return name.success && look ? setLook(state, action.component, action.look, { ...look, name: name.data }) : state;
    }
    case "deleteLook": {
      if (!findLook(state, action.component, action.look)) return state;
      const { [action.look]: _, ...rest } = state.looks[action.component];
      const deleted = { ...state, looks: { ...state.looks, [action.component]: rest } };
      const cleared = removeDrafts(deleted, draftKey(action.component, action.look));
      return setWorkspace(cleared, {
        previews: cleared.workspace.previews.map((preview) =>
          preview.component === action.component && preview.look === action.look ? { ...preview, look: null } : preview,
        ),
      });
    }

    case "createStyle":
      return addStyle(state, action.name, state.workspace.activeStyle);
    case "duplicateStyle":
      return addStyle(state, action.name, action.style);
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
    case "deleteStyle": {
      if (styleUses(action.style, state.workspace, state.looks).length > 0) return state;
      const { [action.style]: _, ...styles } = state.styles;
      return { ...state, styles };
    }

    default:
      return action satisfies never;
  }
}

// Reading

/** What a preview shows: its draft, else its look, else the component's defaults. Undefined for an unknown component. */
export function currentSetup(state: EditorState, preview: Pick<Preview, "component" | "look" | "drafts">): Setup | undefined {
  const component = own(state.components, preview.component);
  const draft = own(preview.drafts, draftKey(preview.component, preview.look));
  return component && (draft ? fitSetup(component, draft) : savedSetup(state, component, preview));
}

/** Whether a preview has changes of its own. A draft that matches its look or the defaults is dropped, so this means "differs". */
export function hasDraft(preview: Preview): boolean {
  return own(preview.drafts, draftKey(preview.component, preview.look)) !== undefined;
}

/** Light or dark, also when the workspace follows the system. */
function currentMode({ workspace, systemMode }: EditorState): Mode {
  return workspace.mode === "system" ? systemMode : workspace.mode;
}

/**
 * The complete state to send to a preview iframe. Grid passes previews that are not in the workspace,
 * and the styles modal passes its own style and mode.
 */
export function previewState(
  state: EditorState,
  preview: Pick<Preview, "component" | "look" | "drafts" | "state">,
  { style = state.workspace.activeStyle, mode = currentMode(state) }: { style?: string; mode?: Mode } = {},
): PreviewState | undefined {
  const component = own(state.components, preview.component);
  const setup = currentSetup(state, preview);
  if (!component || !setup) return undefined;
  return {
    component: preview.component,
    variant: setup.variant,
    state: preview.state,
    settings: Object.fromEntries(
      Object.entries(component.settings).map(([name, setting]) => [name, own(setup.settings, name) ?? setting.default]),
    ),
    mode,
    vars: styleVars(own(state.styles, style), setup.overrides, state.styles, mode),
  };
}

// Repair

/**
 * Points a workspace away from things that no longer exist. Drafts are kept even when their component or
 * look is gone, because a file that is broken for a moment must not cost you your changes.
 */
export function repairWorkspace({ components, styles, looks, workspace }: EditorState): Workspace {
  const [firstComponent] = Object.keys(components);
  let { grid, activeStyle, previews } = workspace;

  if (!own(styles, activeStyle)) {
    activeStyle = own(styles, DEFAULT_STYLE) ? DEFAULT_STYLE : (Object.keys(styles)[0] ?? activeStyle);
  }
  // With no components there is nothing to point at instead.
  if (firstComponent !== undefined) {
    if ("component" in grid && !own(components, grid.component)) grid = { group: "atom" };
    if (previews.length === 0) previews = [{ component: firstComponent, look: null, state: "", drafts: {} }];
    previews = previews.map((preview) => {
      const component = own(components, preview.component) ? preview.component : firstComponent;
      const look =
        component === preview.component && preview.look !== null && own(own(looks, component) ?? {}, preview.look)
          ? preview.look
          : null;
      const { states } = components[component];
      return { ...preview, component, look, state: states.includes(preview.state) ? preview.state : states[0] };
    });
  }

  const selected = Math.min(workspace.selected, Math.max(0, previews.length - 1));
  const repaired = { ...workspace, grid, activeStyle, previews, selected };
  if (repaired.view === "compare") repaired.previews = evenPreviews(repaired);
  return same(repaired, workspace) ? workspace : repaired;
}

// Helpers

function load(state: EditorState, files: Extract<Action, { type: "load" }>): EditorState {
  const styles = { ...state.styles };
  for (const [id, style] of Object.entries(files.styles ?? {})) {
    if (style) styles[id] = style;
    else delete styles[id];
  }
  const loaded = {
    ...state,
    components: files.components ?? state.components,
    styles,
    looks: { ...state.looks, ...files.looks },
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

/** Compare always shows an even number, so an odd one gets a copy of the selected preview. */
function evenPreviews({ previews, selected }: Workspace): Preview[] {
  return previews.length % 2 === 1 ? [...previews, previews[selected]] : previews;
}

function findLook(state: EditorState, component: string, look: string) {
  return own(own(state.looks, component) ?? {}, look);
}

function setLook(state: EditorState, component: string, look: string, value: Looks[string]): EditorState {
  if (same(value, findLook(state, component, look))) return state;
  return { ...state, looks: { ...state.looks, [component]: { ...own(state.looks, component), [look]: value } } };
}

function setStyle(state: EditorState, id: string, style: Style): EditorState {
  return same(style, own(state.styles, id)) ? state : { ...state, styles: { ...state.styles, [id]: style } };
}

function addStyle(state: EditorState, name: string, from: string): EditorState {
  const parsed = nameSchema.safeParse(name);
  const source = own(state.styles, from);
  if (!parsed.success || !source) return state;
  return setStyle(state, toId(parsed.data, Object.keys(state.styles), "style"), { ...source, name: parsed.data });
}

function savedSetup(state: EditorState, component: ComponentSettings, preview: Pick<Preview, "component" | "look">): Setup {
  const look = preview.look === null ? undefined : findLook(state, preview.component, preview.look);
  return fitSetup(component, look ?? { variant: component.variants[0], settings: {}, overrides: {} });
}

/** Drops what the component no longer has, and settings that equal their default. */
function fitSetup(component: ComponentSettings, { variant, settings, overrides }: Setup): Setup {
  return {
    variant: component.variants.includes(variant) ? variant : component.variants[0],
    settings: Object.fromEntries(
      Object.entries(settings).filter(([name, value]) => {
        const setting = own(component.settings, name);
        return setting && value !== setting.default && isValidSetting(setting, value);
      }),
    ),
    overrides,
  };
}

/** Writes the change to the selected preview's draft. A draft that ends up changing nothing is removed. */
function editSetup(state: EditorState, change: (setup: Setup, component: ComponentSettings) => Setup): EditorState {
  return setPreview(state, (preview) => {
    const component = own(state.components, preview.component);
    const setup = currentSetup(state, preview);
    if (!component || !setup) return preview;
    const changed = fitSetup(component, change(setup, component));
    if (same(changed, setup)) return preview;
    const key = draftKey(preview.component, preview.look);
    if (same(changed, savedSetup(state, component, preview))) return withoutDraft(preview, key);
    return { ...preview, drafts: { ...preview.drafts, [key]: changed } };
  });
}

function editOverride(state: EditorState, part: string, change: (override: Override) => Override): EditorState {
  return editSetup(state, (setup) => {
    const { component } = state.workspace.previews[state.workspace.selected];
    if (part !== "" && !own(partPaths(state.components, component), part)) return setup;
    const overrides = { ...setup.overrides, [part]: change(own(setup.overrides, part) ?? {}) };
    return { ...setup, overrides: prune(overrides) as Overrides };
  });
}

function resetOverride(override: Override, target: ResetTarget): Override {
  if (target === "style") return { ...override, style: undefined };
  const { colors, type } = override.values ?? {};
  if ("type" in target) return { ...override, values: { colors, type: { ...type, [target.type]: undefined } } };
  const color = target.mode ? { ...colors?.[target.color], [target.mode]: undefined } : undefined;
  return { ...override, values: { colors: { ...colors, [target.color]: color }, type } };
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

/** Without undefined values and objects that end up empty, so "nothing overridden" is always `{}`. */
function prune(value: object): object {
  return Object.fromEntries(
    Object.entries(value)
      .map(([key, item]) => [key, typeof item === "object" && item !== null ? prune(item) : item])
      .filter(([, item]) => item !== undefined && !(typeof item === "object" && Object.keys(item).length === 0)),
  );
}

/** Deep equality for stored data. Key order does not matter. */
function same(a: unknown, b: unknown): boolean {
  const sorted = (_: string, value: unknown) =>
    typeof value === "object" && value !== null && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value).sort(([x], [y]) => (x < y ? -1 : 1)))
      : value;
  return JSON.stringify(a, sorted) === JSON.stringify(b, sorted);
}
