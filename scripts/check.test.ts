import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { colorTokens } from "../lib/schema";
import { findProblems } from "./rules";
import { hardCoded } from "./source";

// Black text on white, and the other way round in dark mode.
const isBackground = (token: string) => ["background", "surface", "on-primary", "on-accent", "on-error"].includes(token);
const colors = Object.fromEntries(
  colorTokens.map((token) => [token, isBackground(token) ? { light: "#ffffff", dark: "#000000" } : { light: "#000000", dark: "#ffffff" }]),
);
const type = { headingFont: "system", bodyFont: "system", baseSize: 1, scale: 1.25, headingWeight: 500 };
const style = (name: string, changes = {}) => JSON.stringify({ name, colors: { ...colors, ...changes }, type });

const settings = (changes = {}) =>
  `export default ${JSON.stringify({
    group: "atom",
    variants: ["default"],
    settings: { size: { section: "layout", type: "select", options: ["small", "large"], default: "small" } },
    states: ["default"],
    pairs: [["foreground", "background"]],
    ...changes,
  })};`;
const code = (className: string) => `export default () => <p className="${className}">Text</p>;`;

type Files = Record<string, string | null>;
const badge: Files = {
  "components/badge/index.tsx": code("text-foreground"),
  "components/badge/settings.ts": settings(),
  "components/badge/docs.md": "# Badge",
  "components/badge/component.json": `{"name":"Badge"}`,
};
/** Holds a Badge, and fills its own background. */
const panel: Files = {
  "components/panel/index.tsx": `import Badge from "../badge";\nexport default () => <div className="bg-surface"><Badge /></div>;`,
  "components/panel/settings.ts": settings({ group: "molecule", pairs: [["foreground", "surface"]] }),
  "components/panel/docs.md": "# Panel",
  "components/panel/component.json": `{"name":"Panel"}`,
};
const project: Files = { "package.json": `{"type":"module"}`, "styles/plain.json": style("Plain"), ...badge };

const folders: string[] = [];
after(() => folders.forEach((folder) => rmSync(folder, { recursive: true, force: true })));

/** A new folder each time, because Node keeps the first version of a settings.ts it has loaded. */
function folderWith(files: Files) {
  const root = mkdtempSync(join(tmpdir(), "playground-check-"));
  folders.push(root);
  for (const [name, content] of Object.entries(files)) {
    if (content === null) continue;
    mkdirSync(dirname(join(root, name)), { recursive: true });
    writeFileSync(join(root, name), content);
  }
  return root;
}
const problemsWith = (files: Files) => findProblems(folderWith({ ...project, ...files }));

/** The broken version gives one message, which has to match. The fixed one gives none. */
function rule(name: string, { broken, message, fixed = {} }: { broken: Files; message: RegExp; fixed?: Files }) {
  test(name, async () => {
    const problems = await problemsWith(broken);
    assert.equal(problems.length, 1, problems.join("\n") || "no problem found");
    assert.match(problems[0], message);
    assert.deepEqual(await problemsWith({ ...broken, ...fixed }), []);
  });
}

// Files and settings

for (const file of Object.keys(badge)) {
  rule(`${file} is missing`, { broken: { [file]: null }, message: new RegExp(`^${file}: is missing\\. \\w+`), fixed: { [file]: badge[file] } });
}
rule("docs are empty", {
  broken: { "components/badge/docs.md": "\n" },
  message: /^components\/badge\/docs\.md: is empty/,
  fixed: { "components/badge/docs.md": "# Badge" },
});
rule("settings don't fit the schema", {
  broken: { "components/badge/settings.ts": settings({ group: "page" }) },
  message: /^components\/badge\/settings\.ts: its default export is not valid[^]*group/,
  fixed: { "components/badge/settings.ts": settings() },
});
rule("settings can't be loaded", {
  broken: { "components/badge/settings.ts": `throw new Error("broken");` },
  message: /^components\/badge\/settings\.ts: can't be loaded.*broken/,
  fixed: { "components/badge/settings.ts": settings() },
});
rule("a folder name the app can't save to", {
  broken: Object.fromEntries(Object.entries(badge).map(([file, content]) => [file.replace("badge", "Big Badge"), content])),
  message: /^components\/Big Badge: the folder name/,
  fixed: Object.fromEntries(Object.keys(badge).map((file) => [file.replace("badge", "Big Badge"), null])),
});
rule("a broken style", {
  broken: { "styles/ink.json": `{"name":"Ink"}` },
  message: /^styles\/ink\.json: has the wrong shape/,
  fixed: { "styles/ink.json": style("Ink") },
});

