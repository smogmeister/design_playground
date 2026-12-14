import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { componentInfoSchema, styleSchema, workspaceSchema, type Components, type Style, type Workspace } from "../lib/schema";
import { canUndoReset, currentSetup, emptyState, fullName, gridComponents, hasDraft, parentOf, previewState, reducer, repairWorkspace, type Action, type EditorState } from "./store";

const warmNeutral: Style = JSON.parse(readFileSync(new URL("../styles/warm-neutral.json", import.meta.url), "utf8"));
const other: Style = { ...warmNeutral, name: "Other", colors: { ...warmNeutral.colors, primary: { light: "#111111", dark: "#aaaaaa" } } };

const components: Components = {
  button: {
    group: "atom",
    variants: ["default"],
    settings: {
      size: { section: "layout", type: "select", options: ["default", "small"], default: "default" },
      wide: { section: "layout", type: "toggle", default: false },
      radius: { section: "appearance", type: "number", min: 0, max: 24, default: 12 },
      label: { section: "content", type: "text", default: "Save" },
    },
    states: ["default", "disabled"],
    pairs: [],
  },
  card: {
    group: "molecule",
    variants: ["stacked", "side-by-side"],
    settings: { padding: { section: "layout", type: "select", options: ["sm", "md", "lg"], default: "md" } },
    states: ["default"],
    pairs: [],
  },
};
const info = { button: { name: "Button" }, card: { name: "Card" } };

const run = (state: EditorState, ...actions: Action[]) => actions.reduce(reducer, state);
const start = run(emptyState, { type: "load", components, info, styles: { "warm-neutral": warmNeutral, other } });
const showCard: Action = { type: "show", component: "card" };
const showButton: Action = { type: "show", component: "button" };
const addQuiet: Action = { type: "addVariation", id: "card-quiet", from: "card", info: { name: "Quiet", variationOf: "card" } };
const padding = (value: string): Action => ({ type: "setting", name: "padding", value });

const selected = ({ workspace }: EditorState) => workspace.previews[workspace.selected];
const setup = (state: EditorState) => currentSetup(state, selected(state));
const shown = (state: EditorState) => previewState(state, selected(state))!;

/** Everything the store can produce has to be accepted by the save routes. */
function assertSavable(state: EditorState) {
  workspaceSchema.parse(state.workspace);
  Object.values(state.styles).forEach((style) => styleSchema.parse(style));
  Object.values(state.info).forEach((info) => componentInfoSchema.parse(info));
}

test("a first start shows the first component with its defaults", () => {
  assert.equal(start.workspace.previews.length, 1);
  assert.deepEqual(shown(start).settings, { size: "default", wide: false, radius: 12, label: "Save" });
  assert.equal(shown(start).variant, "default");
  assert.equal(shown(start).state, "default");
  assertSavable(start);
});

test("the first change creates a draft, switching away and back keeps it, and reset removes it", () => {
  assert.ok(!hasDraft(selected(start)));
  const changed = run(start, { type: "setting", name: "label", value: "Send" });
  assert.ok(hasDraft(selected(changed)));
  assert.equal(shown(changed).settings.label, "Send");

  const away = run(changed, showCard);
  assert.ok(!hasDraft(selected(away)));
  const back = run(away, showButton);
  assert.equal(shown(back).settings.label, "Send");

  const reset = run(back, { type: "resetDraft" });
  assert.ok(!hasDraft(selected(reset)));
  assert.equal(shown(reset).settings.label, "Save");
});

test("a reset can be undone until the preview changes again", () => {
  const undo: Action = { type: "undoReset" };
  const changed = run(start, { type: "setting", name: "label", value: "Send" });
  assert.equal(run(changed, undo), changed, "nothing was reset");
  assert.equal(run(start, { type: "resetDraft" }), start, "there was nothing to reset");

  const reset = run(changed, { type: "resetDraft" });
  assert.ok(canUndoReset(run(reset, { type: "mode", mode: "dark" })));
  const undone = run(reset, undo);
  assert.equal(shown(undone).settings.label, "Send");
  assert.ok(!canUndoReset(undone));
  assertSavable(reset);

  const later = run(reset, { type: "setting", name: "wide", value: true });
  assert.ok(!canUndoReset(later));
  assert.equal(run(later, undo), later);
});

