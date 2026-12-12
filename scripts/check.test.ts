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
    name: "Badge",
    group: "atom",
    variants: ["default"],
    settings: { size: { section: "layout", type: "select", options: ["small", "large"], default: "small" } },
    states: ["default"],
    parts: {},
    pairs: [["foreground", "background"]],
    ...changes,
  })};`;
const look = (changes = {}) =>
  JSON.stringify({ quiet: { name: "Quiet", variant: "default", settings: {}, overrides: {}, ...changes } });
const code = (className: string) => `export default () => <p className="${className}">Text</p>;`;

type Files = Record<string, string | null>;
const badge: Files = {
  "components/badge/index.tsx": code("text-foreground"),
  "components/badge/settings.ts": settings(),
  "components/badge/docs.md": "# Badge",
  "components/badge/looks.json": "{}",
};
/** Holds a Badge, and fills its own background. */
const panel: Files = {
  "components/panel/index.tsx": `import Badge from "../badge";\nexport default () => <div className="bg-surface"><Badge /></div>;`,
  "components/panel/settings.ts": settings({ name: "Panel", group: "molecule", parts: { tag: "badge" }, pairs: [["foreground", "surface"]] }),
  "components/panel/docs.md": "# Panel",
  "components/panel/looks.json": "{}",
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
rule("a part holds a component that doesn't exist", {
  broken: { "components/badge/settings.ts": settings({ parts: { icon: "ikon" } }) },
  message: /^components\/badge\/settings\.ts: the part "icon" holds "ikon"/,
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

// Looks

for (const [name, changes, message, fixed] of [
  ["a variant", { variant: "wide" }, /"Quiet" has the variant "wide".*Use one of: default\./, {}],
  ["a setting", { settings: { tone: "red" } }, /has the setting "tone".*Use one of: size\./, {}],
  ["a setting's value", { settings: { size: "huge" } }, /has "huge" for "size"/, { settings: { size: "large" } }],
  ["a part", { overrides: { icon: {} } }, /overrides the part "icon"/, { overrides: { "": {} } }],
  ["a style", { overrides: { "": { style: "ink" } } }, /uses the style "ink".*Use one of: plain\./, { overrides: { "": { style: "plain" } } }],
] as const) {
  rule(`a look with ${name} that doesn't exist`, {
    broken: { "components/badge/looks.json": look(changes) },
    message: new RegExp(`^components/badge/looks\\.json: the look .*${message.source}`),
    fixed: { "components/badge/looks.json": look(fixed) },
  });
}
rule("looks.json isn't JSON", {
  broken: { "components/badge/looks.json": "{" },
  message: /^components\/badge\/looks\.json: is not valid JSON/,
  fixed: { "components/badge/looks.json": look() },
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
rule("a larger component, also from a deeper folder", {
  broken: { ...panel, "components/badge/icons/dot.tsx": `import Panel from "../../panel";` },
  message: /^components\/badge\/icons\/dot\.tsx: imports "panel", which is larger \(molecule\) than "badge" \(atom\)/,
  fixed: { "components/panel/settings.ts": settings({ parts: { tag: "badge" }, pairs: [["foreground", "surface"]] }) },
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
  broken: { ...panel, "styles/plain.json": style("Plain", { foreground: { light: "#777777", dark: "#ffffff" } }), "components/panel/settings.ts": settings({ name: "Panel", group: "molecule" }), "components/panel/index.tsx": code("") },
  message: /^styles\/plain\.json: `foreground` text on `background` is 4\.47:1 in light mode \(#777777 on #ffffff\), but needs 4\.5:1\..*Used by: Badge, Panel\.$/,
  fixed: { "styles/plain.json": style("Plain", { foreground: { light: "#767676", dark: "#ffffff" } }) },
});

const override = (token: string, light: string) => ({ values: { colors: { [token]: { light } } } });
rule("a look with too little contrast, under every active style", {
  broken: { "styles/ink.json": style("Ink"), "components/badge/looks.json": look({ overrides: { "": override("foreground", "#777777") } }) },
  message: /^components\/badge\/looks\.json: the look "Quiet" has too little contrast: .*in light mode.*With the active style: Ink, Plain\.$/,
  fixed: { "components/badge/looks.json": look({ overrides: { "": override("foreground", "#767676") } }) },
});
rule("a look that uses another style under a colour of its own", {
  broken: {
    "styles/ink.json": style("Ink", { background: { light: "#888888", dark: "#000000" } }),
    "components/badge/looks.json": look({ overrides: { "": { style: "ink", ...override("foreground", "#444444") } } }),
  },
  message: /the look "Quiet".*#444444 on #888888/,
  fixed: { "components/badge/looks.json": look({ overrides: { "": { style: "ink" } } }) },
});

const onSurface = settings({ pairs: [["foreground", "surface"]] });
rule("a look whose override reaches a part", {
  broken: {
    ...panel,
    "components/badge/settings.ts": settings({ pairs: [["accent", "surface"]] }),
    "components/badge/index.tsx": code("text-accent"),
    "components/panel/looks.json": look({ overrides: { "": override("accent", "#777777") } }),
  },
  message: /^components\/panel\/looks\.json: the look "Quiet", in the part "tag", has too little contrast: `accent` text on `surface`/,
  fixed: { "components/panel/looks.json": look({ overrides: { "": override("accent", "#777777"), tag: override("accent", "#767676") } }) },
});
rule("a part's text is judged on its parent's background when it has none of its own", {
  broken: {
    ...panel,
    "components/badge/settings.ts": onSurface,
    "components/panel/looks.json": look({
      overrides: { tag: { values: { colors: { foreground: { light: "#ffffff" }, surface: { light: "#000000" } } } } },
    }),
  },
  message: /in the part "tag".*#ffffff on #ffffff/,
  fixed: { "components/badge/index.tsx": code("bg-surface text-foreground") },
});

// The command

test("the command passes without components, and fails with every problem it found", () => {
  const run = (files: Files) => {
    const script = fileURLToPath(new URL("./check.ts", import.meta.url));
    return spawnSync(process.execPath, ["--import", import.meta.resolve("tsx"), script], { cwd: folderWith(files), encoding: "utf8" });
  };
  const empty = run({});
  assert.equal(empty.status, 0, empty.stderr);
  const broken = run({ ...project, "components/badge/docs.md": null, "components/badge/looks.json": null });
  assert.equal(broken.status, 1);
  assert.match(broken.stderr, /docs\.md: is missing[^]*looks\.json: is missing/);
});
