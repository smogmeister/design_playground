// For the server and scripts only: in editor code this would send the whole TypeScript compiler to the browser.
import { posix } from "node:path";
import ts from "typescript";

/** Every path a source file imports, type-only imports included. */
export function importedPaths(source: string): string[] {
  return ts.preProcessFile(source).importedFiles.map((file) => file.fileName);
}

/**
 * What a file imports from this project, such as "components/button". `file` is its own path, also from the
 * project's folder and with forward slashes.
 * shortcut: understands relative imports only, extend it if tsconfig ever gets a path alias.
 */
export function importedFiles(file: string, source: string): string[] {
  return importedPaths(source).flatMap((path) => (path.startsWith(".") ? posix.join(posix.dirname(file), path) : []));
}

/** The ids of the components a file imports from. Includes its own when it imports a file next to it. */
export function importedComponents(file: string, source: string): string[] {
  const ids = importedFiles(file, source).flatMap((path) => path.match(/^components\/([^/]+)/)?.[1] ?? []);
  return [...new Set(ids)];
}
