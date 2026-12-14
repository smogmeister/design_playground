import assert from "node:assert/strict";
import { fork } from "node:child_process";
import { once } from "node:events";
import fs from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, beforeEach, test } from "node:test";
import { emptyState } from "../editor/store";
import { copyComponent, deleteComponent, deleteStyle, readFiles, saveComponent, saveStyle, saveWorkspace, type Answer } from "./files";
import type { Style, Workspace } from "./schema";

const warmNeutral: Style = JSON.parse(fs.readFileSync(new URL("../styles/warm-neutral.json", import.meta.url), "utf8"));
const workspace: Workspace = emptyState.workspace;
const missing = { data: null, fingerprint: null };

// The module works in the current folder, so every test gets its own empty one.
const home = process.cwd();
const folders: string[] = [];
beforeEach(() => {
  setEnvironment("development");
  folders.push(fs.mkdtempSync(join(tmpdir(), "playground-files-")));
  process.chdir(folders.at(-1)!);
  fs.mkdirSync("styles");
  fs.mkdirSync("components/button", { recursive: true });
});
after(() => {
  process.chdir(home);
  for (const folder of folders) fs.rmSync(folder, { recursive: true, force: true });
});

function setEnvironment(NODE_ENV: string) {
  Object.assign(process.env, { NODE_ENV });
}
function fingerprintOf(answer: Answer): string {
  assert.equal(answer.status, 200, JSON.stringify(answer.body));
  assert.ok("fingerprint" in answer.body && answer.body.fingerprint);
  return answer.body.fingerprint;
}
/** Every file below the current folder, with its content. */
function snapshot() {
  return fs
    .readdirSync(".", { recursive: true, encoding: "utf8" })
    .filter((file) => fs.statSync(file).isFile())
    .sort()
    .map((file) => [file, fs.readFileSync(file, "utf8")]);
}

test("nothing stored yet is not an error", () => {
  assert.deepEqual(readFiles(), { styles: {}, components: { button: missing }, workspace: missing });
  fs.rmSync("styles", { recursive: true });
  fs.rmSync("components", { recursive: true });
  assert.deepEqual(readFiles(), { styles: {}, components: {}, workspace: missing });
});

test("what is saved can be read back, with the same fingerprint", () => {
  const style = fingerprintOf(saveStyle("warm-neutral", { base: null, data: warmNeutral }));
  const name = fingerprintOf(saveComponent("button", { base: null, data: { name: "Button" } }));
  const open = fingerprintOf(saveWorkspace({ base: null, data: workspace }));
  assert.deepEqual(readFiles(), {
    styles: { "warm-neutral": { data: warmNeutral, fingerprint: style } },
    components: { button: { data: { name: "Button" }, fingerprint: name } },
    workspace: { data: workspace, fingerprint: open },
  });
  assert.deepEqual(snapshot().map(([file]) => file), [
    join("components", "button", "component.json"),
    join("styles", "warm-neutral.json"),
    "workspace.json",
  ]);
});

test("a save based on an old version is refused, and says what is there now", () => {
  const first = fingerprintOf(saveWorkspace({ base: null, data: workspace }));
  const second = fingerprintOf(saveWorkspace({ base: first, data: { ...workspace, zoom: 0.5 } }));
  const before = snapshot();
  for (const base of [first, null]) {
    assert.deepEqual(saveWorkspace({ base, data: { ...workspace, zoom: 2 } }), {
      status: 409,
      body: { error: "changed", fingerprint: second, data: { ...workspace, zoom: 0.5 } },
    });
  }
  assert.deepEqual(snapshot(), before);

  fs.rmSync("workspace.json");
  assert.deepEqual(saveWorkspace({ base: second, data: workspace }), { status: 409, body: { error: "changed", ...missing } });
});

test("repeating a save whose answer got lost succeeds", () => {
  const body = { base: null, data: workspace };
  assert.deepEqual(saveWorkspace(body), saveWorkspace(body));
});

test("invalid data is refused", () => {
  for (const body of [null, {}, { base: null }, { base: "x", data: workspace }, { base: null, data: { ...workspace, zoom: 99 } }]) {
    assert.equal(saveWorkspace(body).status, 400, JSON.stringify(body));
  }
  const colors = { ...warmNeutral.colors, primary: { light: "red; }", dark: "#000000" } };
  assert.equal(saveStyle("bad", { base: null, data: { ...warmNeutral, colors } }).status, 400);
  assert.deepEqual(snapshot(), []);
});

