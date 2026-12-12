import assert from "node:assert/strict";
import { test } from "node:test";
import { importedComponents, importedPaths } from "./imports";

const source = `// import { A } from "../commented";
import {
  Button,
} from "../button";
import { Again } from "../button/index";
import { contrast } from "../../lib/contrast";
import { Badge } from "../../components/badge";
import { Helper } from "./helper";
import { useState } from "react";
const text = 'import Z from "../string"';
export default function Card() {
  const Lazy = import("../lazy");
  return <p>Don't import "../jsx"</p>;
}`;

test("finds the components a file imports, once each", () => {
  assert.deepEqual(importedComponents(source), ["button", "badge", "lazy"]);
  assert.deepEqual(importedComponents(""), []);
});

test("finds every imported path, but not comments or strings", () => {
  assert.deepEqual(importedPaths(source), [
    "../button",
    "../button/index",
    "../../lib/contrast",
    "../../components/badge",
    "./helper",
    "react",
    "../lazy",
  ]);
});
