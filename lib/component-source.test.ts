import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { readSources } from "./component-source";

test("reads docs, code and the known components it uses", () => {
  const home = process.cwd();
  const folder = mkdtempSync(join(tmpdir(), "playground-source-"));
  try {
    process.chdir(folder);
    for (const id of ["badge", "button", "card"]) mkdirSync(`components/${id}`, { recursive: true });
    writeFileSync("components/button/index.tsx", "export default null;");
    writeFileSync("components/button/docs.md", "\uFEFF# Button\r\n\r\nText");
    const code = 'import Button from "../button";\nimport Gone from "../gone";\nimport Title from "./title";';
    writeFileSync("components/card/index.tsx", code);
    writeFileSync("components/card/title.tsx", 'import Card from "../card";');
    writeFileSync("components/card/card.test.ts", 'import Badge from "../badge";');

    assert.deepEqual(readSources(["badge", "button", "card", "deleted"]), {
      badge: { docs: null, code: null, uses: [] },
      button: { docs: "# Button\n\nText", code: "export default null;", uses: [] },
      card: { docs: null, code, uses: ["button"] },
      deleted: { docs: null, code: null, uses: [] },
    });
  } finally {
    process.chdir(home);
    rmSync(folder, { recursive: true, force: true });
  }
});