test("unsafe ids and unknown components are refused", () => {
  for (const id of ["../x", "..\\x", "a/b", "C:x", "X", "x.json", "", ".", "con", "nul", "x".repeat(61), "x\0"]) {
    assert.equal(saveStyle(id, { base: null, data: warmNeutral }).status, 404, id);
    assert.equal(deleteStyle(id, { base: null }).status, 404, id);
    assert.equal(saveComponent(id, { base: null, data: { name: "X" } }).status, 404, id);
  }
  assert.equal(saveComponent("card", { base: null, data: { name: "Card" } }).status, 404);
  assert.deepEqual(snapshot(), []);
  assert.ok(!fs.existsSync("../x.json"));
});

test("a style is deleted only from its current version", () => {
  const base = fingerprintOf(saveStyle("plain", { base: null, data: warmNeutral }));
  assert.equal(deleteStyle("plain", {}).status, 400);
  assert.deepEqual(deleteStyle("plain", { base: null }), {
    status: 409,
    body: { error: "changed", fingerprint: base, data: warmNeutral },
  });
  assert.deepEqual(deleteStyle("plain", { base }), { status: 200, body: { fingerprint: null } });
  assert.deepEqual(deleteStyle("plain", { base }), { status: 404, body: { error: "unknown" } });
});

test("a deleted style goes to the trash, next to an earlier one with the same id", () => {
  for (const trashed of [["plain.json"], ["plain-2.json", "plain.json"]]) {
    const base = fingerprintOf(saveStyle("plain", { base: null, data: warmNeutral }));
    assert.equal(deleteStyle("plain", { base }).status, 200);
    assert.deepEqual(fs.readdirSync(".trash").sort(), trashed);
  }
  assert.deepEqual(JSON.parse(fs.readFileSync(".trash/plain.json", "utf8")), warmNeutral);
});

test("the active style is not deleted", () => {
  const base = fingerprintOf(saveStyle("plain", { base: null, data: warmNeutral }));
  fingerprintOf(saveWorkspace({ base: null, data: { ...workspace, activeStyle: "plain" } }));
  assert.deepEqual(deleteStyle("plain", { base }), { status: 409, body: { error: "in-use" } });
  assert.ok(fs.existsSync("styles/plain.json"));

  fs.rmSync("workspace.json");
  assert.equal(deleteStyle("plain", { base }).status, 200);
});

test("Warm Neutral counts as used before a workspace exists", () => {
  const base = fingerprintOf(saveStyle("warm-neutral", { base: null, data: warmNeutral }));
  assert.equal(deleteStyle("warm-neutral", { base }).status, 409);
});

test("a broken style or name file is named and never overwritten", () => {
  fs.writeFileSync("styles/broken.json", "{ oops");
  fs.writeFileSync("styles/My Style.json", JSON.stringify(warmNeutral));
  fs.writeFileSync("components/button/component.json", `{"title":"Button"}`);
  const before = snapshot();
  const { styles, components } = readFiles();
  assert.match(styles.broken.error!, /^styles\/broken\.json is not valid JSON/);
  assert.match(styles["My Style"].error!, /^styles\/My Style\.json needs a file name/);
  assert.match(components.button.error!, /^components\/button\/component\.json has the wrong shape/);

  const answer = saveStyle("broken", { base: null, data: warmNeutral });
  assert.equal(answer.status, 400);
  assert.match((answer.body as { message: string }).message, /styles\/broken\.json/);
  assert.equal(deleteStyle("broken", { base: null }).status, 400);
  assert.equal(saveComponent("button", { base: null, data: { name: "Button" } }).status, 400);
  assert.deepEqual(snapshot(), before);
});

test("a broken workspace is moved aside, and saving starts fresh", () => {
  fs.writeFileSync("workspace.json", "{ oops");
  const read = readFiles().workspace;
  assert.deepEqual([read.data, read.fingerprint], [null, null]);
  assert.match(read.error!, /moved to workspace\.broken\.json/);
  assert.deepEqual(snapshot(), [["workspace.broken.json", "{ oops"]]);
  assert.deepEqual(readFiles().workspace, missing);

  fs.writeFileSync("workspace.json", "{ again");
  fingerprintOf(saveWorkspace({ base: null, data: workspace }));
  assert.equal(fs.readFileSync("workspace.broken.json", "utf8"), "{ again");
});

test("files written by PowerShell or checked out with Windows line endings are fine", () => {
  const content = `﻿${JSON.stringify(warmNeutral, null, 2).replaceAll("\n", "\r\n")}`;
  fs.writeFileSync("styles/plain.json", content);
  const { data, fingerprint } = readFiles().styles.plain;
  assert.deepEqual(data, warmNeutral);
  fingerprintOf(saveStyle("plain", { base: fingerprint, data: { ...warmNeutral, name: "Plain" } }));
});