test("Grid always holds the selected component", () => {
  const card: Action = { type: "grid", target: { component: "card" } };
  const picked = run(start, card);
  assert.equal(selected(picked).component, "card");
  assert.equal(selected(run(start, { type: "grid", target: { group: "molecule" } })).component, "card");

  // Going back to Grid with another component than it showed last time, and a file saved like that.
  const elsewhere = run(picked, { type: "view", view: "focus" }, showButton);
  assert.deepEqual(run(elsewhere, { type: "view", view: "grid" }).workspace.grid, { component: "button" });
  const saved: Workspace = { ...elsewhere.workspace, view: "grid" };
  assert.deepEqual(run(start, { type: "load", workspace: saved }).workspace.grid, { component: "button" });

  // A variation is already there, so nothing changes for it. An empty group stays empty.
  const quiet = run(start, addQuiet, card);
  assert.equal(selected(quiet).component, "card-quiet");
  assert.deepEqual(gridComponents(quiet), ["card", "card-quiet"]);
  const empty = run(start, { type: "grid", target: { group: "organism" } });
  assert.deepEqual(empty.workspace.grid, { group: "organism" });
  assertSavable(empty);
});

test("a component can be renamed, also one without a component.json, and blank names are ignored", () => {
  const rename = (component: string, name: string): Action => ({ type: "renameComponent", component, name });
  const renamed = run(start, addQuiet, rename("card", " Tile "), rename("card-quiet", "Calm"));
  assert.deepEqual(renamed.info.card, { name: "Tile" });
  assert.deepEqual(renamed.info["card-quiet"], { name: "Calm", variationOf: "card" });
  assert.equal(fullName(renamed, "card-quiet"), "Tile: Calm");
  assertSavable(renamed);
  assert.equal(run(start, rename("card", " ")), start);
  assert.equal(run(start, rename("gone", "X")), start);
  const nameless = run(start, { type: "load", info: { card: null } });
  assert.equal(fullName(nameless, "card"), "card");
  assert.deepEqual(run(nameless, rename("card", "Card")).info.card, { name: "Card" });
});

test("a variation opens looking like the component it was made from, and then changes on its own", () => {
  const old = { "card-quiet": { variant: "stacked", settings: { padding: "sm" } } }; // from one deleted earlier
  const before = run(start, { type: "load", workspace: { ...start.workspace, previews: [{ ...selected(start), drafts: old }] } });
  const plain = run(before, addQuiet);
  assert.equal(selected(plain).component, "card-quiet");
  assert.ok(!hasDraft(selected(plain)));

  const copied = run(before, showCard, padding("lg"), showButton, addQuiet);
  assert.equal(shown(copied).settings.padding, "lg");
  const changed = run(copied, padding("sm"));
  assert.equal(shown(changed).settings.padding, "sm");
  assert.equal(shown(run(changed, showCard)).settings.padding, "lg");
  assertSavable(changed);
});

test("Grid changes the variant of a component that the preview doesn't show", () => {
  const before = run(start, showCard, padding("lg"), showButton);
  const changed = run(before, { type: "variant", variant: "side-by-side", component: "card" });
  assert.equal(selected(changed).component, "button");
  assert.deepEqual(setup(run(changed, showCard)), { variant: "side-by-side", settings: { padding: "lg" } });
  assert.equal(run(before, { type: "variant", variant: "gone", component: "card" }), before);
  assert.equal(run(before, { type: "variant", variant: "stacked", component: "gone" }), before);
  assertSavable(changed);
});

test("removing a variation shows its component instead, everywhere, and drops its settings", () => {
  const two = run(start, addQuiet, padding("lg"), { type: "view", view: "compare" }, { type: "grid", target: { component: "card-quiet" } });
  const { "card-quiet": _, ...left } = two.components;
  // The folder can be seen to disappear before the server has answered.
  for (const state of [two, run(two, { type: "load", components: left })]) {
    const removed = run(state, { type: "removeComponent", component: "card-quiet" });
    assert.deepEqual(removed.workspace.previews.map(({ component, drafts }) => ({ component, drafts })), [
      { component: "card", drafts: {} },
      { component: "card", drafts: {} },
    ]);
    assert.deepEqual(removed.workspace.grid, { component: "card" });
    assert.deepEqual(Object.keys(removed.components), ["button", "card"]);
    assert.deepEqual(removed.info, info);
  }
});

