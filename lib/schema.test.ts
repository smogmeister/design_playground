import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  componentSettingsSchema,
  looksSchema,
  saveBodySchema,
  styleSchema,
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
    const colors = { ...warmNeutral.colors, primary: { light, dark: "#000000" } };
    assert.ok(!accepts(styleSchema, { ...warmNeutral, colors }), light);
  }
  for (const headingFont of ["Arial", "system; } body { display: none", "url(//evil.test)", "constructor"]) {
    assert.ok(!accepts(styleSchema, { ...warmNeutral, type: { ...warmNeutral.type, headingFont } }), headingFont);
  }
  for (const baseSize of ["1rem", 0, 99, NaN, Infinity, null]) {
    assert.ok(!accepts(styleSchema, { ...warmNeutral, type: { ...warmNeutral.type, baseSize } }), String(baseSize));
  }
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
  pairs: [["foreground", "surface"], ["muted", "surface"]],
} satisfies ComponentSettings;

test("the component contract from ARCHITECTURE.md is valid, and a default has to fit its setting", () => {
  assert.ok(accepts(componentSettingsSchema, settings));
  const padding = { ...settings.settings.padding, default: "huge" };
  assert.ok(!accepts(componentSettingsSchema, { ...settings, settings: { padding } }));
  assert.ok(!accepts(componentSettingsSchema, { ...settings, pairs: [["foreground", "nope"]] }));
});

const workspace: Workspace = {
  view: "compare",
  grid: { group: "atom" },
  activeStyle: "warm-neutral",
  mode: "light",
  zoom: 1,
  selected: 1,
  previews: [
    { component: "card", look: null, state: "default", drafts: { card: { variant: "stacked", settings: { padding: "lg" } } } },
    {
      component: "card",
      look: "quiet",
      state: "default",
      drafts: {
        "card/quiet": { variant: "side-by-side", settings: {} },
      },
    },
  ],
};

test("the workspace from ARCHITECTURE.md is valid, and unsafe keys are not", () => {
  assert.ok(accepts(workspaceSchema, workspace));
  assert.ok(!accepts(workspaceSchema, { ...workspace, activeStyle: "../x" }));
  const drafts = { "../x": { variant: "stacked", settings: {} } };
  assert.ok(!accepts(workspaceSchema, { ...workspace, previews: [{ ...workspace.previews[0], drafts }] }));
});

test("a workspace saved with the removed width still loads, without it", () => {
  assert.deepEqual(workspaceSchema.parse({ ...workspace, width: "phone" }), workspace);
});

test("looks and drafts saved with the removed style overrides still load, without them", () => {
  const quiet = { name: "Quiet", variant: "stacked", settings: {} };
  const overrides = { "": { style: "example" } };
  assert.deepEqual(looksSchema.parse({ quiet: { ...quiet, overrides } }), { quiet });
  const [card] = workspace.previews;
  const previews = [{ ...card, drafts: { card: { ...card.drafts.card, overrides } } }];
  assert.deepEqual(workspaceSchema.parse({ ...workspace, previews }).previews, [card]);
});

test("a save needs a fingerprint or null", () => {
  const body = saveBodySchema(styleSchema);
  assert.ok(accepts(body, { base: null, data: warmNeutral }));
  assert.ok(accepts(body, { base: "a".repeat(64), data: warmNeutral }));
  assert.ok(!accepts(body, { base: "abc", data: warmNeutral }));
  assert.ok(!accepts(body, { data: warmNeutral }));
});
