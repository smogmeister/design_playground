// For the server only: imports.ts brings the whole TypeScript compiler.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { importedComponents } from "./imports";

/** What the Docs and Specs tabs show from a component's folder. Text is null when a file is missing. */
export type ComponentSource = { docs: string | null; code: CodeFile[]; uses: string[] };
type CodeFile = { file: string; text: string | null };
export type Sources = Record<string, ComponentSource>;

/** `ids` are the known component folders, never something from a request. */
export function readSources(ids: string[]): Sources {
  return Object.fromEntries(ids.map((id) => [id, readSource(id, ids)]));
}

function readSource(id: string, ids: string[]): ComponentSource {
  const folder = join(/* turbopackIgnore: true */ process.cwd(), "components", id);
  const files = list(folder).filter((file) => /(?<!\.test)\.(tsx?|jsx?|mjs|css)$/.test(file));
  const scripts = files.filter((file) => !file.endsWith(".css"));
  const imported = new Set(scripts.flatMap((file) => importedComponents(`components/${id}/${file}`, read(folder, file) ?? "")));
  // index.tsx always comes first, also when it is missing. Specs shows what is in settings.ts as a list.
  const shown = ["index.tsx", ...files.filter((file) => file !== "index.tsx" && file !== "settings.ts").sort()];
  return {
    docs: read(folder, "docs.md"),
    code: shown.map((file) => ({ file, text: read(folder, file) })),
    uses: ids.filter((other) => other !== id && imported.has(other)),
  };
}

/** Every file in the folder, also in deeper ones, with forward slashes. */
function list(folder: string): string[] {
  try {
    return readdirSync(folder, { recursive: true, encoding: "utf8" }).map((file) => file.replaceAll("\\", "/"));
  } catch {
    return []; // deleted a moment ago
  }
}

/** Null when there is no such file, or when another program has it locked: showing these files is never worth a crash. */
function read(folder: string, file: string): string | null {
  try {
    const text = readFileSync(join(/* turbopackIgnore: true */ folder, file), "utf8");
    // Astryx's code block hides empty lines that end the Windows way.
    return text.replace(/^\uFEFF/, "").replaceAll("\r\n", "\n");
  } catch {
    return null;
  }
}
