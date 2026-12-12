import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { looksSchema, styleSchema, workspaceSchema, type Components, type Style, type Workspace } from "../lib/schema";
import { currentSetup, emptyState, hasDraft, previewState, reducer, repairWorkspace, type Action, type EditorState } from "./store";

const warmNeutral: Style = JSON.parse(readFileSync(new URL("../styles/warm-neutral.json", import.meta.url), "utf8"));
const other: Style = { ...warmNeutral, name: "Other", colors: { ...warmNeutral.colors, primary: { light: "#111111", dark: "#aaaaaa" } } };

const components: Components = {
  button: {
    name: "Button",
    group: "atom",
    variants: ["default"],
    settings: {
      size: { section: "layout", type: "select", options: ["default", "small"], default: "default" },
      wide: { section: "layout", type: "toggle", default: false },
      radius: { section: "appearance", type: "number", min: 0, max: 24, default: 12 },
      label: { section: "content", type: "text", default: "Save" },
    },
    states: ["default", "disabled"],
    parts: {},
    pairs: [],
  },
  card: {
    name: "Card",
    group: "molecule",
    variants: ["stacked", "side-by-side"],
    settings: { padding: { section: "layout", type: "select", options: ["sm", "md", "lg"], default: "md" } },
    states: ["default"],
    parts: { action: "button" },
    pairs: [],
  },
};
const looks = { card: { quiet: { name: "Quiet", variant: "stacked", settings: { padding: "sm" }, overrides: {} } } };

const run = (state: EditorState, ...actions: Action[]) => actions.reduce(reducer, state);
const start = run(emptyState, { type: "load", components, looks, styles: { "warm-neutral": warmNeutral, other } });
const showQuiet: Action = { type: "show", component: "card", look: "quiet" };
const showCard: Action = { type: "show", component: "card", look: null };
const showButton: Action = { type: "show", component: "button", look: null };
const padding = (value: string): Action => ({ type: "setting", name: "padding", value });

const selected = ({ workspace }: EditorState) => workspace.previews[workspace.selected];
const setup = (state: EditorState) => currentSetup(state, selected(state));
const shown = (state: EditorState) => previewState(state, selected(state))!;

