import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  componentSettingsSchema,
  looksSchema,
  overrideSchema,
  partPaths,
  saveBodySchema,
  styleSchema,
  styleUses,
  toId,
  workspaceSchema,
  type ComponentSettings,
  type Workspace,
} from "./schema";

const warmNeutral = JSON.parse(readFileSync(new URL("../styles/warm-neutral.json", import.meta.url), "utf8"));
const accepts = (schema: { safeParse(value: unknown): { success: boolean } }, value: unknown) => schema.safeParse(value).success;

test("names turn into safe ids", () => {
  assert.equal(toId("Warm Neutral", [], "style"), "warm-neutral");
  assert.equal(toId("  Café / Crème!  ", [], "style"), "cafe-creme");
  assert.equal(toId("../../etc/passwd", [], "style"), "etc-passwd");
  assert.match(toId("a ".repeat(60), [], "style"), /^[a-z0-9-]{1,40}$/);
});

test("taken names get the next free number", () => {
  assert.equal(toId("Quiet", ["quiet"], "look"), "quiet-2");
  assert.equal(toId("Quiet", ["quiet", "quiet-2"], "look"), "quiet-3");
});

test("names with no Latin letters fall back", () => {
  assert.equal(toId("温かい", [], "style"), "style");
  assert.equal(toId("🔥", ["look"], "look"), "look-2");
});

test("names Windows reserves for devices are avoided", () => {
  assert.equal(toId("Con", [], "style"), "con-2");
  assert.equal(toId("console", [], "style"), "console");
});

test("Warm Neutral is a valid style, and every colour is required", () => {
  assert.ok(accepts(styleSchema, warmNeutral));
  const { primary: _, ...colors } = warmNeutral.colors;
  assert.ok(!accepts(styleSchema, { ...warmNeutral, colors }));
  assert.ok(!accepts(styleSchema, { ...warmNeutral, colors: { ...warmNeutral.colors, shadow: warmNeutral.colors.primary } }));
});

test("CSS injection in colours, fonts and numbers is rejected", () => {
  for (const light of ["red", "#fff", "#12345g", "#222222;}", "#222222\n", "url(//evil.test)", "var(--x)", "#222222 url(x)"]) {
    assert.ok(!accepts(overrideSchema, { values: { colors: { primary: { light } } } }), light);
    const colors = { ...warmNeutral.colors, primary: { light, dark: "#000000" } };
    assert.ok(!accepts(styleSchema, { ...warmNeutral, colors }), light);
  }
  for (const headingFont of ["Arial", "system; } body { display: none", "url(//evil.test)", "constructor"]) {
    assert.ok(!accepts(overrideSchema, { values: { type: { headingFont } } }), headingFont);
    assert.ok(!accepts(styleSchema, { ...warmNeutral, type: { ...warmNeutral.type, headingFont } }), headingFont);
  }
  for (const baseSize of ["1rem", 0, 99, NaN, Infinity, null]) {
    assert.ok(!accepts(overrideSchema, { values: { type: { baseSize } } }), String(baseSize));
  }
});

test("an override can be a style, single values, or one mode of one colour", () => {
  assert.ok(accepts(overrideSchema, {}));
  assert.ok(accepts(overrideSchema, { style: "warm-neutral" }));
  assert.ok(accepts(overrideSchema, { values: { colors: { primary: { light: "#204060" } } } }));
  assert.ok(!accepts(overrideSchema, { style: "../x" }));
  assert.ok(!accepts(overrideSchema, { values: { colors: { nope: { light: "#204060" } } } }));
});

const settings = {
  name: "Card",
  group: "molecule",
  variants: ["stacked", "side-by-side"],
  settings: {
    padding: { section: "layout", type: "select", options: ["sm", "md", "lg"], default: "md" },
    title: { section: "content", type: "text", default: "Card title" },
  },
  states: ["default"],
  parts: { action: "button" },
  pairs: [["foreground", "surface"], ["muted", "surface"]],
} satisfies ComponentSettings;

test("the component contract from ARCHITECTURE.md is valid, and a default has to fit its setting", () => {
  assert.ok(accepts(componentSettingsSchema, settings));
  const padding = { ...settings.settings.padding, default: "huge" };
  assert.ok(!accepts(componentSettingsSchema, { ...settings, settings: { padding } }));
  assert.ok(!accepts(componentSettingsSchema, { ...settings, pairs: [["foreground", "nope"]] }));
});

test("part paths include nested parts, and a loop does not hang", () => {
  const component = (parts: Record<string, string>) => ({ ...settings, parts }) as ComponentSettings;
  const components = { hero: component({ card: "card", mainAction: "button" }), card: component({ action: "button" }), button: component({}) };
  assert.deepEqual(partPaths(components, "hero"), { card: "card", "card/action": "button", mainAction: "button" });
  assert.deepEqual(partPaths({ a: component({ b: "b" }), b: component({ a: "a" }) }, "a"), { b: "b", "b/a": "a" });
});

const workspace: Workspace = {
  view: "compare",
  grid: { group: "atom" },
  activeStyle: "warm-neutral",
  mode: "light",
  width: "full",
  zoom: 1,
  selected: 1,
  previews: [
    { component: "card", look: null, state: "default", drafts: { card: { variant: "stacked", settings: { padding: "lg" }, overrides: {} } } },
    {
      component: "card",
      look: "quiet",
      state: "default",
      drafts: {
        "card/quiet": {
          variant: "stacked",
          settings: {},
          overrides: { "": { style: "example" }, action: { values: { colors: { primary: { light: "#204060" } } } } },
        },
      },
    },
  ],
};

test("the workspace from ARCHITECTURE.md is valid, and unsafe keys are not", () => {
  assert.ok(accepts(workspaceSchema, workspace));
  assert.ok(!accepts(workspaceSchema, { ...workspace, activeStyle: "../x" }));
  const drafts = { "../x": { variant: "stacked", settings: {}, overrides: {} } };
  assert.ok(!accepts(workspaceSchema, { ...workspace, previews: [{ ...workspace.previews[0], drafts }] }));
});

test("uses of a style are found in the toolbar, looks and drafts", () => {
  const looks = { card: { loud: { name: "Loud", variant: "stacked", settings: {}, overrides: { action: { style: "example" } } } } };
  assert.ok(accepts(looksSchema, looks.card));
  assert.deepEqual(styleUses("warm-neutral", workspace, looks), [{ where: "toolbar" }]);
  assert.deepEqual(styleUses("example", workspace, looks), [
    { where: "look", component: "card", look: "loud" },
    { where: "draft", component: "card", look: "quiet", preview: 1 },
  ]);
  assert.deepEqual(styleUses("unused", workspace, looks), []);
});

test("a save needs a fingerprint or null", () => {
  const body = saveBodySchema(styleSchema);
  assert.ok(accepts(body, { base: null, data: warmNeutral }));
  assert.ok(accepts(body, { base: "a".repeat(64), data: warmNeutral }));
  assert.ok(!accepts(body, { base: "abc", data: warmNeutral }));
  assert.ok(!accepts(body, { data: warmNeutral }));
});
