import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, posix } from "node:path";
import { pathToFileURL } from "node:url";
import { z } from "zod";
import { contrast, minimumContrast } from "../lib/contrast";
import { importedComponents, importedFiles, importedPaths } from "../lib/imports";
import {
  componentInfoSchema,
  componentSettingsSchema,
  idSchema,
  own,
  styleSchema,
  type ComponentInfo,
  type Components,
  type Mode,
  type Styles,
} from "../lib/schema";
import { hardCoded, usedColours } from "./source";

const required = {
  "index.tsx": "Add the component itself, as the default export.",
  "settings.ts": "Add its group, variants, settings, states and colour pairs.",
  "docs.md": "Describe what it is for, when to use it and when not to.",
  "component.json": 'Add its name, such as { "name": "Card" }.',
};
const groups = componentSettingsSchema.shape.group.options;
const modes: Mode[] = ["light", "dark"];

/** Everything wrong with the components and styles in `root`. Each message names the file, the problem and the fix. */
export async function findProblems(root: string): Promise<string[]> {
  const problems: string[] = [];
  const read = (file: string) => readFileSync(join(root, file), "utf8").replace(/^﻿/, "");
  const list = (folder: string) =>
    existsSync(join(root, folder)) ? readdirSync(join(root, folder), { withFileTypes: true }) : [];

  // lib/files.ts isn't used for this: it also opens workspace.json, and can move it aside.
  function readJson<T>(file: string, schema: z.ZodType<T>): T | undefined {
    try {
      const result = schema.safeParse(JSON.parse(read(file)));
      if (result.success) return result.data;
      problems.push(`${file}: has the wrong shape. Fix this:\n${z.prettifyError(result.error)}`);
    } catch (error) {
      problems.push(`${file}: is not valid JSON. Fix this: ${(error as Error).message}`);
    }
  }

  // Styles

  const styles: Styles = {};
  const styleIds = list("styles").flatMap(({ name }) => (name.endsWith(".json") ? name.slice(0, -".json".length) : []));
  for (const id of styleIds) {
    const file = `styles/${id}.json`;
    if (!idSchema.safeParse(id).success) problems.push(`${file}: ${badName("file")}`);
    const style = readJson(file, styleSchema);
    if (style) styles[id] = style;
  }

  // Files and settings

  const ids = list("components").flatMap((entry) => (entry.isDirectory() ? entry.name : []));
  const components: Components = {};
  const info: Record<string, ComponentInfo> = {};
  for (const id of ids) {
    const folder = `components/${id}`;
    if (!idSchema.safeParse(id).success) problems.push(`${folder}: ${badName("folder")}`);
    for (const [name, fix] of Object.entries(required)) {
      const file = `${folder}/${name}`;
      if (!existsSync(join(root, file))) problems.push(`${file}: is missing. ${fix}`);
      else if (read(file).trim() === "") problems.push(`${file}: is empty. ${fix}`);
      else if (name === "component.json") {
        const found = readJson(file, componentInfoSchema);
        if (found) info[id] = found;
      } else if (name === "settings.ts") {
        try {
          const module = await import(pathToFileURL(join(root, file)).href);
          const result = componentSettingsSchema.safeParse(module.default);
          if (result.success) components[id] = result.data;
          else problems.push(`${file}: its default export is not valid. Fix this:\n${z.prettifyError(result.error)}`);
        } catch (error) {
          problems.push(`${file}: can't be loaded. Fix this: ${(error as Error).message}`);
        }
      }
    }
  }

  for (const [id, { variationOf }] of Object.entries(info)) {
    if (variationOf === undefined) continue;
    const originals = ids.filter((other) => other !== id && own(info, other)?.variationOf === undefined);
    if (originals.includes(variationOf)) continue;
    const reason = ids.includes(variationOf) ? "is a variation itself" : "doesn't exist";
    problems.push(
      `components/${id}/component.json: is a variation of "${variationOf}", which ${reason}. ${originals.length ? `Use one of: ${originals.join(", ")}.` : "Remove variationOf."}`,
    );
  }
  const nameOf = (id: string) => {
    const { name = id, variationOf } = own(info, id) ?? {};
    return variationOf === undefined ? name : `${own(info, variationOf)?.name ?? variationOf}: ${name}`;
  };

  // Source

  const sources = list("components").length ? readdirSync(join(root, "components"), { recursive: true, encoding: "utf8" }) : [];
  for (const name of sources) {
    if (!/(?<!\.test)\.(tsx?|jsx?|mjs|css)$/.test(name)) continue;
    const file = posix.join("components", name.replaceAll("\\", "/"));
    const id = file.split("/")[1];
    const source = read(file);

    if (/["'`]@astryxdesign\//.test(source)) {
      problems.push(`${file}: imports Astryx, which is only for the editor. Build it with plain Tailwind instead.`);
    }
    if (!own(components, id)?.ownColors) {
      for (const { line, problem } of hardCoded(file, source)) problems.push(`${file}:${line}: ${problem}.`);
    }

    const isCode = !file.endsWith(".css");
    if (isCode && importedFiles(file, source).some((path) => /^(editor|app\/\(editor\))(\/|$)/.test(path))) {
      problems.push(`${file}: imports from the editor, which is built with Astryx. Build it with plain Tailwind instead.`);
    }
    if (isCode && importedPaths(source).some((path) => path.startsWith("next/font"))) {
      problems.push(`${file}: loads its own font. Use font-heading or font-body, so the font follows the style.`);
    }
    const settings = own(components, id);
    if (!settings) continue;
    for (const other of isCode ? importedComponents(file, source) : []) {
      const group = own(components, other)?.group;
      if (!group || groups.indexOf(group) <= groups.indexOf(settings.group)) continue;
      problems.push(
        `${file}: imports "${other}", which is larger (${group}) than "${id}" (${settings.group}). Use only components of the same size or smaller, or change the group in settings.ts.`,
      );
    }

    for (const { line, token, word, isText } of usedColours(file, source)) {
      // Hover fills such as bg-foreground/6 use a text colour, so a background may be on either side of a pair.
      if (settings.pairs.some(([text, background]) => token === text || (!isText && token === background))) continue;
      const pair = isText ? `["${token}", the background behind it]` : `[the text on it, "${token}"]`;
      problems.push(
        `${file}:${line}: uses "${word}", but no colour pair has \`${token}\` as ${isText ? "its text" : "a colour"}. Add ${pair} to \`pairs\` in settings.ts, so its contrast is checked.`,
      );
    }
  }

  // Contrast. One message for everything that has the same problem.

  const lowContrast = new Map<string, Set<string>>();
  function checkPair(message: (problem: string) => string, where: string, [text, background]: string[], on: [string, string], mode: Mode) {
    const ratio = contrast(...on);
    if (ratio >= minimumContrast) return;
    const key = message(`\`${text}\` text on \`${background}\` is ${roundDown(ratio)}:1 in ${mode} mode (${on.join(" on ")}), but needs ${minimumContrast}:1`);
    lowContrast.set(key, (lowContrast.get(key) ?? new Set()).add(where));
  }

  for (const [id, { ownColors = [] }] of Object.entries(components)) {
    for (const [text, background] of ownColors) {
      const ratio = contrast(text, background);
      if (ratio >= minimumContrast) continue;
      problems.push(
        `components/${id}/settings.ts: ${text} text on ${background} is ${roundDown(ratio)}:1, but needs ${minimumContrast}:1. Change one of the two colours, here and in the component.`,
      );
    }
  }

  for (const [styleId, style] of Object.entries(styles)) {
    for (const mode of modes) {
      for (const [id, { pairs }] of Object.entries(components)) {
        for (const pair of pairs) {
          const colours = pair.map((token) => style.colors[token][mode]) as [string, string];
          checkPair((problem) => `styles/${styleId}.json: ${problem}. Change one of the two colours. Used by`, nameOf(id), pair, colours, mode);
        }
      }
    }
  }

  return [...problems, ...[...lowContrast].map(([problem, where]) => `${problem}: ${[...where].join(", ")}.`)];
}

/** So 4.499 doesn't show as 4.50. */
const roundDown = (ratio: number) => (Math.floor(ratio * 100) / 100).toFixed(2);

const badName = (kind: string) => `the ${kind} name needs only lowercase letters, digits and hyphens, at most 60. Rename it.`;
