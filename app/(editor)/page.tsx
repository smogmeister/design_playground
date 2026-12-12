import { connection } from "next/server";
import { Editor } from "../../editor/editor";
import { readFiles } from "../../lib/files";

export default async function EditorPage() {
  await connection(); // read the files again on every request
  return <Editor files={readFiles()} />;
}