function writeComponent(id: string, files: Record<string, string>) {
  for (const [name, content] of Object.entries(files)) {
    fs.mkdirSync(join("components", id, name, ".."), { recursive: true });
    fs.writeFileSync(join("components", id, name), content);
  }
}
const copied = (answer: ReturnType<typeof copyComponent>) => {
  assert.ok("id" in answer.body, JSON.stringify(answer.body));
  return answer.body;
};

test("a variation gets its own copy of the code, also from deeper folders, but not the tests", () => {
  writeComponent("button", {
    "index.tsx": "code",
    "icons/dot.tsx": "dot",
    "button.test.ts": "test",
    "component.json": `{"name":"Button"}`,
  });
  const quiet = copied(copyComponent("button", { name: " Quiet " }));
  assert.deepEqual([quiet.id, quiet.info], ["button-quiet", { name: "Quiet", variationOf: "button" }]);
  assert.deepEqual(readFiles().components["button-quiet"], { data: quiet.info, fingerprint: quiet.fingerprint });
  assert.deepEqual(fs.readdirSync("components/button-quiet").sort(), ["component.json", "icons", "index.tsx"]);
  assert.equal(fs.readFileSync("components/button-quiet/icons/dot.tsx", "utf8"), "dot");
  assert.deepEqual(readFiles().components.button.data, { name: "Button" });

  // The editor may save the same content once more, which has to count as saved.
  assert.equal(fingerprintOf(saveComponent("button-quiet", { base: null, data: quiet.info })), quiet.fingerprint);

  const again = copied(copyComponent("button-quiet", { name: "Quiet" }));
  assert.deepEqual([again.id, again.info.variationOf], ["button-quiet-2", "button"], "next to the variation, not below it");
  assert.deepEqual(fs.readdirSync(".trash"), [], "nothing is left behind");
});

test("a copy is refused without a name, of an unknown component, and of a broken one", () => {
  assert.equal(copyComponent("button", { name: " " }).status, 400);
  for (const id of ["card", "../components/button", ""]) assert.equal(copyComponent(id, { name: "Quiet" }).status, 404, id);
  fs.writeFileSync("components/button/component.json", "{ oops");
  assert.equal(copyComponent("button", { name: "Quiet" }).status, 400);
  assert.deepEqual(fs.readdirSync("components"), ["button"]);
});

test("a deleted variation goes to the trash, next to an earlier one with the same id", () => {
  for (const trashed of [["button-quiet"], ["button-quiet", "button-quiet-2"]]) {
    writeComponent("button", { "index.tsx": "code" });
    const { id, fingerprint: base } = copied(copyComponent("button", { name: "Quiet" }));
    assert.deepEqual(deleteComponent(id, { base }), { status: 200, body: { fingerprint: null } });
    assert.deepEqual(fs.readdirSync("components"), ["button"]);
    assert.deepEqual(fs.readdirSync(".trash").sort(), trashed);
  }
  assert.equal(fs.readFileSync(".trash/button-quiet/index.tsx", "utf8"), "code");
});

test("a deleted component takes its variations along, and leaves the others alone", () => {
  writeComponent("button", { "index.tsx": "code" });
  // A variation may import the component it goes away with.
  writeComponent(copied(copyComponent("button", { name: "Quiet" })).id, { "index.tsx": `import Button from "../button";` });
  copied(copyComponent("button", { name: "Loud" }));
  writeComponent("card", { "index.tsx": `import Button from "../button-loud";` });
  assert.deepEqual(deleteComponent("button", { base: null }), { status: 409, body: { error: "in-use", by: ["card"] } });
  assert.equal(fs.readdirSync("components").length, 4, "nothing is deleted when one of them is in use");

  writeComponent("card", { "index.tsx": "" });
  assert.deepEqual(deleteComponent("button", { base: null }), { status: 200, body: { fingerprint: null } });
  assert.deepEqual(fs.readdirSync("components"), ["card"]);
  assert.deepEqual(fs.readdirSync(".trash").sort(), ["button", "button-loud", "button-quiet"]);
});