// Names and variations

rule("a component has no name", {
  broken: { "components/badge/component.json": "{}" },
  message: /^components\/badge\/component\.json: has the wrong shape[^]*name/,
  fixed: { "components/badge/component.json": badge["components/badge/component.json"] },
});
rule("a variation of something that doesn't exist", {
  broken: { ...panel, "components/badge/component.json": `{"name":"Quiet","variationOf":"gone"}` },
  message: /^components\/badge\/component\.json: is a variation of "gone", which doesn't exist\. Use one of: panel\./,
  fixed: { "components/badge/component.json": `{"name":"Quiet","variationOf":"panel"}` },
});
rule("a variation of a variation", {
  broken: {
    ...panel,
    ...Object.fromEntries(Object.entries(badge).map(([file, content]) => [file.replace("badge", "loud"), content])),
    "components/badge/component.json": `{"name":"Quiet","variationOf":"panel"}`,
    "components/loud/component.json": `{"name":"Loud","variationOf":"badge"}`,
  },
  message: /^components\/loud\/component\.json: is a variation of "badge", which is a variation itself\. Use one of: panel\./,
  fixed: { "components/loud/component.json": `{"name":"Loud","variationOf":"panel"}` },
});

// Imports

for (const source of [
  `import { Button } from "@astryxdesign/core/Button";`,
  `import '@astryxdesign/core/astryx.css';`,
  `const Button = await import("@astryxdesign/core/Button");`,
]) {
  rule(`Astryx: ${source}`, {
    broken: { "components/badge/index.tsx": source },
    message: /^components\/badge\/index\.tsx: imports Astryx/,
    fixed: { "components/badge/index.tsx": `import { useState } from "react";` },
  });
}
rule("something from the editor", {
  broken: { "components/badge/icons/dot.tsx": `import { SunIcon } from "../../../editor/icons";` },
  message: /^components\/badge\/icons\/dot\.tsx: imports from the editor/,
  fixed: { "components/badge/icons/dot.tsx": `import type { Mode } from "../../../lib/schema";` },
});
rule("a larger component, also from a deeper folder", {
  broken: { ...panel, "components/badge/icons/dot.tsx": `import Panel from "../../panel";` },
  message: /^components\/badge\/icons\/dot\.tsx: imports "panel", which is larger \(molecule\) than "badge" \(atom\)/,
  fixed: { "components/panel/settings.ts": settings({ pairs: [["foreground", "surface"]] }) },
});
rule("its own font", {
  broken: { "components/badge/index.tsx": `import { Inter } from "next/font/google";` },
  message: /^components\/badge\/index\.tsx: loads its own font/,
  fixed: { "components/badge/index.tsx": code("font-body") },
});

// Colours and fonts

rule("a hard-coded colour, with the line it is on", {
  broken: { "components/badge/index.tsx": `// Badge\n${code("bg-red-500")}` },
  message: /^components\/badge\/index\.tsx:2: hard-codes a colour with "bg-red-500"\. Use/,
  fixed: { "components/badge/index.tsx": code("bg-background") },
});

test("finds hard-coded colours and fonts", () => {
  for (const source of [
    `"text-white"`,
    `"md:hover:border-x-slate-200/50!"`,
    `"from-mauve-100"`,
    `"bg-[#fff]"`,
    `"text-[red]"`,
    `"bg-[rgb(0_0_0/50%)]"`,
    `"shadow-[0_1px_2px_#0003]"`,
    `"shadow-[0_0_1px_black]"`,
    `"bg-(--brand)"`,
    `"text-[var(--brand)]"`,
    `"border-[color:var(--brand)]"`,
    `"bg-(--pg-primary)"`,
    `"[color:red]"`,
    `"font-serif"`,
    `"font-[Arial]"`,
    `"font-(family-name:--x)"`,
    `"[font-family:Arial]"`,
    "`p-4 ${wide} bg-black`",
    `({ color: "red" })`,
    `({ color: on ? "red" : "inherit" })`,
    `({ border: "1px solid #333" })`,
    `({ color: "var(--color-muted)" })`,
    `({ background: "linear-gradient(oklch(0.5 0 0), transparent)" })`,
    `({ fontFamily: "Arial, sans-serif" })`,
    `({ font: "16px Arial" })`,
    `({ "--pg-primary": value })`,
    `<path fill="red" />`,
    `<path stroke={on || "#A43C30"} />`,
    `const brand = "#A43C30"`,
  ]) {
    assert.equal(hardCoded("a.tsx", source).length, 1, source);
  }
  for (const css of [`a { color: red; }`, `a { border: 1px solid #333 }`, `a { font-family: Arial; }`, `a { @apply bg-red-500; }`]) {
    assert.equal(hardCoded("a.css", css).length, 1, css);
  }
});

