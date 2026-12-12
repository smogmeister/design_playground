// For the server and scripts only: in editor code this would send the whole TypeScript compiler to the browser.
import ts from "typescript";

/** Every path a source file imports, type-only imports included. */
export function importedPaths(source: string): string[] {
  return ts.preProcessFile(source).importedFiles.map((file) => file.fileName);
}

/**
 * The ids of the other components that a file directly inside components/<id>/ imports.
 * shortcut: understands "../button" and "../../components/button", extend it if tsconfig ever gets a path alias.
 */
export function importedComponents(source: string): string[] {
  const ids = importedPaths(source).flatMap((path) => path.match(/^\.\.\/(?:\.\.\/components\/)?([a-z0-9-]+)(?:\/|$)/)?.[1] ?? []);
  return [...new Set(ids)];
}
