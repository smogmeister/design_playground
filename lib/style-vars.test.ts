import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { Style } from "./schema";
import { styleVars } from "./style-vars";

const active: Style = JSON.parse(readFileSync(new URL("../styles/warm-neutral.json", import.meta.url), "utf8"));
const other: Style = {
  name: "Other",
  colors: { ...active.colors, primary: { light: "#111111", dark: "#aaaaaa" }, accent: { light: "#222222", dark: "#bbbbbb" } },
  type: { ...active.type, headingFont: "source-serif-4", scale: 1.5 },
};
const styles = { active, other };

test("with no override, the active style sets every variable", () => {
  const vars = styleVars(active, {}, styles, "light");
  assert.deepEqual(Object.keys(vars), [""]);
  assert.equal(Object.keys(vars[""]).length, 16);
  assert.equal(vars[""]["--pg-primary"], active.colors.primary.light);
  assert.equal(vars[""]["--pg-on-primary"], active.colors["on-primary"].light);
  assert.equal(vars[""]["--pg-font-heading"], "var(--pg-face-hanken-grotesk, system-ui), sans-serif");
  assert.equal(vars[""]["--pg-base"], "1rem");
  assert.equal(vars[""]["--pg-scale"], "1.25");
  assert.equal(vars[""]["--pg-heading-weight"], "500");
  assert.equal(styleVars(active, {}, styles, "dark")[""]["--pg-primary"], active.colors.primary.dark);
});

test("another style beats the active one, and single values beat both", () => {
  const override = { style: "other", values: { colors: { primary: { light: "#333333", dark: "#cccccc" } }, type: { scale: 1.2 } } };
  const vars = styleVars(active, { "": override }, styles, "light")[""];
  assert.equal(vars["--pg-primary"], "#333333", "single value");
  assert.equal(vars["--pg-scale"], "1.2", "single value");
  assert.equal(vars["--pg-accent"], "#222222", "other style");
  assert.equal(vars["--pg-font-heading"], "var(--pg-face-source-serif-4, serif), serif", "other style");
  assert.equal(vars["--pg-muted"], active.colors.muted.light, "same in both styles");
});

test("a colour overridden in one mode leaves the other mode alone", () => {
  const values = { colors: { primary: { light: "#333333" } } };
  assert.equal(styleVars(active, { "": { values } }, styles, "light")[""]["--pg-primary"], "#333333");
  assert.equal(styleVars(active, { "": { values } }, styles, "dark")[""]["--pg-primary"], active.colors.primary.dark);
  assert.equal(styleVars(active, { "": { style: "other", values } }, styles, "dark")[""]["--pg-primary"], "#aaaaaa");
  assert.deepEqual(styleVars(active, { action: { values } }, styles, "dark").action, {});
});

test("a part gets only the values it overrides", () => {
  const values = { colors: { primary: { light: "#333333" } }, type: { baseSize: 1.25 } };
  const vars = styleVars(active, { action: { values }, "card/action": { style: "other" } }, styles, "light");
  assert.deepEqual(vars.action, { "--pg-primary": "#333333", "--pg-base": "1.25rem" });
  assert.equal(Object.keys(vars["card/action"]).length, 16);
  assert.equal(vars["card/action"]["--pg-primary"], "#111111");
  assert.equal(vars[""]["--pg-primary"], active.colors.primary.light);
});

test("a missing style is skipped, and the single values still count", () => {
  const override = { style: "gone", values: { colors: { primary: { light: "#333333" } } } };
  const vars = styleVars(active, { "": override, action: override }, styles, "light");
  assert.equal(vars[""]["--pg-primary"], "#333333");
  assert.equal(vars[""]["--pg-accent"], active.colors.accent.light);
  assert.deepEqual(vars.action, { "--pg-primary": "#333333" });
  assert.deepEqual(styleVars(active, { action: { style: "constructor" } }, styles, "light").action, {});
});
