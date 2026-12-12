// The only module that touches stored files.
//
// Everything here is synchronous on purpose. Node finishes one save before it starts the next, so two
// saves can't both pass the fingerprint check, and a style can't gain a use while it is being deleted.
import { createHash, randomInt } from "node:crypto";
import { readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { z } from "zod";
import { emptyState } from "../editor/store";
import {
  deleteBodySchema,
  idSchema,
  looksSchema,
  saveBodySchema,
  styleSchema,
  styleUses,
  workspaceSchema,
  type Looks,
  type SaveAnswer,
  type Style,
  type Workspace,
} from "./schema";

/** A missing file has neither data nor fingerprint. A broken one has an error that names the file. */
export type StoredFile<T> = { data: T | null; fingerprint: string | null; error?: string };

export type StoredFiles = {
  styles: Record<string, StoredFile<Style>>;
  /** By component id. Holds every component, also those without a looks.json. */
  looks: Record<string, StoredFile<Looks>>;
  workspace: StoredFile<Workspace>;
};

export type Answer = { status: 200 | 400 | 403 | 404 | 409; body: SaveAnswer };

const WORKSPACE = "workspace.json";
const stylePath = (id: string) => `styles/${id}.json`;
const looksPath = (component: string) => `components/${component}/looks.json`;

// Reading

export function readFiles(): StoredFiles {
  const styleIds = list("styles").flatMap((entry) => (entry.isFile() && entry.name.endsWith(".json") ? basename(entry.name, ".json") : []));
  return {
    styles: Object.fromEntries(styleIds.map((id) => [id, readStyle(id)])),
    looks: Object.fromEntries(componentIds().map((id) => [id, read(looksPath(id), looksSchema)])),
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

export function saveLooks(component: string, body: unknown): Answer {
  if (!componentIds().includes(component)) return notFound;
  return save(looksPath(component), looksSchema, body);
}

export function deleteStyle(id: string, body: unknown): Answer {
  if (!isDevelopment()) return forbidden;
  if (!isFileId(id)) return notFound;
  const parsed = deleteBodySchema.safeParse(body);
  if (!parsed.success) return invalid(z.prettifyError(parsed.error));

  const current = readStyle(id);
  if (current.error) return invalid(current.error);
  if (current.fingerprint === null) return notFound;
  if (current.fingerprint !== parsed.data.base) return changed(current);

  const looks: Record<string, Looks> = {};
  for (const component of componentIds()) {
    const file = read(looksPath(component), looksSchema);
    if (file.error) return invalid(`Can't tell whether this style is still used. ${file.error}`);
    looks[component] = file.data ?? {};
  }
  const usedBy = styleUses(id, readWorkspace().data ?? emptyState.workspace, looks);
  if (usedBy.length > 0) return { status: 409, body: { error: "in-use", usedBy } };

  retry(() => rmSync(path(stylePath(id))));
  return { status: 200, body: { fingerprint: null } };
}

function save<T>(file: string, schema: z.ZodType<T>, body: unknown, readCurrent = () => read(file, schema)): Answer {
  if (!isDevelopment()) return forbidden;
  const parsed = saveBodySchema(schema).safeParse(body);
  if (!parsed.success) return invalid(z.prettifyError(parsed.error));

  const current = readCurrent();
  // A broken workspace has just been moved aside. Any other broken file is yours to fix, so it is never overwritten.
  if (current.error && file !== WORKSPACE) return invalid(current.error);

  const content = `${JSON.stringify(parsed.data.data, null, 2)}\n`;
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

const forbidden: Answer = { status: 403, body: { error: "forbidden" } };
const notFound: Answer = { status: 404, body: { error: "unknown" } };
const invalid = (message: string): Answer => ({ status: 400, body: { error: "invalid", message } });
const changed = ({ fingerprint, data }: StoredFile<unknown>): Answer => ({
  status: 409,
  body: { error: "changed", fingerprint, data },
});

function isDevelopment() {
  return process.env.NODE_ENV === "development";
}

/** Also refuses the names Windows keeps for devices, like toId() in schema.ts. */
function isFileId(id: string) {
  return idSchema.safeParse(id).success && !/^(con|prn|aux|nul|com[0-9]|lpt[0-9])$/.test(id);
}

/** `file` is always built from a checked id, never from a request. */
function path(file: string) {
  return join(/* turbopackIgnore: true */ process.cwd(), file);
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
      if (!hasCode(error, "EPERM", "EACCES", "EBUSY") || Date.now() > giveUpAt) throw error;
      if (attempt > 100) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, randomInt(5, 50));
    }
  }
}
