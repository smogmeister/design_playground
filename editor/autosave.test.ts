import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { beforeEach, mock, test } from "node:test";
import type { StoredFiles } from "../lib/files";
import type { Components, CopyAnswer, SaveAnswer, Style } from "../lib/schema";
import { loadFiles, Saver } from "./autosave";
import { emptyState, previewState, reducer, type Action, type EditorState } from "./store";

const style: Style = JSON.parse(readFileSync(new URL("../styles/warm-neutral.json", import.meta.url), "utf8"));
const components: Components = {
  button: {
    group: "atom",
    variants: ["default"],
    settings: { label: { section: "content", type: "text", default: "Save" } },
    states: ["default"],
    pairs: [],
  },
};
const label = (value: string): Action => ({ type: "setting", name: "label", value });
const rename = (name: string): Action => ({ type: "renameStyle", style: "other", name });
const renameButton = (name: string): Action => ({ type: "renameComponent", component: "button", name });

beforeEach(() => {
  mock.timers.reset();
  mock.timers.enable({ apis: ["setTimeout"] });
});

/** An editor, and a disk that answers like the save routes. A fingerprint is simply the content. */
function setUp() {
  const disk = new Map<string, string>([
    ["styles/warm-neutral", JSON.stringify(style)],
    ["styles/other", JSON.stringify({ ...style, name: "Other" })],
    ["components/button", JSON.stringify({ name: "Button" })],
  ]);
  const broken = new Map<string, string>();
  const log: string[] = [];
  /** Set to something other than "up" to see what happens when saving fails. */
  const server = { status: "up" as "up" | "down" | "slow" | "failing" | "unknown", answer: () => {} };

  const read = (): StoredFiles => {
    const file = (name: string) => ({
      data: disk.has(name) ? JSON.parse(disk.get(name)!) : null,
      fingerprint: disk.get(name) ?? null,
      ...(broken.has(name) && { error: broken.get(name) }),
    });
    const inFolder = (folder: string) =>
      [...disk.keys(), ...broken.keys()]
        .filter((name) => name.startsWith(folder))
        .map((name) => [name.slice(folder.length), file(name)]);
    return {
      styles: Object.fromEntries(inFolder("styles/")),
      components: Object.fromEntries(inFolder("components/")),
      workspace: file("workspace"),
    };
  };
  const send = async (name: string, method: string, body: string): Promise<SaveAnswer | CopyAnswer> => {
    log.push(`${method} ${name}`);
    if (server.status === "down") throw new TypeError("Failed to fetch");
    if (server.status === "unknown") return { error: "unknown" };
    if (server.status === "failing") return { error: "failed", message: "read-only" };
    if (server.status === "slow") await new Promise<void>((resolve) => (server.answer = resolve));
    const { base, data, name: copyName } = JSON.parse(body);
    if (method === "POST") {
      const info = { name: copyName, variationOf: "button" };
      disk.set("components/button-copy", JSON.stringify(info));
      return { id: "button-copy", info, fingerprint: JSON.stringify(info) };
    }
    const current = disk.get(name) ?? null;
    if (broken.has(name)) return { error: "invalid", message: broken.get(name)! };
    if (current !== base) return { error: "changed", fingerprint: current, data: current && JSON.parse(current) };
    if (method === "DELETE") {
      disk.delete(name);
      if (name === "components/button") disk.delete("components/button-copy");
      return { fingerprint: null };
    }
    disk.set(name, JSON.stringify(data));
    return { fingerprint: JSON.stringify(data) };
  };

  let saver: Saver;
  let state: EditorState;
  const act = (...actions: Action[]) => {
    for (const action of actions) saver.update((state = reducer(state, action)));
  };
  const open = () => {
    const files = read();
    state = reducer(emptyState, { ...loadFiles(files), components });
    saver = new Saver(files, state, (action) => act(action), send);
  };
  open();
  return {
    disk,
    broken,
    log,
    server,
    open,
    act,
    refresh: () => (saver.startRefresh(), saver.receive(read())),
    read,
    get saver() {
      return saver;
    },
    get label() {
      return previewState(state, state.workspace.previews[0])?.settings.label;
    },
    get state() {
      return state;
    },
    kinds: () => saver.getMessages().map(({ kind }) => kind),
  };
}

const settle = () => new Promise((resolve) => setImmediate(resolve));
async function wait(ms: number) {
  mock.timers.tick(ms);
  for (let i = 0; i < 5; i++) await settle();
}

