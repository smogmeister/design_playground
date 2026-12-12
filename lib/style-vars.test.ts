import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { Style } from "./schema";
import { mergeValues, styleVars } from "./style-vars";

const style: Style = JSON.parse(readFileSync(new URL("../styles/warm-neutral.json", import.meta.url), "utf8"));

test("a style sets every variable, in its own mode", () => {
  const vars = styleVars(style, "light");
  assert.equal(Object.keys(vars).length, 16);
  assert.equal(vars["--pg-primary"], style.colors.primary.light);
  assert.equal(vars["--pg-on-primary"], style.colors["on-primary"].light);
  assert.equal(vars["--pg-font-heading"], "var(--pg-face-hanken-grotesk, system-ui), sans-serif");
  assert.equal(vars["--pg-base"], "1rem");
  assert.equal(vars["--pg-scale"], "1.25");
  assert.equal(vars["--pg-heading-weight"], "500");
  assert.equal(styleVars(style, "dark")["--pg-primary"], style.colors.primary.dark);
  assert.deepEqual(styleVars(undefined, "light"), {});
});

test("merging changes one mode of a colour and leaves the rest alone", () => {
  const merged = mergeValues(style, { colors: { primary: { light: "#333333" } }, type: { scale: 1.5 } });
  assert.deepEqual(merged.colors.primary, { light: "#333333", dark: style.colors.primary.dark });
  assert.deepEqual(merged.colors.accent, style.colors.accent);
  assert.deepEqual(merged.type, { ...style.type, scale: 1.5 });
});
