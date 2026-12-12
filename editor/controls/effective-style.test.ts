import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { Overrides, Style } from "../../lib/schema";
import { effectiveStyle } from "./effective-style";

const read = (id: string): Style => JSON.parse(readFileSync(new URL(`../../styles/${id}.json`, import.meta.url), "utf8"));
const active = read("warm-neutral");
const moss = read("moss");
const primary = (overrides: Overrides, part: string) => effectiveStyle(active, overrides, { moss }, part).colors.primary;
const light = (color: string) => ({ values: { colors: { primary: { light: color } } } });

test("a part gets its component's overrides, and its own win", () => {
  const { dark } = active.colors.primary;
  assert.deepEqual(primary({}, "action"), active.colors.primary);
  assert.deepEqual(primary({ "": light("#111111") }, "action"), { light: "#111111", dark });
  assert.deepEqual(primary({ "": light("#111111"), action: light("#222222") }, "action"), { light: "#222222", dark });
  assert.deepEqual(primary({ "": light("#111111"), action: light("#222222") }, ""), { light: "#111111", dark });
  assert.deepEqual(primary({ card: light("#333333") }, "card/action"), { light: "#333333", dark });
});

test("single values win over the style of the same override, and a missing style is skipped", () => {
  assert.deepEqual(primary({ "": { style: "moss", ...light("#111111") } }, ""), { light: "#111111", dark: moss.colors.primary.dark });
  assert.deepEqual(primary({ "": light("#111111"), action: { style: "moss" } }, "action"), moss.colors.primary);
  assert.deepEqual(primary({ "": { style: "gone" } }, ""), active.colors.primary);
});
