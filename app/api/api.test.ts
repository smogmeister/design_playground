import assert from "node:assert/strict";
import fs from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, beforeEach, test } from "node:test";
import { emptyState } from "../../editor/store";
import * as components from "./components/[component]/route";
import * as styles from "./styles/[id]/route";
import * as workspace from "./workspace/route";

const style = JSON.parse(fs.readFileSync(new URL("../../styles/warm-neutral.json", import.meta.url), "utf8"));
const home = process.cwd();
const folder = fs.mkdtempSync(join(tmpdir(), "playground-api-"));
beforeEach(() => {
  Object.assign(process.env, { NODE_ENV: "development" });
  process.chdir(folder);
  fs.rmSync("styles", { recursive: true, force: true });
  fs.rmSync("workspace.json", { force: true });
  fs.mkdirSync("styles");
  fs.rmSync("components", { recursive: true, force: true });
  fs.mkdirSync("components/button", { recursive: true });
});
after(() => {
  process.chdir(home);
  fs.rmSync(folder, { recursive: true, force: true });
});

const fromApp = { host: "127.0.0.1:3000", origin: "http://127.0.0.1:3000", "content-type": "application/json" };
function request(method: string, body: unknown, headers: Record<string, string> = {}) {
  const all = Object.entries({ ...fromApp, ...headers }).filter(([, value]) => value !== "");
  return new Request("http://127.0.0.1:3000/", { method, headers: all as [string, string][], body: typeof body === "string" ? body : JSON.stringify(body) });
}
const save = { base: null, data: emptyState.workspace };
const styleContext = (id: string) => ({ params: Promise.resolve({ id }) });
const componentContext = (component: string) => ({ params: Promise.resolve({ component }) });

test("the app itself can save, on localhost and 127.0.0.1, with any port", async () => {
  for (const host of ["127.0.0.1:3000", "localhost:3001", "localhost"]) {
    const sent = request("PUT", save, { host, origin: `http://${host}`, "content-type": "application/json; charset=utf-8" });
    assert.equal(sent.headers.get("host"), host);
    const answer = await workspace.PUT(sent);
    assert.equal(answer.status, 200, host);
    assert.match((await answer.json()).fingerprint, /^[0-9a-f]{64}$/);
  }
});

const strangers: Record<string, Record<string, string>> = {
  "another website": { origin: "https://evil.test" },
  "a name that starts like ours": { origin: "http://127.0.0.1:3000.evil.test" },
  "another local port": { origin: "http://127.0.0.1:8080" },
  "the other local name": { origin: "http://localhost:3000" },
  https: { origin: "https://127.0.0.1:3000" },
  "a sandboxed page": { origin: "null" },
  "no origin": { origin: "" },
  "a foreign host": { host: "evil.test", origin: "http://evil.test" },
  "a host that starts like ours": { host: "localhost.evil.test:3000", origin: "http://localhost.evil.test:3000" },
  "plain text": { "content-type": "text/plain" },
  "a form": { "content-type": "application/x-www-form-urlencoded" },
  "a type that only mentions JSON": { "content-type": "text/plain; application/json" },
  "no content type": { "content-type": "" },
};
for (const [name, headers] of Object.entries(strangers)) {
  test(`every route refuses ${name}`, async () => {
    fs.writeFileSync("styles/plain.json", JSON.stringify(style));
    const answers = await Promise.all([
      workspace.PUT(request("PUT", save, headers)),
      styles.PUT(request("PUT", { base: null, data: style }, headers), styleContext("new")),
      styles.DELETE(request("DELETE", { base: null }, headers), styleContext("plain")),
      components.PUT(request("PUT", { base: null, data: { name: "Button" } }, headers), componentContext("button")),
      components.POST(request("POST", { name: "Quiet" }, headers), componentContext("button")),
      components.DELETE(request("DELETE", { base: null }, headers), componentContext("button")),
    ]);
    for (const answer of answers) {
      assert.equal(answer.status, 403);
      assert.deepEqual(await answer.json(), { error: "forbidden" });
    }
    assert.deepEqual(fs.readdirSync("styles"), ["plain.json"]);
    assert.ok(!fs.existsSync("workspace.json"));
    assert.deepEqual(fs.readdirSync("components", { recursive: true }), ["button"]);
  });
}

test("every route refuses everything outside development", async () => {
  Object.assign(process.env, { NODE_ENV: "production" });
  assert.equal((await workspace.PUT(request("PUT", save))).status, 403);
});

test("a body that is not JSON is invalid", async () => {
  const answer = await workspace.PUT(request("PUT", "{ oops"));
  assert.equal(answer.status, 400);
  assert.equal((await answer.json()).error, "invalid");
});

test("a save that fails answers with the reason, and not with Next's error page", async (t) => {
  t.mock.method(console, "error", () => {});
  fs.rmSync("styles", { recursive: true });
  const answer = await styles.PUT(request("PUT", { base: null, data: style }), styleContext("new"));
  assert.equal(answer.status, 500);
  const { error, message } = await answer.json();
  assert.equal(error, "failed");
  assert.match(message, /new\.json/);
});

test("the id in the address picks the file, and an unsafe one is unknown", async () => {
  const created = await styles.PUT(request("PUT", { base: null, data: style }), styleContext("new"));
  assert.equal(created.status, 200);
  const { fingerprint } = await created.json();
  assert.equal((await styles.PUT(request("PUT", { base: null, data: style }), styleContext("../x"))).status, 404);
  assert.equal((await components.PUT(request("PUT", { base: null, data: { name: "Card" } }), componentContext("card"))).status, 404);
  assert.equal((await styles.DELETE(request("DELETE", { base: fingerprint }), styleContext("new"))).status, 200);
  assert.deepEqual(fs.readdirSync("styles"), []);
});

test("a variation can be made, renamed and deleted", async () => {
  const made = await components.POST(request("POST", { name: "Quiet" }), componentContext("button"));
  assert.equal(made.status, 200);
  const { id, info, fingerprint } = await made.json();
  assert.equal(id, "button-quiet");
  const data = { ...info, name: "Calm" };
  const renamed = await components.PUT(request("PUT", { base: fingerprint, data }), componentContext(id));
  const { fingerprint: base } = await renamed.json();
  assert.equal((await components.DELETE(request("DELETE", { base }), componentContext(id))).status, 200);
  assert.deepEqual(fs.readdirSync("components"), ["button"]);
});

test("of two saves at once from the same version, one wins and the other is told", async () => {
  const { fingerprint: base } = await (await workspace.PUT(request("PUT", save))).json();
  const answers = await Promise.all(
    [0.5, 2].map((zoom) => workspace.PUT(request("PUT", { base, data: { ...save.data, zoom } }))),
  );
  assert.deepEqual(answers.map((answer) => answer.status).sort(), [200, 409]);
});