test("quick changes are saved once, 300 ms after the last one, and opening the app writes nothing", async () => {
  const app = setUp();
  await wait(1000);
  assert.deepEqual(app.log, []);
  for (const value of ["a", "b", "c"]) {
    app.act(label(value));
    await wait(200);
  }
  assert.deepEqual(app.log, []);
  await wait(100);
  assert.deepEqual(app.log, ["PUT workspace"]);
  app.open();
  assert.equal(app.label, "c");
});

test("one save per file at a time, and the newest change goes last", async () => {
  const app = setUp();
  app.server.status = "slow";
  app.act(label("a"));
  await wait(300);
  app.act(label("b"));
  await wait(300);
  app.act(label("c"));
  await wait(300);
  assert.deepEqual(app.log, ["PUT workspace"]);
  app.server.status = "up";
  app.server.answer();
  await wait(0);
  assert.deepEqual(app.log, ["PUT workspace", "PUT workspace"]);
  assert.match(app.disk.get("workspace")!, /"c"/);
});

test("the workspace waits for styles and names, and is held back when one of them fails", async () => {
  const app = setUp();
  app.act(label("Send"));
  await wait(300);
  const before = app.disk.get("workspace");

  app.broken.set("components/button", "component.json is broken");
  app.act(renameButton("Knob"), label("Later"));
  await wait(300);
  assert.equal(app.disk.get("workspace"), before);
  assert.deepEqual(app.kinds(), ["failed"]);
  assert.equal(app.saver.flush(), false);
  await wait(0);

  app.broken.clear();
  app.log.length = 0;
  app.saver.retry();
  assert.deepEqual(app.kinds(), ["failed"], "the message stays until it is saved");
  await wait(0);
  assert.deepEqual(app.log, ["PUT components/button", "PUT workspace"]);
  assert.deepEqual(app.kinds(), []);
});

test("a style is deleted last, and a broken style is never deleted or written", async () => {
  const app = setUp();
  app.broken.set("styles/hand-made", "styles/hand-made.json is not valid JSON");
  app.open();
  assert.deepEqual(app.kinds(), ["broken"]);
  app.act({ type: "deleteStyle", style: "other" }, label("Send"));
  await wait(300);
  assert.deepEqual(app.log, ["PUT workspace", "DELETE styles/other"]);
});

test("without a server the change and the message stay, and it saves when the server is back", async () => {
  const app = setUp();
  app.server.status = "down";
  app.act(label("Send"));
  await wait(300);
  assert.deepEqual(app.kinds(), ["offline"]);
  await wait(3000);
  assert.equal(app.log.length, 2);
  assert.equal(app.label, "Send");
  app.server.status = "up";
  await wait(3000);
  assert.deepEqual(app.kinds(), []);
  assert.match(app.disk.get("workspace")!, /"Send"/);
});

test("a file that can't be written is named, and isn't taken for a server that is gone", async () => {
  const app = setUp();
  app.server.status = "failing";
  app.act(rename("Mine"));
  await wait(300);
  assert.deepEqual(app.saver.getMessages(), [{ kind: "failed", path: "styles/other.json", detail: "read-only" }]);
  await wait(10_000);
  assert.equal(app.log.length, 1, "each try can block the server for seconds");
  app.server.status = "up";
  app.saver.retry();
  await wait(0);
  assert.deepEqual(app.kinds(), []);
  assert.match(app.disk.get("styles/other")!, /"Mine"/);
});

test("a new style never gets the id of a file that can't be read, so it can be saved", async () => {
  const app = setUp();
  app.broken.set("styles/ocean", "styles/ocean.json is not valid JSON");
  app.open();
  assert.equal(app.saver.newStyleId("Other"), "other-2");
  const id = app.saver.newStyleId("Ocean");
  assert.equal(id, "ocean-2");
  app.act({ type: "addStyle", id, from: "other", name: "Ocean" }, label("Send"));
  await wait(300);
  assert.deepEqual(app.log, ["PUT styles/ocean-2", "PUT workspace"]);
  app.act({ type: "deleteStyle", style: id });
  assert.equal(app.saver.newStyleId("Ocean"), id, "a deleted style gives its id back");
});

test("a file that changed on disk is kept until you choose", async () => {
  for (const choice of ["keepMine", "loadTheirs"] as const) {
    const app = setUp();
    const theirs = JSON.stringify({ ...style, name: "Theirs" });
    app.disk.set("styles/other", theirs);
    app.act(rename("Mine"), label("Send"));
    await wait(300);
    assert.deepEqual(app.kinds(), ["changed"]);
    assert.equal(app.disk.get("styles/other"), theirs);
    assert.equal(app.disk.has("workspace"), false);

    app.saver[choice]("styles/other");
    await wait(300);
    const name = choice === "keepMine" ? "Mine" : "Theirs";
    assert.equal(app.state.styles.other.name, name);
    assert.equal(JSON.parse(app.disk.get("styles/other")!).name, name);
    assert.ok(app.disk.has("workspace"));
    assert.deepEqual(app.kinds(), []);
  }
});

