import assert from "node:assert/strict";
import { test } from "node:test";
import { contrast } from "./contrast";

// Copied from DESIGN_SYSTEM.md, so editing a style in the app can't break this test.
const light = {
  background: "#FDFBF9",
  surface: "#F6F3EF",
  foreground: "#272522",
  muted: "#68625A",
  primary: "#1B1916",
  "on-primary": "#FCFAF7",
  accent: "#564B3C",
  "on-accent": "#FCFAF7",
  error: "#A43C30",
  "on-error": "#FCFAF7",
};
const dark: typeof light = {
  background: "#161412",
  surface: "#211F1C",
  foreground: "#E9E5E0",
  muted: "#A8A29A",
  primary: "#F3EFEA",
  "on-primary": "#1B1916",
  accent: "#C9BCAB",
  "on-accent": "#1B1916",
  error: "#E79A8D",
  "on-error": "#1B1916",
};
const table = [
  ["foreground", "background", "14.81", "14.65"],
  ["foreground", "surface", "13.82", "13.11"],
  ["muted", "background", "5.84", "7.26"],
  ["muted", "surface", "5.45", "6.50"],
  ["accent", "background", "8.24", "9.86"],
  ["accent", "surface", "7.69", "8.82"],
  ["error", "background", "6.23", "8.23"],
  ["error", "surface", "5.81", "7.36"],
  ["on-primary", "primary", "16.84", "15.32"],
  ["on-accent", "accent", "8.17", "9.41"],
  ["on-error", "error", "6.17", "7.86"],
] as const;

test("gives the ratios in the design system's table", () => {
  for (const [text, background, inLight, inDark] of table) {
    assert.equal(contrast(light[text], light[background]).toFixed(2), inLight, `${text} on ${background}, light`);
    assert.equal(contrast(dark[text], dark[background]).toFixed(2), inDark, `${text} on ${background}, dark`);
  }
});

test("runs from 1 to 21, in either order", () => {
  assert.equal(contrast("#777777", "#777777"), 1);
  assert.equal(contrast("#000000", "#ffffff"), 21);
  assert.equal(contrast("#FFFFFF", "#000000"), 21);
});