test("leaves sizes, tokens, ordinary text and comments alone", () => {
  for (const source of [
    `"p-[calc(--spacing(6)-1px)] before:-inset-y-[calc(--spacing(1)+1px)] [animation-duration:700ms]"`,
    `"text-[13px] text-[length:var(--x)] text-(length:--x) border-[3px] border-x-2 stroke-2 bg-[url(/a.png)]"`,
    `"text-lg text-balance text-on-primary bg-primary/90 hover:bg-foreground/6 border-transparent text-current"`,
    `"font-heading font-title font-medium font-black font-[550] shadow-none ring-2"`,
    `<path fill="none" stroke="currentColor" />`,
    `<a href="#add">Pick #fff or red</a>`,
    `<Badge color="red" />`,
    `// "#fff" and bg-red-500`,
    `const title = "Invoice #1234 is red (approx. 5)"`,
    `({ color: tone === "red" ? "inherit" : undefined })`,
    `({ outline: "border-muted/75 text-foreground" })`,
    `({ width: "var(--x)", transform: "rotate(5deg)", fill: "url(#fade)" })`,
  ]) {
    assert.deepEqual(hardCoded("a.tsx", source), [], source);
  }
  assert.deepEqual(hardCoded("a.css", `/* red #fff */ a:hover, #add { color: inherit; margin: 4px; @apply bg-surface; }`), []);
});

// Colour pairs

rule("a text colour that no pair has", {
  broken: { "components/badge/index.tsx": code("text-foreground md:text-muted/75") },
  message: /^components\/badge\/index\.tsx:1: uses "md:text-muted\/75".*Add \["muted"/,
  fixed: { "components/badge/settings.ts": settings({ pairs: [["foreground", "background"], ["muted", "background"]] }) },
});
rule("a background that no pair has", {
  broken: { "components/badge/index.tsx": code("text-foreground bg-surface/90") },
  message: /uses "bg-surface\/90".*Add \[the text on it, "surface"\]/,
  fixed: { "components/badge/settings.ts": settings({ pairs: [["foreground", "surface"]] }) },
});
rule("text in a colour that is only declared as a background", {
  broken: { "components/badge/index.tsx": code("text-background hover:bg-foreground/6") },
  message: /uses "text-background", but no colour pair has `background` as its text/,
  fixed: { "components/badge/index.tsx": code("text-foreground hover:bg-foreground/6") },
});

// Contrast: #777777 is 4.48:1 on white, and #767676 is 4.54:1.

rule("a style with too little contrast, in one mode, for every component that needs it", {
  broken: { ...panel, "styles/plain.json": style("Plain", { foreground: { light: "#777777", dark: "#ffffff" } }), "components/panel/settings.ts": settings({ group: "molecule" }), "components/panel/index.tsx": code("") },
  message: /^styles\/plain\.json: `foreground` text on `background` is 4\.47:1 in light mode \(#777777 on #ffffff\), but needs 4\.5:1\..*Used by: Badge, Panel\.$/,
  fixed: { "styles/plain.json": style("Plain", { foreground: { light: "#767676", dark: "#ffffff" } }) },
});

rule("too little contrast between a component's own colours", {
  broken: {
    "components/badge/index.tsx": code("font-[Arial] text-[#777777] bg-[#ffffff]"),
    "components/badge/settings.ts": settings({ ownColors: [["#777777", "#ffffff"]] }),
  },
  message: /^components\/badge\/settings\.ts: #777777 text on #ffffff is 4\.47:1, but needs 4\.5:1\./,
  fixed: {
    "components/badge/index.tsx": code("font-[Arial] text-[#767676] bg-[#ffffff]"),
    "components/badge/settings.ts": settings({ ownColors: [["#767676", "#ffffff"]] }),
  },
});

// The command

test("the command passes without components, and fails with every problem it found", () => {
  const run = (files: Files) => {
    const script = fileURLToPath(new URL("./check.ts", import.meta.url));
    return spawnSync(process.execPath, ["--import", import.meta.resolve("tsx"), script], { cwd: folderWith(files), encoding: "utf8" });
  };
  const empty = run({});
  assert.equal(empty.status, 0, empty.stderr);
  const broken = run({ ...project, "components/badge/docs.md": null, "components/badge/component.json": null });
  assert.equal(broken.status, 1);
  assert.match(broken.stderr, /docs\.md: is missing[^]*component\.json: is missing/);
});
