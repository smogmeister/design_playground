import assert from "node:assert/strict";
import { test } from "node:test";
import { findColumns } from "./grid-columns";

const area = { width: 1200, height: 800 };
const columns = (count: number, width: number, height: number) =>
  findColumns(Array.from({ length: count }, () => ({ width, height })), area, 8);

test("wide tiles go below each other, also when they would fit next to each other", () => {
  assert.equal(columns(2, 700, 200), 1);
  assert.equal(columns(2, 500, 100), 1);
});

test("tall tiles go next to each other", () => {
  assert.equal(columns(2, 400, 700), 2);
  assert.equal(columns(3, 300, 380), 3);
});

test("more tiles get more columns", () => {
  assert.equal(columns(1, 200, 100), 1);
  assert.equal(columns(6, 200, 100), 2);
  assert.equal(columns(24, 200, 100), 4);
});

test("the largest tile decides", () => {
  assert.equal(findColumns([{ width: 400, height: 250 }, { width: 720, height: 150 }], area, 8), 1);
});

test("there is no answer when not everything fits", () => {
  assert.equal(columns(2, 1300, 100), undefined);
  assert.equal(columns(40, 400, 300), undefined);
  assert.equal(columns(0, 0, 0), undefined);
});
