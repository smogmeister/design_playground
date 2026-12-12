import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const problems: string[] = [];

const componentFiles = existsSync("components") ? readdirSync("components", { recursive: true, encoding: "utf8" }) : [];
for (const name of componentFiles) {
  if (!/\.(tsx?|jsx?|mjs|css)$/.test(name)) continue;
  const file = join("components", name);
  if (/["'`]@astryxdesign\//.test(readFileSync(file, "utf8"))) {
    problems.push(`${file}: imports Astryx, which is only for the editor. Build it with plain Tailwind instead.`);
  }
}

if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exitCode = 1;
}
