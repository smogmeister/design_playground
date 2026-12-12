import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, posix } from "node:path";
import { pathToFileURL } from "node:url";
import { z } from "zod";
import { contrast, minimumContrast } from "../lib/contrast";
import { importedPaths } from "../lib/imports";
import {
  componentSettingsSchema,
  idSchema,
  isValidSetting,
  looksSchema,
  own,
  partPaths,
  styleSchema,
  type Components,
  type Looks,
  type Mode,
  type Overrides,
  type Style,
  type Styles,
} from "../lib/schema";
import { styleVars } from "../lib/style-vars";
import { hardCoded, usedColours } from "./source";

const required = {
  "index.tsx": "Add the component itself, as the default export.",
  "settings.ts": "Add its group, variants, settings, states, parts and colour pairs.",
  "docs.md": "Describe what it is for, when to use it and when not to.",
  "looks.json": "Add it with {} as its content.",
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
  const looks: Record<string, Looks> = {};
  for (const id of ids) {
    const folder = `components/${id}`;
    if (!idSchema.safeParse(id).success) problems.push(`${folder}: ${badName("folder")}`);
    for (const [name, fix] of Object.entries(required)) {
      const file = `${folder}/${name}`;
      if (!existsSync(join(root, file))) problems.push(`${file}: is missing. ${fix}`);
      else if (read(file).trim() === "") problems.push(`${file}: is empty. ${fix}`);
      else if (name === "looks.json") looks[id] = readJson(file, looksSchema) ?? {};
      else if (name === "settings.ts") {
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
  for (const [id, { parts }] of Object.entries(components)) {
    for (const [part, child] of Object.entries(parts)) {
      if (ids.includes(child)) continue;
      problems.push(`components/${id}/settings.ts: the part "${part}" holds "${child}", which doesn't exist. Use a folder name from components/.`);
    }
  }

  // Source

  /** The tokens each component fills a background with itself. */
  const fills: Record<string, Set<string>> = {};
  const sources = list("components").length ? readdirSync(join(root, "components"), { recursive: true, encoding: "utf8" }) : [];
  for (const name of sources) {
    if (!/(?<!\.test)\.(tsx?|jsx?|mjs|css)$/.test(name)) continue;
    const file = posix.join("components", name.replaceAll("\\", "/"));
    const id = file.split("/")[1];
    const source = read(file);

    if (/["'`]@astryxdesign\//.test(source)) {
      problems.push(`${file}: imports Astryx, which is only for the editor. Build it with plain Tailwind instead.`);
    }
    for (const { line, problem } of hardCoded(file, source)) problems.push(`${file}:${line}: ${problem}.`);

    const imported = file.endsWith(".css") ? [] : importedPaths(source);
    if (imported.some((path) => path.startsWith("next/font"))) {
      problems.push(`${file}: loads its own font. Use font-heading or font-body, so the font follows the style.`);
    }
    const settings = own(components, id);
    if (!settings) continue;
    for (const path of imported) {
      const other = path.startsWith(".") ? posix.join(posix.dirname(file), path).match(/^components\/([^/]+)/)?.[1] : undefined;
      const group = other && own(components, other)?.group;
      if (!group || groups.indexOf(group) <= groups.indexOf(settings.group)) continue;
      problems.push(
        `${file}: imports "${other}", which is larger (${group}) than "${id}" (${settings.group}). Use only components of the same size or smaller, or change the group in settings.ts.`,
      );
    }

    for (const { line, token, word, isText, isFill } of usedColours(file, source)) {
      if (isFill) (fills[id] ??= new Set()).add(token);
      // Hover fills such as bg-foreground/6 use a text colour, so a background may be on either side of a pair.
      if (settings.pairs.some(([text, background]) => token === text || (!isText && token === background))) continue;
      const pair = isText ? `["${token}", the background behind it]` : `[the text on it, "${token}"]`;
      problems.push(
        `${file}:${line}: uses "${word}", but no colour pair has \`${token}\` as ${isText ? "its text" : "a colour"}. Add ${pair} to \`pairs\` in settings.ts, so its contrast is checked.`,
      );
    }
  }

  // Looks

  for (const [id, componentLooks] of Object.entries(looks)) {
    const settings = own(components, id);
    if (!settings) continue;
    const parts = partPaths(components, id);
    for (const look of Object.values(componentLooks)) {
      const report = (problem: string) => problems.push(`components/${id}/looks.json: the look "${look.name}" ${problem}`);
      const oneOf = (names: string[]) => (names.length ? `Use one of: ${names.join(", ")}.` : "Remove it.");
      if (!settings.variants.includes(look.variant)) {
        report(`has the variant "${look.variant}", which doesn't exist. ${oneOf(settings.variants)}`);
      }
      for (const [name, value] of Object.entries(look.settings)) {
        const setting = own(settings.settings, name);
        if (!setting) report(`has the setting "${name}", which doesn't exist. ${oneOf(Object.keys(settings.settings))}`);
        else if (!isValidSetting(setting, value)) {
          const { section: _, ...allowed } = setting;
          report(`has ${JSON.stringify(value)} for "${name}", which doesn't fit. Use a value that fits ${JSON.stringify(allowed)}.`);
        }
      }
      for (const [part, override] of Object.entries(look.overrides)) {
        if (part !== "" && !own(parts, part)) report(`overrides the part "${part}", which doesn't exist. ${oneOf(Object.keys(parts))}`);
        if (override.style !== undefined && !styleIds.includes(override.style)) {
          report(`uses the style "${override.style}", which doesn't exist. ${oneOf(styleIds)}`);
        }
      }
    }
  }

  // Contrast. One message for everything that has the same problem.

  const lowContrast = new Map<string, Set<string>>();
  function checkPair(message: (problem: string) => string, where: string, [text, background]: string[], on: [string, string], mode: Mode) {
    const ratio = contrast(...on);
    if (ratio >= minimumContrast) return;
    // Rounded down, so 4.499 doesn't show as 4.50.
    const shown = (Math.floor(ratio * 100) / 100).toFixed(2);
    const key = message(`\`${text}\` text on \`${background}\` is ${shown}:1 in ${mode} mode (${on.join(" on ")}), but needs ${minimumContrast}:1`);
    lowContrast.set(key, (lowContrast.get(key) ?? new Set()).add(where));
  }

  for (const [styleId, style] of Object.entries(styles)) {
    for (const mode of modes) {
      for (const [id, { name, pairs }] of Object.entries(components)) {
        for (const pair of pairs) {
          const colours = pair.map((token) => style.colors[token][mode]) as [string, string];
          checkPair((problem) => `styles/${styleId}.json: ${problem}. Change one of the two colours. Used by`, name, pair, colours, mode);
        }
        for (const look of Object.values(own(looks, id) ?? {})) {
          for (const { part, child, colour } of lookColours(id, style, look.overrides, mode)) {
            for (const pair of own(components, child)?.pairs ?? []) {
              const colours: [string, string] = [colour(pair[0]), colour(pair[1], true)];
              // Without a difference the style itself has the problem, which is reported above.
              if (pair.every((token, i) => style.colors[token][mode] === colours[i])) continue;
              const place = part ? `, in the part "${part}",` : "";
              checkPair(
                (problem) => `components/${id}/looks.json: the look "${look.name}"${place} has too little contrast: ${problem}. Change its overrides. With the active style`,
                style.name,
                pair,
                colours,
                mode,
              );
            }
          }
        }
      }
    }
  }

  /** The colours in a look, for the component itself (part "") and everything nested in it. The closest override wins. */
  function lookColours(id: string, style: Style, overrides: Overrides, mode: Mode) {
    const vars = styleVars(style, overrides, styles, mode);
    const children: Record<string, string> = { "": id, ...partPaths(components, id) };
    const parentOf = (part: string) => part.slice(0, Math.max(0, part.lastIndexOf("/")));
    const text = (part: string, token: string): string =>
      own(own(vars, part) ?? {}, `--pg-${token}`) ?? text(parentOf(part), token);
    // A part that doesn't fill its own background sits on its parent's, which the part's override doesn't change.
    const background = (part: string, token: string): string =>
      part === "" || own(fills, children[part])?.has(token) ? text(part, token) : background(parentOf(part), token);
    return Object.entries(children).map(([part, child]) => ({
      part,
      child,
      colour: (token: string, isBackground = false) => (isBackground ? background : text)(part, token),
    }));
  }

  return [...problems, ...[...lowContrast].map(([problem, where]) => `${problem}: ${[...where].join(", ")}.`)];
}

const badName = (kind: string) => `the ${kind} name needs only lowercase letters, digits and hyphens, at most 60. Rename it.`;