test("removing a component shows another one, and the last one leaves nothing to show", () => {
  const before = run(start, showCard, padding("lg"), { type: "grid", target: { component: "card" } });
  const removed = run(before, { type: "removeComponent", component: "card" });
  assert.deepEqual(selected(removed), { component: "button", state: "default", drafts: {} });
  assert.deepEqual(removed.workspace.grid, { group: "atom" });
  assertSavable(removed);
  const empty = run(removed, { type: "removeComponent", component: "button" });
  assert.equal(previewState(empty, selected(empty)), undefined);
  assertSavable(empty);
});

test("a variation of nothing, or of a variation, stands on its own", () => {
  const load = (variationOf: string) => run(start, addQuiet, { type: "load", info: { button: { name: "Button", variationOf } } });
  assert.equal(parentOf(load("card"), "button"), "card");
  for (const id of ["gone", "card-quiet", "button"]) assert.equal(parentOf(load(id), "button"), undefined, id);
});

test("a setting changed back to its default is no longer stored", () => {
  const changed = run(start, { type: "setting", name: "label", value: "Send" }, { type: "setting", name: "radius", value: 8 });
  assert.deepEqual(setup(changed)?.settings, { label: "Send", radius: 8 });
  const one = run(changed, { type: "setting", name: "radius", value: 12 });
  assert.deepEqual(setup(one)?.settings, { label: "Send" });
  const none = run(one, { type: "setting", name: "label", value: "Save" });
  assert.ok(!hasDraft(selected(none)), "nothing differs, so there is no draft");
});

test("values a component does not allow are ignored", () => {
  for (const action of [
    { type: "setting", name: "size", value: "huge" },
    { type: "setting", name: "radius", value: 99 },
    { type: "setting", name: "wide", value: "yes" },
    { type: "setting", name: "constructor", value: "x" },
    { type: "variant", variant: "nope" },
    { type: "state", state: "nope" },
    { type: "show", component: "nope" },
    { type: "select", preview: 7 },
    { type: "activeStyle", style: "nope" },
  ] satisfies Action[]) {
    assert.equal(run(start, action), start, JSON.stringify(action));
  }
});

test("Compare shows at least two previews, new ones copy the selected one, and any can be removed", () => {
  const two = run(start, showCard, { type: "view", view: "compare" });
  assert.deepEqual(two.workspace.previews.map((preview) => preview.component), ["card", "card"]);
  const changed = run(two, { type: "select", preview: 1 }, padding("lg"));
  assert.ok(!hasDraft(changed.workspace.previews[0]), "only the selected preview changes");
  const three = run(changed, { type: "addPreview" });
  assert.deepEqual(three.workspace.previews.map(hasDraft), [false, true, true]);
  assert.equal(run(three, { type: "load", workspace: three.workspace }).workspace.previews.length, 3, "also after a reload");

  const remove = (preview: number): Action => ({ type: "removePreview", preview });
  const first = run(three, remove(0));
  assert.deepEqual(first.workspace.previews.map(hasDraft), [true, true]);
  assert.equal(first.workspace.selected, 0, "the same preview stays selected");
  assert.equal(run(three, { type: "select", preview: 2 }, remove(2)).workspace.selected, 1);
  assert.equal(run(three, remove(9)), three);
  assert.equal(run(two, remove(0)), two);
});

test("styles can be added, renamed and edited", () => {
  const state = run(
    start,
    { type: "addStyle", id: "style", from: "warm-neutral", name: "温かい" },
    { type: "addStyle", id: "other-2", from: "other", name: "Other" },
    { type: "renameStyle", style: "other", name: "Loud" },
    { type: "editStyle", style: "other", values: { colors: { accent: { light: "#123456" } }, type: { scale: 1.5 } } },
  );
  assert.deepEqual(state.styles.style, { ...warmNeutral, name: "温かい" });
  assert.deepEqual(state.styles["other-2"], other);
  assert.equal(state.styles.other.name, "Loud");
  assert.deepEqual(state.styles.other.colors.accent, { light: "#123456", dark: warmNeutral.colors.accent.dark });
  assert.equal(state.styles.other.type.scale, 1.5);
  assert.equal(run(start, { type: "editStyle", style: "other", values: { type: { scale: 99 } } }), start);
  assert.equal(run(start, { type: "addStyle", id: "other", from: "warm-neutral", name: "Other" }), start, "never replaces a style");
  assertSavable(state);
});

