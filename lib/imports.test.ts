import assert from "node:assert/strict";
import { test } from "node:test";
import { importedComponents, importedFiles, importedPaths } from "./imports";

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
  assert.deepEqual(importedComponents("components/card/index.tsx", source), ["button", "badge", "card", "lazy"]);
  assert.deepEqual(importedComponents("components/card/index.tsx", ""), []);
});

test("follows imports from a deeper folder", () => {
  const deeper = `import Button from "../../button";\nimport { title } from "../title";\nimport { x } from "../../../lib/x";`;
  assert.deepEqual(importedComponents("components/card/parts/action.tsx", deeper), ["button", "card"]);
  assert.deepEqual(importedFiles("components/card/parts/action.tsx", deeper), ["components/button", "components/card/title", "lib/x"]);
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
