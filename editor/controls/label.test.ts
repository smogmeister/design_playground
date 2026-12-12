import assert from "node:assert/strict";
import { test } from "node:test";
import { label } from "./label";

test("names from settings.ts become readable", () => {
  assert.equal(label("label"), "Label");
  assert.equal(label("mainAction"), "Main action");
  assert.equal(label("side-by-side"), "Side by side");
  assert.equal(label("heading2Size"), "Heading2 size");
});

test("values keep their meaning", () => {
  for (const value of ["8px", "-4", "16/9", "1-2", "XL"]) assert.equal(label(value), value);
});