/** Everything the store can produce has to be accepted by the save routes. */
function assertSavable(state: EditorState) {
  workspaceSchema.parse(state.workspace);
  Object.values(state.styles).forEach((style) => styleSchema.parse(style));
  Object.values(state.looks).forEach((componentLooks) => looksSchema.parse(componentLooks));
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

test("each look keeps its own draft, and the look itself does not change", () => {
  const changed = run(start, showQuiet, padding("lg"), showCard, { type: "variant", variant: "side-by-side" }, showQuiet);
  assert.deepEqual(setup(changed), { variant: "stacked", settings: { padding: "lg" }, overrides: {} });
  assert.deepEqual(setup(run(changed, showCard)), { variant: "side-by-side", settings: {}, overrides: {} });
  assert.equal(changed.looks, start.looks);
});

test('"Update look" changes the look and removes the draft', () => {
  const updated = run(start, showQuiet, padding("lg"), { type: "updateLook" });
  assert.deepEqual(updated.looks.card.quiet, { name: "Quiet", variant: "stacked", settings: { padding: "lg" }, overrides: {} });
  assert.ok(!hasDraft(selected(updated)));
  assert.equal(shown(updated).settings.padding, "lg");
  assert.equal(run(start, showCard, padding("lg"), { type: "updateLook" }).looks, start.looks, "only works on a look");
});

test('"Save as look" stores the setup under a free id, opens it, and keeps the draft it came from', () => {
  const saved = run(start, showCard, padding("lg"), { type: "saveLook", name: " Quiet " });
  assert.deepEqual(saved.looks.card["quiet-2"], { name: "Quiet", variant: "stacked", settings: { padding: "lg" }, overrides: {} });
  assert.equal(selected(saved).look, "quiet-2");
  assert.ok(!hasDraft(selected(saved)));
  assert.equal(shown(run(saved, showCard)).settings.padding, "lg");
  assert.equal(run(start, { type: "saveLook", name: "  " }), start);
  assertSavable(saved);
});

test("deleting a look removes its drafts and closes it everywhere; renaming keeps its id", () => {
  const two = run(start, showQuiet, padding("lg"), { type: "view", view: "compare" });
  const deleted = run(two, { type: "deleteLook", component: "card", look: "quiet" });
  assert.deepEqual(deleted.looks.card, {});
  assert.deepEqual(deleted.workspace.previews.map(({ look, drafts }) => ({ look, drafts })), [
    { look: null, drafts: {} },
    { look: null, drafts: {} },
  ]);
  const renamed = run(start, { type: "renameLook", component: "card", look: "quiet", name: "Calm" });
  assert.equal(renamed.looks.card.quiet.name, "Calm");
});

test("a setting changed back to its default is no longer stored", () => {
  const changed = run(start, { type: "setting", name: "label", value: "Send" }, { type: "setting", name: "radius", value: 8 });
  assert.deepEqual(setup(changed)?.settings, { label: "Send", radius: 8 });
  const one = run(changed, { type: "setting", name: "radius", value: 12 });
  assert.deepEqual(setup(one)?.settings, { label: "Send" });
  const none = run(one, { type: "setting", name: "label", value: "Save" });
  assert.ok(!hasDraft(selected(none)), "nothing differs, so there is no draft");
});

test("back to the default on a look is a change to that look", () => {
  const changed = run(start, showQuiet, padding("md"));
  assert.ok(hasDraft(selected(changed)));
  assert.deepEqual(setup(changed)?.settings, {});
  assert.equal(shown(changed).settings.padding, "md");
});

test("values a component does not allow are ignored", () => {
  for (const action of [
    { type: "setting", name: "size", value: "huge" },
    { type: "setting", name: "radius", value: 99 },
    { type: "setting", name: "wide", value: "yes" },
    { type: "setting", name: "constructor", value: "x" },
    { type: "variant", variant: "nope" },
    { type: "state", state: "nope" },
    { type: "show", component: "nope", look: null },
    { type: "show", component: "card", look: "nope" },
    { type: "select", preview: 7 },
    { type: "activeStyle", style: "nope" },
    { type: "override", part: "nope", override: { style: "other" } },
    { type: "override", part: "", override: { values: { colors: { primary: { light: "red; }" } } } } },
  ] satisfies Action[]) {
    assert.equal(run(start, action), start, JSON.stringify(action));
  }
});

test("overrides add up, and each value resets by itself", () => {
  const primary = (light: string): Action => ({ type: "override", part: "action", override: { values: { colors: { primary: { light } } } } });
  const changed = run(
    start,
    showCard,
    primary("#333333"),
    { type: "override", part: "action", override: { values: { colors: { primary: { dark: "#cccccc" } }, type: { baseSize: 1.25 } } } },
    { type: "override", part: "", override: { style: "other" } },
  );
  assert.deepEqual(setup(changed)?.overrides, {
    action: { values: { colors: { primary: { light: "#333333", dark: "#cccccc" } }, type: { baseSize: 1.25 } } },
    "": { style: "other" },
  });
  assert.deepEqual(shown(changed).vars.action, { "--pg-primary": "#333333", "--pg-base": "1.25rem" });
  assert.equal(shown(changed).vars[""]["--pg-primary"], "#111111");
  assertSavable(changed);

  const reset = run(
    changed,
    { type: "resetOverride", part: "action", target: { color: "primary", mode: "light" } },
    { type: "resetOverride", part: "action", target: { type: "baseSize" } },
    { type: "resetOverride", part: "", target: "style" },
  );
  assert.deepEqual(setup(reset)?.overrides, { action: { values: { colors: { primary: { dark: "#cccccc" } } } } });
  const all = run(reset, { type: "resetOverride", part: "action", target: { color: "primary" } });
  assert.ok(!hasDraft(selected(all)));
});

test("Compare shows an even number, and new previews copy the selected one", () => {
  const two = run(start, showQuiet, { type: "view", view: "compare" });
  assert.deepEqual(two.workspace.previews.map((preview) => preview.look), ["quiet", "quiet"]);
  const changed = run(two, { type: "select", preview: 1 }, padding("lg"));
  assert.ok(!hasDraft(changed.workspace.previews[0]), "only the selected preview changes");
  const four = run(changed, { type: "count", count: 3 });
  assert.equal(four.workspace.previews.length, 4);
  assert.ok(hasDraft(four.workspace.previews[3]));
  const fewer = run(four, { type: "select", preview: 3 }, { type: "count", count: 2 });
  assert.equal(fewer.workspace.previews.length, 2);
  assert.equal(fewer.workspace.selected, 1);
});

test("styles can be created, duplicated, renamed and edited", () => {
  const state = run(
    start,
    { type: "createStyle", name: "温かい" },
    { type: "duplicateStyle", style: "other", name: "Other" },
    { type: "renameStyle", style: "other", name: "Loud" },
    { type: "editStyle", style: "other", values: { colors: { accent: { light: "#123456" } }, type: { scale: 1.5 } } },
  );
  assert.deepEqual(state.styles.style, { ...warmNeutral, name: "温かい" });
  assert.deepEqual(state.styles["other-2"], other);
  assert.equal(state.styles.other.name, "Loud");
  assert.deepEqual(state.styles.other.colors.accent, { light: "#123456", dark: warmNeutral.colors.accent.dark });
  assert.equal(state.styles.other.type.scale, 1.5);
  assert.equal(run(start, { type: "editStyle", style: "other", values: { type: { scale: 99 } } }), start);
  assertSavable(state);
});

test("a style in use cannot be deleted", () => {
  const remove: Action = { type: "deleteStyle", style: "other" };
  const inDraft = run(start, { type: "override", part: "", override: { style: "other" } });
  assert.equal(run(inDraft, remove), inDraft);
  const inToolbar = run(start, { type: "activeStyle", style: "other" });
  assert.equal(run(inToolbar, remove), inToolbar);
  assert.deepEqual(Object.keys(run(start, remove).styles), ["warm-neutral"]);
});

test("what no longer exists falls back, and the rest is kept", () => {
  const drafts = {
    card: { variant: "gone", settings: { padding: "lg", gone: 1 }, overrides: { "": { style: "gone" } } },
    gone: { variant: "x", settings: {}, overrides: {} },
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
      { component: "gone", look: "quiet", state: "gone", drafts },
      { component: "card", look: "gone", state: "gone", drafts },
      { component: "card", look: "quiet", state: "default", drafts },
    ],
  };
  const loaded = run(start, { type: "load", workspace });
  assert.deepEqual(loaded.workspace, {
    ...workspace,
    grid: { group: "atom" },
    activeStyle: "warm-neutral",
    selected: 2,
    previews: [
      { component: "button", look: null, state: "default", drafts },
      { component: "card", look: null, state: "default", drafts },
      { component: "card", look: "quiet", state: "default", drafts },
    ],
  });
  // The draft's missing variant, setting and style fall back, and its valid setting stays.
  const card = previewState(loaded, loaded.workspace.previews[1])!;
  assert.equal(card.variant, "stacked");
  assert.deepEqual(card.settings, { padding: "lg" });
  assert.equal(card.vars[""]["--pg-primary"], warmNeutral.colors.primary.dark);
});

test("a workspace with nothing to repair stays the same object, also with no components", () => {
  assert.equal(repairWorkspace(start), start.workspace);
  assert.equal(repairWorkspace(emptyState), emptyState.workspace);
});

test("system mode follows the computer, also after files are read again", () => {
  const primary = (state: EditorState) => [shown(state).mode, shown(state).vars[""]["--pg-primary"]];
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
  assert.equal(loaded.looks.card, changed.looks.card);
});

test("only files that change get a new object", () => {
  const changed = run(start, { type: "setting", name: "label", value: "Send" });
  assert.equal(changed.styles, start.styles);
  assert.equal(changed.looks, start.looks);
  const edited = run(start, { type: "editStyle", style: "other", values: { type: { scale: 1.5 } } });
  assert.equal(edited.workspace, start.workspace);
  assert.equal(edited.styles["warm-neutral"], start.styles["warm-neutral"]);
  assert.equal(run(start, { type: "mode", mode: "light" }), start);
});
