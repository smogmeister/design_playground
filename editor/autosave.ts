import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type Dispatch } from "react";
import type { StoredFile, StoredFiles } from "../lib/files";
import { toId, type CopyAnswer, type SaveAnswer } from "../lib/schema";
import { fullName, parentOf, reducer, type Action, type EditorState } from "./store";

const SAVE_AFTER = 300;
const RETRY_AFTER = 3000;
/** A server that hangs counts as a server that is gone. */
const GIVE_UP_AFTER = 10_000;
const WORKSPACE = "workspace";
const MOVED = "workspace.json could not be read";
const NO_ANSWER = "The app's server doesn't answer. Check that npm run dev is still running.";

/** The files that could be read. Missing and broken ones are left out. */
export function loadFiles({ styles, components, workspace }: StoredFiles) {
  return {
    type: "load",
    styles: readable(styles),
    info: readable(components),
    workspace: workspace.data ?? undefined,
  } satisfies Action;
}

function readable<T>(files: Record<string, StoredFile<T>>): Record<string, T> {
  return Object.fromEntries(Object.entries(files).flatMap(([id, { data }]) => (data === null ? [] : [[id, data]])));
}

export type Message =
  | { kind: "offline" }
  | { kind: "failed" | "broken"; path: string; detail: string }
  | { kind: "changed"; path: string; file: string }
  | Notice;

type Notice = { kind: "notice"; title: string; detail: string };

/** What SaveMessages has to show, and the answers it can give. */
export type Saves = {
  messages: Message[];
  keepMine: (file: string) => void;
  loadTheirs: (file: string) => void;
  dismiss: (notice: Message) => void;
  newStyleId: (name: string) => string;
  /** Makes a variation and shows it. Answers with the reason if it didn't work. */
  copy: (component: string, name: string) => Promise<string | undefined>;
  /** Moves a component and its variations to the trash folder. Answers with the reason if it didn't work. */
  remove: (component: string) => Promise<string | undefined>;
};

type Disk = { data: unknown; fingerprint: string | null };

/** One stored file. Content is JSON, or null when the file does not exist. */
type Tracked = {
  data: unknown;
  /** In the editor now. */
  content: string | null;
  /** On disk, as far as we know. */
  saved: string | null;
  fingerprint: string | null;
  /** Fingerprints from before, to recognise a read that is older than our last save. */
  older: Set<string | null>;
  savedSinceRefresh: boolean;
  sending?: { content: string | null };
  conflict?: Disk;
  /** Why the last save was refused. Shown until a save succeeds. */
  failure?: string;
  /** Don't send it again until something changes. */
  isRefused?: boolean;
  broken?: string;
};

type Send = (file: string, method: "PUT" | "POST" | "DELETE", body: string) => Promise<unknown>;

/**
 * Keeps the stored files equal to the editor. Files are named after their save route: "workspace",
 * "styles/<id>" and "components/<id>", which stands for its component.json.
 *
 * Styles and names go first, then the workspace, which may already use a new style. Deleting a style comes
 * last, because the server refuses while the workspace on disk still uses it.
 */
export class Saver {
  #files = new Map<string, Tracked>();
  #state: EditorState;
  #lastRead: StoredFiles;
  #load: (action: Action) => void;
  #send: Send;
  #timer: ReturnType<typeof setTimeout> | undefined;
  #isRunning = false;
  #isOffline = false;
  #notices: Notice[] = [];
  #messages: Message[] = [];
  #listeners = new Set<() => void>();

  constructor(read: StoredFiles, state: EditorState, load: (action: Action) => void, send: Send = request) {
    this.#state = state;
    this.#lastRead = read;
    this.#load = load;
    this.#send = send;
    const contents = editorFiles(state);
    for (const [name, { fingerprint, error }] of diskFiles(read)) {
      const file = this.#file(name);
      file.fingerprint = fingerprint;
      file.data = contents.get(name);
      // What the editor starts with counts as saved, also when it had to be repaired: only your changes are written.
      file.content = file.saved = toContent(contents.get(name));
      if (name !== WORKSPACE) file.broken = error;
      else if (error) this.#notify(MOVED, error);
    }
    this.#messages = this.#currentMessages();
  }

