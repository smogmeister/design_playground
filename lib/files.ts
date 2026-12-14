// The only module that touches stored files.
//
// Everything here is synchronous on purpose. Node finishes one save before it starts the next, so two
// saves can't both pass the fingerprint check, and a style can't gain a use while it is being deleted.
import { createHash, randomInt } from "node:crypto";
import { cpSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { z } from "zod";
import { readSources } from "./component-source";
import {
  componentInfoSchema,
  copyBodySchema,
  DEFAULT_STYLE,
  deleteBodySchema,
  isFileId,
  saveBodySchema,
  styleSchema,
  toId,
  workspaceSchema,
  type ComponentInfo,
  type CopyAnswer,
  type SaveAnswer,
  type Style,
  type Workspace,
} from "./schema";

/** A missing file has neither data nor fingerprint. A broken one has an error that names the file. */
export type StoredFile<T> = { data: T | null; fingerprint: string | null; error?: string };

export type StoredFiles = {
  styles: Record<string, StoredFile<Style>>;
  /** By component id. Holds every component, also those without a component.json. */
  components: Record<string, StoredFile<ComponentInfo>>;
  workspace: StoredFile<Workspace>;
};

export type Answer<T = SaveAnswer> = { status: 200 | 400 | 403 | 404 | 409; body: T };

const WORKSPACE = "workspace.json";
const stylePath = (id: string) => `styles/${id}.json`;
const folderPath = (component: string) => `components/${component}`;
const infoPath = (component: string) => `${folderPath(component)}/component.json`;
/** Deleted components and styles. Not in git, and the dot keeps it out of the type check. */
const TRASH = ".trash";

// Reading

export function readFiles(): StoredFiles {
  const styleIds = list("styles").flatMap((entry) => (entry.isFile() && entry.name.endsWith(".json") ? basename(entry.name, ".json") : []));
  return {
    styles: Object.fromEntries(styleIds.map((id) => [id, readStyle(id)])),
    components: Object.fromEntries(componentIds().map((id) => [id, read(infoPath(id), componentInfoSchema)])),
    workspace: readWorkspace(),
  };
}

function readStyle(id: string): StoredFile<Style> {
  if (isFileId(id)) return read(stylePath(id), styleSchema);
  const error = `${stylePath(id)} needs a file name with only lowercase letters, digits and hyphens.`;
  return { data: null, fingerprint: null, error };
}

/** A broken workspace is moved aside, so the app can start fresh without losing what was in it. */
function readWorkspace(): StoredFile<Workspace> {
  const file = read(WORKSPACE, workspaceSchema);
  if (!file.error || !isDevelopment()) return file;
  retry(() => renameSync(path(WORKSPACE), path("workspace.broken.json")));
  return { ...file, error: `${file.error} It was moved to workspace.broken.json.` };
}

function read<T>(file: string, schema: z.ZodType<T>): StoredFile<T> {
  let bytes: Buffer;
  try {
    bytes = retry(() => readFileSync(path(file)));
  } catch (error) {
    if (hasCode(error, "ENOENT")) return { data: null, fingerprint: null };
    throw error;
  }
  try {
    // Windows PowerShell starts the files it writes with a byte order mark, which JSON.parse rejects.
    const result = schema.safeParse(JSON.parse(bytes.toString("utf8").replace(/^﻿/, "")));
    if (result.success) return { data: result.data, fingerprint: hash(bytes) };
    return { data: null, fingerprint: null, error: `${file} has the wrong shape.\n${z.prettifyError(result.error)}` };
  } catch (error) {
    return { data: null, fingerprint: null, error: `${file} is not valid JSON. ${(error as Error).message}` };
  }
}

/** components/ is listed because lib/settings.ts only works inside Next. */
function componentIds(): string[] {
  return list("components").flatMap((entry) => (entry.isDirectory() && isFileId(entry.name) ? entry.name : []));
}

function list(folder: string) {
  try {
    return readdirSync(path(folder), { withFileTypes: true });
  } catch (error) {
    if (hasCode(error, "ENOENT")) return [];
    throw error;
  }
}

// Writing

export function saveWorkspace(body: unknown): Answer {
  return save(WORKSPACE, workspaceSchema, body, readWorkspace);
}

export function saveStyle(id: string, body: unknown): Answer {
  if (!isFileId(id)) return notFound;
  return save(stylePath(id), styleSchema, body);
}

export function saveComponent(id: string, body: unknown): Answer {
  if (!componentIds().includes(id)) return notFound;
  return save(infoPath(id), componentInfoSchema, body);
}

/** Copies a component's folder. A copy of a variation belongs to the same component as that variation. */
export function copyComponent(id: string, body: unknown): Answer<CopyAnswer> {
  if (!isDevelopment()) return forbidden;
  if (!componentIds().includes(id)) return notFound;
  const parsed = copyBodySchema.safeParse(body);
  if (!parsed.success) return invalid(z.prettifyError(parsed.error));
  const source = read(infoPath(id), componentInfoSchema);
  if (source.error) return invalid(source.error);

  const variationOf = source.data?.variationOf ?? id;
  const info: ComponentInfo = { name: parsed.data.name, variationOf };
  const taken = list("components").map((entry) => entry.name.toLowerCase());
  const copy = toId(`${variationOf} ${info.name}`, taken, "component");
  const content = toFile(info);

  // Put together elsewhere, so the app never loads half a component.
  const temporary = `${TRASH}/${copy}.${process.pid}.tmp`;
  try {
    mkdirSync(path(TRASH), { recursive: true });
    retry(() =>
      cpSync(path(folderPath(id)), path(temporary), {
        recursive: true,
        filter: (file) => !/\.(test\.[jt]sx?|tmp)$/.test(file),
      }),
    );
    writeFileSync(path(`${temporary}/component.json`), content);
    retry(() => renameSync(path(temporary), path(folderPath(copy))));
  } finally {
    rmSync(path(temporary), { recursive: true, force: true });
  }
  return { status: 200, body: { id: copy, info, fingerprint: hash(content) } };
}

/** Moves a component to the trash folder, and its variations with it. */
export function deleteComponent(id: string, body: unknown): Answer {
  if (!isDevelopment()) return forbidden;
  const ids = componentIds();
  if (!ids.includes(id)) return notFound;
  const parsed = deleteBodySchema.safeParse(body);
  if (!parsed.success) return invalid(z.prettifyError(parsed.error));

  const current = read(infoPath(id), componentInfoSchema);
  if (current.error) return invalid(current.error);
  if (current.fingerprint !== parsed.data.base) return changed(current);

  const variations =
    current.data?.variationOf === undefined
      ? ids.filter((other) => read(infoPath(other), componentInfoSchema).data?.variationOf === id)
      : [];
  // The component goes last. If a folder is locked halfway, what is left still belongs together, and trying again works.
  const deleted = [...variations, id];
  const by = Object.entries(readSources(ids)).flatMap(([other, { uses }]) =>
    !deleted.includes(other) && uses.some((used) => deleted.includes(used)) ? other : [],
  );
  if (by.length > 0) return { status: 409, body: { error: "in-use", by } };

  mkdirSync(path(TRASH), { recursive: true });
  for (const folder of deleted) {
    const trashed = toId(folder, list(TRASH).map((entry) => entry.name), "component");
    retry(() => renameSync(path(folderPath(folder)), path(`${TRASH}/${trashed}`)));
  }
  return { status: 200, body: { fingerprint: null } };
}

/** Moves a style to the trash folder. */
export function deleteStyle(id: string, body: unknown): Answer {
  if (!isDevelopment()) return forbidden;
  if (!isFileId(id)) return notFound;
  const parsed = deleteBodySchema.safeParse(body);
  if (!parsed.success) return invalid(z.prettifyError(parsed.error));

  const current = readStyle(id);
  if (current.error) return invalid(current.error);
  if (current.fingerprint === null) return notFound;
  if (current.fingerprint !== parsed.data.base) return changed(current);

  if ((readWorkspace().data?.activeStyle ?? DEFAULT_STYLE) === id) return { status: 409, body: { error: "in-use" } };

  mkdirSync(path(TRASH), { recursive: true });
  const trashed = toId(id, list(TRASH).map((entry) => basename(entry.name, ".json")), "style");
  retry(() => renameSync(path(stylePath(id)), path(`${TRASH}/${trashed}.json`)));
  return { status: 200, body: { fingerprint: null } };
}

function save<T>(file: string, schema: z.ZodType<T>, body: unknown, readCurrent = () => read(file, schema)): Answer {
  if (!isDevelopment()) return forbidden;
  const parsed = saveBodySchema(schema).safeParse(body);
  if (!parsed.success) return invalid(z.prettifyError(parsed.error));

  const current = readCurrent();
  // A broken workspace has just been moved aside. Any other broken file is yours to fix, so it is never overwritten.
  if (current.error && file !== WORKSPACE) return invalid(current.error);

  const content = toFile(parsed.data.data);
  const fingerprint = hash(content);
  // Already saved: the answer to an earlier, identical request got lost on the way back.
  if (current.fingerprint === fingerprint) return { status: 200, body: { fingerprint } };
  if (current.fingerprint !== parsed.data.base) return changed(current);
  write(file, content);
  return { status: 200, body: { fingerprint } };
}

/** Renaming a finished file into place means nobody can read a half-written one. */
function write(file: string, content: string) {
  const temporary = path(`${file}.${process.pid}.tmp`);
  try {
    retry(() => {
      writeFileSync(temporary, content);
      renameSync(temporary, path(file));
    });
  } finally {
    rmSync(temporary, { force: true });
  }
}

// Helpers

const forbidden = { status: 403, body: { error: "forbidden" } } satisfies Answer;
const notFound = { status: 404, body: { error: "unknown" } } satisfies Answer;
const invalid = (message: string) => ({ status: 400, body: { error: "invalid", message } }) satisfies Answer;
const changed = ({ fingerprint, data }: StoredFile<unknown>): Answer => ({
  status: 409,
  body: { error: "changed", fingerprint, data },
});

function isDevelopment() {
  return process.env.NODE_ENV === "development";
}

/** `file` is always built from a checked id, never from a request. */
function path(file: string) {
  return join(/* turbopackIgnore: true */ process.cwd(), file);
}

function toFile(data: unknown) {
  return `${JSON.stringify(data, null, 2)}\n`;
}

function hash(content: string | Buffer) {
  return createHash("sha256").update(content).digest("hex");
}

function hasCode(error: unknown, ...codes: string[]) {
  return error instanceof Error && "code" in error && codes.includes(error.code as string);
}

/**
 * Windows refuses to replace, and sometimes to open, a file that another program has open at that moment.
 * Trying again at once nearly always works. Pausing every time is worse: Windows rounds pauses to about
 * 15 ms, which can fall into step with a program that keeps reading. So pauses are for files held longer.
 */
function retry<T>(action: () => T): T {
  const giveUpAt = Date.now() + 3000;
  for (let attempt = 1; ; attempt++) {
    try {
      return action();
    } catch (error) {
      if (!hasCode(error, "EPERM", "EACCES", "EBUSY")) throw error;
      if (Date.now() > giveUpAt) {
        throw new Error(`The file is read-only, or another program has it open. ${(error as Error).message}`, { cause: error });
      }
      if (attempt > 100) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, randomInt(5, 50));
    }
  }
}