test("a colour can be renamed, and a blank name brings back the default", () => {
  const rename = (name: string): Action => ({ type: "renameColor", style: "other", color: "primary", name });
  const renamed = run(start, rename(" Ink "));
  assert.deepEqual(renamed.styles.other, { ...other, colorNames: { primary: "Ink" } });
  assert.equal(run(renamed, rename("x".repeat(61))), renamed);
  assert.deepEqual(run(renamed, rename(" ")).styles.other, other);
  assertSavable(renamed);
});

test("the active style cannot be deleted", () => {
  const remove: Action = { type: "deleteStyle", style: "other" };
  const inToolbar = run(start, { type: "activeStyle", style: "other" });
  assert.equal(run(inToolbar, remove), inToolbar);
  assert.deepEqual(Object.keys(run(start, remove).styles), ["warm-neutral"]);
});

test("what no longer exists falls back, and the rest is kept", () => {
  const drafts = {
    card: { variant: "gone", settings: { padding: "lg", gone: 1 } },
    gone: { variant: "x", settings: {} },
  };
  const workspace: Workspace = {
    ...start.workspace,
    view: "focus",
    grid: { component: "gone" },
    activeStyle: "gone",
    mode: "dark",
    zoom: 0.5,
    selected: 9,
    previews: [
      { component: "gone", state: "gone", drafts },
      { component: "card", state: "gone", drafts },
      { component: "card", state: "default", drafts },
    ],
  };
  const loaded = run(start, { type: "load", workspace });
  assert.deepEqual(loaded.workspace, {
    ...workspace,
    grid: { group: "atom" },
    activeStyle: "warm-neutral",
    selected: 2,
    previews: [
      { component: "button", state: "default", drafts },
      { component: "card", state: "default", drafts },
      { component: "card", state: "default", drafts },
    ],
  });
  // The draft's missing variant, setting and style fall back, and its valid setting stays.
  const card = previewState(loaded, loaded.workspace.previews[1])!;
  assert.equal(card.variant, "stacked");
  assert.deepEqual(card.settings, { padding: "lg" });
  assert.equal(card.vars["--pg-primary"], warmNeutral.colors.primary.dark);
});

test("a workspace with nothing to repair stays the same object, also with no components", () => {
  assert.equal(repairWorkspace(start), start.workspace);
  assert.equal(repairWorkspace(emptyState), emptyState.workspace);
});

test("system mode follows the computer, also after files are read again", () => {
  const primary = (state: EditorState) => [shown(state).mode, shown(state).vars["--pg-primary"]];
  const { light, dark } = warmNeutral.colors.primary;
  const system = run(start, { type: "mode", mode: "system" });
  assert.deepEqual(primary(system), ["light", light]);
  assertSavable(system);

  const darkSystem = run(system, { type: "systemMode", mode: "dark" });
  assert.deepEqual(primary(darkSystem), ["dark", dark]);
  assert.equal(darkSystem.workspace, system.workspace); // so nothing is saved
  assert.deepEqual(primary(run(darkSystem, { type: "load", workspace: system.workspace })), ["dark", dark]);
  assert.deepEqual(primary(run(darkSystem, { type: "mode", mode: "light" })), ["light", light]);
});

test("loading some files leaves the others alone, and null removes a style", () => {
  const changed = run(start, { type: "setting", name: "label", value: "Send" });
  const loaded = run(changed, { type: "load", styles: { other: null } });
  assert.deepEqual(Object.keys(loaded.styles), ["warm-neutral"]);
  assert.equal(loaded.workspace, changed.workspace);
  assert.equal(loaded.info.card, changed.info.card);
});

test("only files that change get a new object", () => {
  const changed = run(start, { type: "setting", name: "label", value: "Send" });
  assert.equal(changed.styles, start.styles);
  assert.equal(changed.info.card, start.info.card);
  const edited = run(start, { type: "editStyle", style: "other", values: { type: { scale: 1.5 } } });
  assert.equal(edited.workspace, start.workspace);
  assert.equal(edited.styles["warm-neutral"], start.styles["warm-neutral"]);
  assert.equal(run(start, { type: "mode", mode: "light" }), start);
});