  subscribe = (listener: () => void) => {
    this.#listeners.add(listener);
    return () => void this.#listeners.delete(listener);
  };

  getMessages = () => this.#messages;

  /** Call this with every new editor state. */
  update(state: EditorState) {
    this.#state = state;
    const contents = editorFiles(state);
    let hasChanged = false;
    for (const name of new Set([...contents.keys(), ...this.#files.keys()])) {
      const file = this.#file(name);
      const data = contents.get(name);
      if (data === file.data) continue; // the store replaces an object only when its content changes
      file.data = data;
      const content = toContent(data);
      if (content === file.content) continue;
      file.content = content;
      hasChanged = true;
    }
    if (!hasChanged) return;
    this.#allowRetry();
    this.#schedule(SAVE_AFTER);
    this.#announce();
  }

  /** Call this with everything page.tsx read again. Files with unsaved changes are left alone. */
  receive(read: StoredFiles) {
    if (read === this.#lastRead) return;
    this.#lastRead = read;
    const disk = diskFiles(read);
    const taken = new Map<string, Disk>();
    for (const name of new Set([...disk.keys(), ...this.#files.keys()])) {
      const file = this.#file(name);
      const found = disk.get(name) ?? { data: null, fingerprint: null };
      if (name === WORKSPACE && found.error) {
        // It is out of the way now, so write what is on screen.
        this.#notify(MOVED, found.error);
        moveTo(file, null);
        file.saved = null;
        file.conflict = undefined;
        this.#schedule(0);
        continue;
      }
      file.broken = found.error;
      if (found.error || isUnsaved(file) || file.sending || found.fingerprint === file.fingerprint) continue;
      // Read before our last save, which would undo it.
      if (file.savedSinceRefresh && file.older.has(found.fingerprint)) continue;
      // A workspace that is gone says nothing new. Keep what is on screen.
      if (name === WORKSPACE && found.data === null) moveTo(file, null);
      else taken.set(name, found);
    }
    this.#take(taken);
  }

  /** Call this right before reading the files again. */
  startRefresh() {
    for (const file of this.#files.values()) file.savedSinceRefresh = false;
  }

  /** Tries again what was refused, for example after a broken file was fixed. */
  retry() {
    this.#allowRetry();
    this.#schedule(0);
  }

  /** Sends everything at once, for when the page is about to close. False means that something would be lost. */
  flush(): boolean {
    clearTimeout(this.#timer);
    this.#timer = undefined;
    let isSafe = true;
    const unsaved = [...this.#files].filter(([, file]) => isUnsaved(file));
    const isHeld = unsaved.some(([name, file]) => name !== WORKSPACE && (file.conflict || file.isRefused));
    const sent = unsaved.sort(([a], [b]) => this.#rank(a) - this.#rank(b)).map(([name, file]) => {
      if (file.sending) {
        if (file.sending.content !== file.content) isSafe = false;
        return;
      }
      if (file.conflict || file.isRefused || this.#isOffline || (name === WORKSPACE && isHeld)) isSafe = false;
      if (!file.conflict && !(name === WORKSPACE && isHeld)) return this.#save(name, file);
    });
    // Only matters when the page stays open after all.
    void Promise.all(sent).then(() => this.#run());
    return isSafe;
  }

  keepMine = (name: string) => {
    const file = this.#file(name);
    if (!file.conflict) return;
    moveTo(file, file.conflict.fingerprint);
    file.conflict = undefined;
    this.#schedule(0);
    this.#announce();
  };

  loadTheirs = (name: string) => {
    const { conflict } = this.#file(name);
    if (conflict) this.#take(new Map([[name, conflict]]));
  };

  dismiss = (notice: Message) => {
    this.#notices = this.#notices.filter((other) => other !== notice);
    this.#announce();
  };

  /** An id for a new style. Files that can't be read keep theirs, or the new style could never be saved. */
  newStyleId = (name: string): string => {
    const taken = [...this.#files].flatMap(([file, { content, broken }]) =>
      file.startsWith("styles/") && (content !== null || broken) ? file.slice("styles/".length).toLowerCase() : [],
    );
    return toId(name, taken, "style");
  };

  // Copying and removing a folder can't wait for autosave: the editor needs the answer first.

  copy = async (component: string, name: string): Promise<string | undefined> => {
    const answer = await this.#ask<CopyAnswer>(`components/${component}`, "POST", JSON.stringify({ name }));
    if (!answer) return NO_ANSWER;
    if ("error" in answer) return reasonFor(answer);
    const { id, info, fingerprint } = answer;
    this.#settle(`components/${id}`, info, fingerprint);
    this.#load({ type: "addVariation", id, from: component, info });
  };

  remove = async (component: string): Promise<string | undefined> => {
    const file = `components/${component}`;
    const base = this.#file(file).fingerprint;
    // Listed now: the folders can be seen to disappear before the server has answered.
    const variations = Object.keys(this.#state.components).filter((id) => parentOf(this.#state, id) === component);
    const answer = await this.#ask<SaveAnswer>(file, "DELETE", JSON.stringify({ base }));
    if (!answer) return NO_ANSWER;
    if ("error" in answer && answer.error !== "unknown") {
      if (answer.error !== "in-use") return reasonFor(answer);
      return `It ${variations.length > 0 ? "or one of its variations " : ""}is still used by ${(answer.by ?? []).map((id) => fullName(this.#state, id)).join(", ")}.`;
    }
    // If the folder was already gone, the server has left the variations alone.
    for (const id of "error" in answer ? [component] : [...variations, component]) {
      this.#settle(`components/${id}`, undefined, null);
      this.#load({ type: "removeComponent", component: id });
    }
  };

  async #ask<T>(file: string, method: "POST" | "DELETE", body: string): Promise<T | undefined> {
    try {
      return (await this.#send(file, method, body)) as T;
    } catch {
      return undefined;
    }
  }

  /** Records what the server has just done, so the change that follows in the editor isn't saved again. */
  #settle(name: string, data: unknown, fingerprint: string | null) {
    const file = this.#file(name);
    file.data = data;
    file.content = toContent(data);
    file.conflict = undefined;
    this.#saved(file, file.content, fingerprint);
  }

  /** A new notice replaces an earlier one with the same title. */
  #notify(title: string, detail: string) {
    this.#notices = [...this.#notices.filter((notice) => notice.title !== title), { kind: "notice", title, detail }];
  }

  #file(name: string): Tracked {
    let file = this.#files.get(name);
    if (!file) {
      file = { data: undefined, content: null, saved: null, fingerprint: null, older: new Set(), savedSinceRefresh: false };
      this.#files.set(name, file);
    }
    return file;
  }

  /** Puts files from disk into the editor. */
  #take(files: Map<string, Disk>) {
    if (files.size > 0) {
      const action = loadAction(files);
      const contents = editorFiles(reducer(this.#state, action));
      for (const [name, { fingerprint }] of files) {
        const file = this.#file(name);
        moveTo(file, fingerprint);
        file.conflict = file.failure = undefined;
        file.content = file.saved = toContent(contents.get(name));
      }
      this.#load(action);
      this.#schedule(0); // the workspace may have been waiting for one of these
    }
    this.#announce();
  }

  #schedule(delay: number) {
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => {
      this.#timer = undefined;
      void this.#run();
    }, delay);
  }

  async #run() {
    if (this.#isRunning) return;
    this.#isRunning = true;
    // A set timer means that there is a newer change. It starts again when that one is due.
    let isFirst = true;
    while (!this.#timer && (isFirst || !this.#isOffline)) {
      const next = this.#next();
      if (next.length === 0) break;
      isFirst = false;
      await Promise.all(next.map(([name, file]) => this.#save(name, file)));
    }
    this.#isRunning = false;
    if (this.#isOffline && !this.#timer && this.#next().length > 0) this.#schedule(RETRY_AFTER);
  }

  /** What can be sent now: styles and names, then the workspace, then deletions. */
  #next(): [string, Tracked][] {
    const unsaved = [...this.#files].filter(([, file]) => isUnsaved(file));
    const first = Math.min(...unsaved.map(([name]) => this.#rank(name)));
    return unsaved.filter(([name, file]) => this.#rank(name) === first && !file.sending && !file.conflict && !file.isRefused);
  }

  #rank(name: string) {
    return this.#file(name).content === null ? 3 : name === WORKSPACE ? 2 : 1;
  }

  async #save(name: string, file: Tracked) {
    const { content } = file;
    const base = JSON.stringify(file.fingerprint);
    file.sending = { content };
    let answer: SaveAnswer | undefined;
    try {
      answer = (await (content === null
        ? this.#send(name, "DELETE", `{"base":${base}}`)
        : this.#send(name, "PUT", `{"base":${base},"data":${content}}`))) as SaveAnswer;
    } catch {
      // No answer. The change stays, and #run tries again.
    }
    file.sending = undefined;
    this.#isOffline = answer === undefined;

    if (answer && !("error" in answer)) this.#saved(file, content, answer.fingerprint);
    else if (answer?.error === "changed") {
      file.failure = undefined;
      // Nothing on disk means nothing to lose, so write it again as a new file.
      if (answer.data === null) {
        if (name === WORKSPACE) this.#notify(MOVED, "It was missing or broken, so it is written again. If it was broken, the old one is now workspace.broken.json.");
        moveTo(file, null);
      } else file.conflict = { data: answer.data, fingerprint: answer.fingerprint };
    } else if (content === null && answer?.error === "unknown") this.#saved(file, null, null); // already gone
    else if (answer?.error === "in-use") {
      this.#notify(`${pathOf(name)} was not deleted`, "Something that is already saved still uses this style, so it is back in the list.");
      this.#take(new Map([[name, { data: JSON.parse(file.saved!), fingerprint: file.fingerprint }]]));
    } else if (answer) {
      file.isRefused = true;
      file.failure = reasonFor(answer);
    }
    this.#announce();
  }

  #saved(file: Tracked, content: string | null, fingerprint: string | null) {
    moveTo(file, fingerprint);
    file.saved = content;
    file.failure = undefined;
    file.savedSinceRefresh = true;
  }

  #allowRetry() {
    for (const file of this.#files.values()) {
      file.isRefused = false;
      if (!isUnsaved(file)) file.conflict = file.failure = undefined; // you went back to what was there
    }
  }

  #announce() {
    this.#messages = this.#currentMessages();
    this.#listeners.forEach((listener) => listener());
  }

  #currentMessages(): Message[] {
    const messages: Message[] = this.#isOffline ? [{ kind: "offline" }] : [];
    for (const [name, file] of this.#files) {
      const path = pathOf(name);
      if (file.broken) messages.push({ kind: "broken", path, detail: file.broken });
      else if (file.conflict) messages.push({ kind: "changed", path, file: name });
      else if (file.failure) messages.push({ kind: "failed", path, detail: file.failure });
    }
    return [...messages, ...this.#notices];
  }
}

export function useAutosave(state: EditorState, dispatch: Dispatch<Action>, files: StoredFiles): Saves {
  const router = useRouter();
  const [saver] = useState(() => new Saver(files, state, dispatch));
  const messages = useSyncExternalStore(saver.subscribe, saver.getMessages, saver.getMessages);

  useEffect(() => saver.update(state), [saver, state]);
  useEffect(() => saver.receive(files), [saver, files]);

  useEffect(() => {
    // The window's focus event also fires when you leave a preview, and does not fire when you come back
    // to a window in which a preview had the focus. hasFocus() is right in both cases.
    // Opening the page counts as coming back: after a reload, the last save of the old page can land just
    // after this page was rendered.
    let hadFocus = false;
    const watch = setInterval(async () => {
      const hasFocus = document.hasFocus();
      const isBack = hasFocus && !hadFocus;
      hadFocus = hasFocus;
      // Without a server, refresh() would load the whole page again and lose what is not saved.
      if (!isBack || !(await isServerUp())) return;
      saver.retry();
      saver.startRefresh();
      router.refresh();
    }, 250);

    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!saver.flush()) event.preventDefault(); // the browser asks whether to leave
    };
    const onPageHide = () => void saver.flush();
    window.addEventListener("beforeunload", onBeforeUnload);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      clearInterval(watch);
      window.removeEventListener("beforeunload", onBeforeUnload);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [saver, router]);

  /** Docs and Specs show files that only the server can read. */
  const thenRefresh = async (change: Promise<string | undefined>) => {
    const problem = await change;
    if (problem === undefined) {
      saver.startRefresh();
      router.refresh();
    }
    return problem;
  };
  return {
    messages,
    keepMine: saver.keepMine,
    loadTheirs: saver.loadTheirs,
    dismiss: saver.dismiss,
    newStyleId: saver.newStyleId,
    copy: (component, name) => thenRefresh(saver.copy(component, name)),
    remove: (component) => thenRefresh(saver.remove(component)),
  };
}

// Helpers

function reasonFor(answer: Extract<SaveAnswer, { error: string }>): string {
  switch (answer.error) {
    case "invalid":
    case "failed":
      return answer.message;
    case "unknown":
      return "There is no such component or style any more.";
    case "changed":
      return "It was changed a moment ago. Try again.";
    default:
      return "The app's server refused the change. Open the app at http://localhost or http://127.0.0.1.";
  }
}

async function request(file: string, method: "PUT" | "POST" | "DELETE", body: string): Promise<unknown> {
  const response = await fetch(`/api/${file}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body,
    // shortcut: browsers allow 64 KB for requests that outlive the page. A larger file is still sent, but
    // closing the page within 300 ms of a change can lose that change. Split the workspace if it gets that big.
    keepalive: new Blob([body]).size < 60_000,
    signal: AbortSignal.timeout(GIVE_UP_AFTER),
  });
  return response.json(); // throws when Next answers with an error page of its own
}

async function isServerUp() {
  try {
    return (await fetch("/icon.svg", { method: "HEAD", cache: "no-store", signal: AbortSignal.timeout(GIVE_UP_AFTER) })).ok;
  } catch {
    return false;
  }
}

function isUnsaved(file: Tracked) {
  return file.content !== file.saved;
}

function moveTo(file: Tracked, fingerprint: string | null) {
  file.older.add(file.fingerprint);
  file.fingerprint = fingerprint;
}

function toContent(data: unknown): string | null {
  return data === undefined ? null : JSON.stringify(data);
}

function editorFiles({ workspace, styles, info }: EditorState): Map<string, unknown> {
  return new Map<string, unknown>([
    [WORKSPACE, workspace],
    ...Object.entries(styles).map(([id, style]) => [`styles/${id}`, style] as const),
    ...Object.entries(info).map(([id, info]) => [`components/${id}`, info] as const),
  ]);
}

function diskFiles({ workspace, styles, components }: StoredFiles): Map<string, StoredFile<unknown>> {
  return new Map<string, StoredFile<unknown>>([
    [WORKSPACE, workspace],
    ...Object.entries(styles).map(([id, style]) => [`styles/${id}`, style] as const),
    ...Object.entries(components).map(([id, info]) => [`components/${id}`, info] as const),
  ]);
}

/** The data has been checked by the server. A style or name without data is removed. */
function loadAction(files: Map<string, Disk>): Action {
  const styles: Record<string, unknown> = {};
  const info: Record<string, unknown> = {};
  for (const [name, { data }] of files) {
    const [folder, id] = name.split("/");
    if (folder === "styles") styles[id] = data;
    if (folder === "components") info[id] = data;
  }
  return { type: "load", styles, info, workspace: files.get(WORKSPACE)?.data ?? undefined } as Action;
}

function pathOf(name: string): string {
  const [folder, id] = name.split("/");
  return folder === "components" ? `components/${id}/component.json` : `${name}.json`;
}
