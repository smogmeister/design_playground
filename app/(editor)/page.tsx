import { connection } from "next/server";
import { Editor } from "../../editor/editor";
import { readSources } from "../../lib/component-source";
import { readFiles } from "../../lib/files";

export default async function EditorPage() {
  await connection(); // read the files again on every request
  const files = readFiles();
  return <Editor files={files} sources={readSources(Object.keys(files.components))} />; // has every component folder
}
