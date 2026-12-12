import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("./check.ts", import.meta.url));

function check(source?: string) {
  const cwd = mkdtempSync(join(tmpdir(), "playground-check-"));
  try {
    if (source !== undefined) {
      mkdirSync(join(cwd, "components", "button"), { recursive: true });
      writeFileSync(join(cwd, "components", "button", "index.tsx"), source);
    }
    return spawnSync(process.execPath, ["--import", import.meta.resolve("tsx"), script], { cwd, encoding: "utf8" });
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

test("a component that imports Astryx fails, and the message names the file", () => {
  for (const source of [
    `import { Button } from "@astryxdesign/core/Button";`,
    `import '@astryxdesign/core/astryx.css';`,
    `const Button = await import("@astryxdesign/core/Button");`,
  ]) {
    const result = check(source);
    assert.equal(result.status, 1, source);
    assert.match(result.stderr, /button.index\.tsx: imports Astryx/);
  }
});

test("a plain component passes, and so does a project without components", () => {
  assert.equal(check(`import { useState } from "react";`).status, 0);
  assert.equal(check().status, 0);
});