test("a variation in use and one that changed are not deleted", () => {
  const base = fingerprintOf(saveComponent("button", { base: null, data: { name: "Button" } }));
  const quiet = copied(copyComponent("button", { name: "Quiet" }));
  assert.equal(deleteComponent(quiet.id, { base }).status, 409);
  writeComponent("card", { "index.tsx": `import Button from "../button-quiet";` });
  assert.deepEqual(deleteComponent(quiet.id, { base: quiet.fingerprint }), {
    status: 409,
    body: { error: "in-use", by: ["card"] },
  });
  // Also when the import sits in a deeper folder.
  writeComponent("card", { "index.tsx": "", "parts/action.tsx": `import Button from "../../button-quiet";` });
  assert.equal(deleteComponent(quiet.id, { base: quiet.fingerprint }).status, 409);
  assert.deepEqual(fs.readdirSync("components").sort(), ["button", "button-quiet", "card"]);
});

test("nothing is written outside development", () => {
  fs.writeFileSync("workspace.json", "{ oops");
  const before = snapshot();
  setEnvironment("production");
  const body = { base: null, data: warmNeutral };
  assert.equal(saveStyle("plain", body).status, 403);
  assert.equal(deleteStyle("plain", body).status, 403);
  assert.equal(saveComponent("button", { base: null, data: { name: "Button" } }).status, 403);
  assert.equal(copyComponent("button", { name: "Quiet" }).status, 403);
  assert.equal(deleteComponent("button", { base: null }).status, 403);
  assert.equal(saveWorkspace({ base: null, data: workspace }).status, 403);
  assert.ok(readFiles().workspace.error);
  assert.deepEqual(snapshot(), before);
});

test("500 saves while another program keeps reading: none fail, and no read is half a file", async (t) => {
  // Sizes differ a lot, so a half-written file could not pass for a whole one.
  const version = (n: number): Style => ({ ...warmNeutral, name: `${n} `.padEnd(n % 2 ? 60 : 8, "x") });
  let base = fingerprintOf(saveStyle("plain", { base: null, data: version(0) }));

  fs.writeFileSync(
    "reader.cjs",
    `const fs = require("node:fs");
    const result = { reads: 0, versions: new Set(), broken: 0, refused: {} };
    let stop = false;
    process.on("message", () => (stop = true));
    (function loop() {
      for (let i = 0; i < 20; i++) {
        let text;
        try { text = fs.readFileSync("styles/plain.json", "utf8"); }
        catch (error) { result.refused[error.code] = (result.refused[error.code] ?? 0) + 1; continue; }
        result.reads++;
        try { result.versions.add(JSON.parse(text).name); } catch { result.broken++; }
      }
      if (result.reads === 20) process.send("started");
      if (stop) process.send({ ...result, versions: result.versions.size }, () => process.exit());
      else setImmediate(loop);
    })();`,
  );
  const reader = fork("reader.cjs", { execArgv: [] });
  await once(reader, "message");

  // Counts how often Windows refused the rename, to show that the retry was really needed.
  let refusals = 0;
  const { renameSync } = fs;
  fs.renameSync = (...args) => {
    try {
      renameSync(...args);
    } catch (error) {
      refusals++;
      throw error;
    }
  };
  syncBuiltinESMExports();
  try {
    for (let n = 1; n <= 500; n++) base = fingerprintOf(saveStyle("plain", { base, data: version(n) }));
  } finally {
    fs.renameSync = renameSync;
    syncBuiltinESMExports();
    reader.send("stop");
  }
  const [result] = await once(reader, "message");
  t.diagnostic(`${result.reads} reads of ${result.versions} versions, ${refusals} renames refused and retried, reads refused: ${JSON.stringify(result.refused)}`);
  assert.equal(result.broken, 0);
  assert.ok(result.versions > 50, "the reader has to overlap with the saves");
  assert.equal(readFiles().styles.plain.data?.name, version(500).name);
  assert.deepEqual(fs.readdirSync("styles"), ["plain.json"], "no temporary files left");
});

test("a file that another program holds for a moment is still saved", { skip: process.platform !== "win32" }, async () => {
  const base = fingerprintOf(saveStyle("plain", { base: null, data: warmNeutral }));
  fs.writeFileSync(
    "holder.cjs",
    `const fs = require("node:fs");
    const file = fs.openSync("styles/plain.json", "r");
    process.send("holding");
    setTimeout(() => fs.closeSync(file), 500);`,
  );
  const holder = fork("holder.cjs", { execArgv: [] });
  await once(holder, "message");
  const started = Date.now();
  fingerprintOf(saveStyle("plain", { base, data: { ...warmNeutral, name: "Plain" } }));
  assert.ok(Date.now() - started > 200, "the file has to be held while saving");
  holder.disconnect();
});