test("a refresh loads what changed on disk, without saving it back", async () => {
  const app = setUp();
  app.disk.set("styles/other", JSON.stringify({ ...style, name: "Theirs" }, null, 4));
  app.disk.set("styles/new", JSON.stringify({ ...style, name: "New" }));
  app.disk.set("components/button", JSON.stringify({ name: "Knob" }));
  app.refresh();
  await wait(1000);
  assert.equal(app.state.styles.other.name, "Theirs");
  assert.equal(app.state.styles.new.name, "New");
  assert.deepEqual(app.state.info.button, { name: "Knob" });
  app.disk.delete("styles/new");
  app.refresh();
  await wait(1000);
  assert.equal(app.state.styles.new, undefined);
  assert.deepEqual(app.log, []);
});

test("a refresh never undoes a change, saved or not", async () => {
  const app = setUp();
  app.act(label("first"));
  await wait(300);
  app.saver.startRefresh();
  const early = app.read();
  app.act(label("second"));
  app.saver.receive(early);
  await wait(300);
  assert.match(app.disk.get("workspace")!, /"second"/);
  app.saver.receive({ ...early });
  assert.equal(app.label, "second");
  assert.deepEqual(app.kinds(), []);
});

test("a workspace that broke while the app is open is written again, and you are told", async () => {
  const app = setUp();
  app.act(label("Send"));
  await wait(300);
  app.disk.delete("workspace"); // the server has moved it aside
  app.saver.receive({ ...app.read(), workspace: { data: null, fingerprint: null, error: "moved" } });
  await wait(0);
  assert.match(app.disk.get("workspace")!, /"Send"/);
  assert.deepEqual(app.kinds(), ["notice"]);
});

test("closing the page sends everything at once, and says when something would be lost", async () => {
  const app = setUp();
  app.act(rename("Mine"), label("Send"));
  assert.equal(app.saver.flush(), true);
  assert.deepEqual(app.log, ["PUT styles/other", "PUT workspace"]);
  await wait(300);
  assert.equal(app.log.length, 2);
  app.server.status = "down";
  app.act(label("Later"));
  await wait(300);
  assert.equal(app.saver.flush(), false);
});

test("a variation is copied and removed at once, and only the workspace is saved afterwards", async () => {
  const app = setUp();
  const old = app.read();
  assert.equal(await app.saver.copy("button", "Quiet"), undefined);
  assert.equal(app.state.workspace.previews[0].component, "button-copy");
  app.saver.receive(old); // read before the copy was made
  assert.equal(app.state.info["button-copy"].name, "Quiet");
  await wait(300);
  assert.deepEqual(app.log, ["POST components/button", "PUT workspace"]);

  app.log.length = 0;
  app.act({ type: "renameComponent", component: "button-copy", name: "Calm" });
  await wait(300);
  const renamed = app.read();
  assert.equal(await app.saver.remove("button-copy"), undefined);
  app.saver.receive(renamed);
  await wait(300);
  assert.deepEqual(app.log, ["PUT components/button-copy", "DELETE components/button-copy", "PUT workspace"]);
  assert.deepEqual(Object.keys(app.state.info), ["button"]);
  assert.equal(app.state.workspace.previews[0].component, "button");
  assert.deepEqual(app.kinds(), []);
});

test("removing a component removes its variations, unless the server had already lost the component", async () => {
  for (const [isGone, left] of [[false, []], [true, ["button-copy"]]] as const) {
    const app = setUp();
    await app.saver.copy("button", "Quiet");
    await wait(300);
    app.log.length = 0;
    if (isGone) app.server.status = "unknown";
    assert.equal(await app.saver.remove("button"), undefined);
    app.server.status = "up";
    await wait(300);
    assert.deepEqual(Object.keys(app.state.info), left);
    assert.deepEqual(app.log.filter((line) => line.includes("components")), ["DELETE components/button"]);
    assert.deepEqual(app.kinds(), []);
  }
});

test("a copy or removal that fails says why and changes nothing", async () => {
  const app = setUp();
  await app.saver.copy("button", "Quiet");
  const before = app.state;
  app.server.status = "down";
  assert.match((await app.saver.copy("button", "Loud"))!, /doesn't answer/);
  assert.match((await app.saver.remove("button-copy"))!, /doesn't answer/);
  app.server.status = "up";
  app.disk.set("components/button-copy", JSON.stringify({ name: "Theirs", variationOf: "button" }));
  assert.match((await app.saver.remove("button-copy"))!, /Try again/);
  assert.equal(app.state, before);
});
