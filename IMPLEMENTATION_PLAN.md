# Design Playground: implementation plan

Status: steps 1 to 14 are done (step 12 was removed again). Step 15, the final review and your own test, is still open. Read the finished steps as history: where this file differs from the files below, they are right. On 2026-12-13 the styles modal became a side panel (`editor/styles-panel.tsx`), the width control was dropped, and Compare stopped needing an even number.

15 steps in four phases, written so an agent can pick up one step without having seen the others. This file says who builds what, in which order, and how to tell it is finished. The details stay in their own files:

- [BRIEF.md](BRIEF.md): what the app does
- [ARCHITECTURE.md](ARCHITECTURE.md): how it is built
- [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md): how components look and behave

## Overview

| # | Step | Needs | Size |
|---|---|---|---|
| | **Phase 1: Foundation** | | |
| 1 | [Project setup](#step-1-project-setup) | | M |
| 2 | [Data model and logic](#step-2-data-model-and-logic) | 1 | L |
| 3 | [Saving to disk](#step-3-saving-to-disk) | 2 | M |
| 4 | [Preview page and Button](#step-4-preview-page-and-button) | 2 | L |
| | **Phase 2: A usable editor** | | |
| 5 | [Editor shell and Focus view](#step-5-editor-shell-and-focus-view) | 3, 4 | L |
| 6 | [Controls tab](#step-6-controls-tab) | 5 | M |
| 7 | [Autosave](#step-7-autosave) | 5 | M |
| 8 | [Docs and Specs tabs](#step-8-docs-and-specs-tabs) | 5 | S |
| 9 | [Card](#step-9-card) | 4 | S |
| 10 | [Component checks](#step-10-component-checks) | 4 | M |
| | **Phase 3: Styling and comparing** | | |
| 11 | [Global styles](#step-11-global-styles) | 6, 7, second style | L |
| 12 | [Removed: overrides and nesting](#step-12-removed) | 9, 11 | M |
| 13 | [Variations](#step-13-variations) | 12 | M |
| 14 | [Compare and Grid](#step-14-compare-and-grid) | 13 | M |
| | **Phase 4: Finish** | | |
| 15 | [Final review and done test](#step-15-final-review-and-done-test) | all | M |

```mermaid
flowchart LR
  1 --> 2
  2 --> 3 & 4
  3 & 4 --> 5
  4 --> 9 & 10
  5 --> 6 & 7 & 8
  6 & 7 --> 11
  S["Second style defined"] --> 11
  9 & 11 --> 12
  12 --> 13 --> 14
  8 & 10 & 14 --> 15
```

**What can run at the same time**

| When | Steps |
|---|---|
| Step 2 is merged | 3 and 4 |
| Step 4 is merged | 9 and 10, alongside 5 once step 3 is merged too |
| Step 5 is merged | 6, 7 and 8 |

Steps 11 to 14 run one after the other, because each builds on the last.

## Before you start

| Decision | Needed before | Why an agent should not decide it |
|---|---|---|
| Approve the brief. It still says "waiting for approval" | Step 1 | Everything follows from it |
| Define the second starter style in DESIGN_SYSTEM.md | Step 11 | It is a design choice. Steps 1 to 10 do not need it |

## Rules for every agent

1. **One step, one branch:** `step-04-preview-and-button`, started from the latest `main`. Agents working at the same time each use their own git worktree, run `npm install` there, and pass a free port: `npm run dev -- -p 3001`.
2. **Change only the files your step owns.** If you need a change elsewhere, stop and report it. This matters most for `lib/schema.ts` and `editor/store.ts`, which every later step relies on.
3. **Follow the docs, and read them fresh.** DESIGN_SYSTEM.md is still being refined, so take values from it, never from memory or from this plan. If two disagree, or one looks wrong, stop and ask. Do not pick one quietly. Two known cases are already settled:
   - Technical decision 3 in the brief describes a script that builds the component list. Do not build it. ARCHITECTURE.md replaces it.
   - DESIGN_SYSTEM.md says ARCHITECTURE.md does not cover instant switching yet. It does now.
4. **No new packages** beyond the [version table](ARCHITECTURE.md#versions), Playwright included.
5. **Astryx only in `editor/` and `app/(editor)/`.** Run `npx astryx component <Name>` to read a component's props before using it.
6. **Write full class names.** Tailwind only finds classes that appear whole in the source, so map `sm` to `"p-4"` instead of building `` `p-${size}` ``.
7. **Finish properly:** every "Done when" line checked in the running app, `npm run check` passing, and the work committed on your branch. Do not merge.
8. **Report** what you built, the result of each "Done when" line, anything you could not check, and any problem you found in the docs.

The coordinating session gives out steps, checks each report against the code, and merges one branch at a time, running `npm run check` after each merge. You look at the app at the end of every phase.

**Prompt for an agent**

```
Implement step N of IMPLEMENTATION_PLAN.md.
Read "Rules for every agent", "Shared contracts" and step N first, then the
sections listed under "Read". Change only the files the step owns.
Check every "Done when" line in the running app and report each result.
```

## Shared contracts

These fill gaps the architecture leaves open, so steps built at the same time fit together. Stored data is described in [Stored data](ARCHITECTURE.md#stored-data).

**Messages between editor and preview**

```ts
type ToEditor = { type: "ready" } | { type: "select" };
type ToPreview = { type: "state"; state: PreviewState };
type PreviewState = {
  component: string;
  variant: string;
  state: string;
  settings: Record<string, string | number | boolean>;  // defaults filled in
  mode: "light" | "dark";
  vars: Record<string, string>;                         // CSS variables for <html>
};
```

**Save routes**

| Request | Body |
|---|---|
| `PUT /api/workspace`, `/api/styles/[id]`, `/api/components/[component]` | `{ base, data }` |
| `DELETE /api/styles/[id]` | `{ base }` |

`base` is the fingerprint of the version the edit started from: a SHA-256 of the file. It is `null` for a new file, which must not exist yet.

| Answer | Meaning |
|---|---|
| 200 `{ fingerprint }` | Saved. After a delete, `fingerprint` is `null` |
| 400 `{ error: "invalid", message }` | Failed validation |
| 403 `{ error: "forbidden" }` | Wrong origin, host or content type, or not in development |
| 404 `{ error: "unknown" }` | No such component or style |
| 409 `{ error: "changed", fingerprint, data }` | The file on disk is newer |
| 409 `{ error: "in-use" }` | The style is the active one |

**Re-reading files.** There is no read route. `page.tsx` reads every file: styles, names, workspace, docs and source. When the window regains focus, `editor/autosave.ts` calls `router.refresh()`, which runs `page.tsx` again and passes new data to the editor. `autosave.ts` then loads it into the store, leaving out files that have unsaved changes.

**Editor state.** `editor/store.ts` is one pure reducer holding the workspace, styles and names. Step 2 writes all of its actions, so later steps only add interface:

| Area | Actions |
|---|---|
| Files | load what was read from disk |
| Toolbar | view, Grid target, active style, mode, what "system" means now, zoom |
| Previews | select, show a component, change how many |
| Setup | variant, setting, state, reset the draft |
| Components | rename, add and remove a variation |
| Styles | create, duplicate, rename, edit, delete |

---

## Phase 1: Foundation

### Step 1: Project setup

**Goal:** an empty app that runs, with both stylesheets and the agent rules in place.

**Read:** ARCHITECTURE.md [Folders](ARCHITECTURE.md#folders), [From style to pixels](ARCHITECTURE.md#from-style-to-pixels), [Versions](ARCHITECTURE.md#versions), [CLAUDE.md](ARCHITECTURE.md#claudemd)

**Owns:** the project root, `app/`, `CLAUDE.md`, `AGENTS.md`, `scripts/check.ts`

**Build**
- `git init`, and a first commit holding the four documents.
- Packages from the version table, with a committed lockfile. `.gitignore` includes `workspace*.json` and `*.tmp`.
- Two route groups with their own root layouts and stylesheets, and no `app/layout.tsx`. `/` shows one Astryx button in the Stone theme. `/preview` is blank.
- `npm run dev` on `127.0.0.1`.
- `npm run check`: type check, then `tsx --test`, then `scripts/check.ts` with one rule for now: nothing in `components/` imports `@astryxdesign/*`.
- Agent files, in this order:
  1. Run `npx astryx init --agent-docs-path AGENTS.md`. Without that option it also writes to `CLAUDE.md` and `GEMINI.md`.
  2. Run the dev server once, so Next adds its own block.
  3. Write `CLAUDE.md`. It must say that the Astryx guide applies only to the editor. The guide bans `<div>` and utility classes, which is the opposite of what `components/` needs.

**Done when**
- `/` and `/preview` load with no console errors, and the Astryx button is styled.
- The preview's stylesheets contain no Astryx rules.
- `npm run check` passes in a fresh clone where the dev server has never run. It fails when a file in `components/` imports Astryx.
- `AGENTS.md` holds both the Astryx and the Next.js block, `CLAUDE.md` imports it, and there is no `GEMINI.md`.
- `npx astryx doctor` reports no errors.

**Leave for later:** any real interface.

### Step 2: Data model and logic

**Goal:** every data shape and rule as plain, tested functions, with no interface.

**Read:** ARCHITECTURE.md [Component contract](ARCHITECTURE.md#component-contract), [Styles](ARCHITECTURE.md#styles), [Stored data](ARCHITECTURE.md#stored-data). DESIGN_SYSTEM.md [Tokens](DESIGN_SYSTEM.md#tokens), [Typography](DESIGN_SYSTEM.md#typography)

**Owns:** `lib/schema.ts`, `lib/style-vars.ts`, `lib/imports.ts`, `editor/store.ts`, `styles/warm-neutral.json`, and their tests

**Build**
- `schema.ts`: zod schemas and types for styles, component settings, looks and the workspace, the font ids, and the shared contracts above.
- `style-vars.ts`: style and mode in, CSS variables out.
- `imports.ts`: the component ids a source file imports. Specs and the check both use it.
- `store.ts`: the full reducer, plus a function that repairs a workspace pointing at things that no longer exist.
- `warm-neutral.json`, from the design system's tables.

**Done when** tests cover:
- the variables of a style in each mode
- the first change creating a draft, switching away and back keeping it, and reset removing it
- "Update look" changing the look and removing the draft
- a setting changed back to its default no longer being stored
- a missing component, look, style or setting falling back while the rest is kept
- names turning into safe ids, including taken names and names with no Latin letters
- CSS injection attempts in colours and fonts being rejected

**Leave for later:** reading or writing files.

### Step 3: Saving to disk

**Goal:** the only code that touches stored files, safe against bad input, other websites and Windows file locks.

**Read:** ARCHITECTURE.md [Autosave](ARCHITECTURE.md#autosave), [Write protection](ARCHITECTURE.md#write-protection). [Save routes](#shared-contracts) above

**Owns:** `lib/files.ts`, `app/api/`, and their tests

**Build**
- Read everything at once: styles, looks and workspace, each with its fingerprint or its error.
- Write and delete through the contract above, including the retry on `EPERM`.
- Find known components by listing `components/`. Do not import `lib/settings.ts`: its glob works only inside Next, so the tests would crash.
- Move a broken `workspace.json` aside and start fresh.
- Refuse to delete the active style.

**Done when**
- Tests cover every answer in the table, unsafe ids such as `../x`, and broken files.
- A test saves 500 times while the file is read constantly, on Windows, with no failure and no half-read file.
- Against the running app, `curl` with a foreign `Origin`, a foreign `Host` or `text/plain` gets 403 and changes nothing.

**Leave for later:** when the editor saves. That is step 7.

### Step 4: Preview page and Button

**Goal:** a preview that shows Button exactly as told.

**Read:** ARCHITECTURE.md [Styles](ARCHITECTURE.md#styles), [Editor and preview](ARCHITECTURE.md#editor-and-preview), [Component contract](ARCHITECTURE.md#component-contract). DESIGN_SYSTEM.md [Button](DESIGN_SYSTEM.md#button-atom), [Component defaults](DESIGN_SYSTEM.md#component-defaults), [Motion](DESIGN_SYSTEM.md#motion), [Finishing details](DESIGN_SYSTEM.md#finishing-details), [Accessibility](DESIGN_SYSTEM.md#accessibility), [Notes for building it](DESIGN_SYSTEM.md#notes-for-building-it)

**Owns:** `app/(preview)/`, `lib/settings.ts`, `components/button/`

**Build**
- `preview.css`: every colour token, the seven text sizes with line height and letter spacing, fonts, and the motion defaults.
- Fonts loaded in `fonts.ts`, with preloading off.
- The page: send `ready`, apply each state with transitions off, send `select`, block links and form submits, and catch crashes.
- Button: the four emphasis styles, both sizes, radius and label as settings. States are default, disabled and loading.
- Its `docs.md` covers the topics the brief lists for the Docs tab. `settings.ts` declares every colour pair, on `background` and on `surface`. `looks.json` exists, even if empty. Step 10 checks all three.

**Done when,** using a test iframe created from the browser console on `/`:
- Button matches the design system's tables in light and dark, read from computed styles.
- The font in use is Hanken Grotesk, not the fallback.
- Changing mode while the button has a hover transition shows the final colour at once.
- Every state works by keyboard. With reduced motion on, pressing does not scale.
- A component that throws shows an error, and the next state recovers without a reload.
- A component folder added while the app runs can be shown without a reload.

**Leave for later:** any editor interface.

**End of phase 1.** There is little to look at yet. Button renders correctly, and files save safely.

---

## Phase 2: A usable editor

### Step 5: Editor shell and Focus view

**Goal:** the full editor layout, with one component shown large.

**Read:** BRIEF.md [The app](BRIEF.md#the-app). ARCHITECTURE.md [Editor and preview](ARCHITECTURE.md#editor-and-preview)

**Owns:** `app/(editor)/`, and everything in `editor/` except `store.ts`. It creates one small placeholder file for each part that later steps take over: `autosave.ts`, `save-messages.tsx`, `styles-modal.tsx`, `tabs/controls.tsx`, `tabs/docs.tsx`, `tabs/specs.tsx`, `views/compare.tsx`, `views/grid.tsx`

**Build**
- `page.tsx` reads the files and passes them to the editor.
- Toolbar: view, zoom, "Hide UI", the light/dark/system button, and the style dropdown with "Edit styles…".
- Sidebar: search, the three groups taken from each component's settings.
- Right panel with the three tabs.
- `preview-frame.tsx`: listens first, creates the iframe second, then sends the full state on `ready` and on every change. Each iframe has a title.
- Focus view.
- Every placeholder is already imported, shown in its final place and given its final props. Later steps fill in their own file and never need to touch the layout.

**Done when**
- Light/dark changes the editor and the preview together.
- Zoom does not change breakpoints.
- Search filters the sidebar, and an empty result says so.
- Reloading only the iframe brings back the same preview.
- The whole shell works by keyboard.

**Leave for later:** saving, so a reload loses changes until step 7.

### Step 6: Controls tab

**Goal:** change a component's variant, settings and state, and see it at once.

**Read:** BRIEF.md [The app](BRIEF.md#the-app). ARCHITECTURE.md [Component contract](ARCHITECTURE.md#component-contract)

**Owns:** `editor/tabs/controls.tsx`, `editor/controls/`

**Build**
- Sections in the brief's order: variant, settings (layout, appearance, content), state. Leave room for looks above the settings.
- One Astryx input for each control type, built only from `settings.ts`, with no code for particular components.
- A reset for the draft, shown only when there is one.

**Done when**
- Every Button setting and state changes the preview without reloading it.
- Going to another component and back keeps the changes. Reset restores the defaults.
- A new setting added to `settings.ts` gets its control with no editor change.

**Leave for later:** looks (step 13).

### Step 7: Autosave

**Goal:** everything is saved as you change it, and nothing is lost quietly.

**Read:** ARCHITECTURE.md [Autosave](ARCHITECTURE.md#autosave). [Save routes](#shared-contracts) above

**Owns:** `editor/autosave.ts`, `editor/save-messages.tsx`, and their tests

**Build**
- Save changed files after 300 ms, one save per file at a time. The newest change always goes last.
- Save styles and looks before the workspace, and hold the workspace back if one of them fails. Otherwise "Update look" could remove a draft whose look was never saved.
- Send pending saves when the page closes, with `fetch` and `keepalive`.
- Re-read files when the window regains focus, as described in the shared contracts.
- Messages for a failed save, a file that changed on disk (keep mine or load theirs), and a broken file.

**Done when**
- A reload brings back everything, including a change made less than 300 ms before closing the tab.
- Ten quick changes do not reload the iframe or change its CSS.
- With the server stopped, the message stays and the change stays on screen. Once the server is back, it saves.
- When a script changes `workspace.json` while the app window stays focused, the next change in the app asks which version to keep.
- A hand-broken `styles/*.json` is named and left untouched. A broken `workspace.json` is moved aside.

### Step 8: Docs and Specs tabs

**Goal:** read a component's docs, specs and code beside it.

**Read:** BRIEF.md [The app](BRIEF.md#the-app). ARCHITECTURE.md [Editor and preview](ARCHITECTURE.md#editor-and-preview)

**Owns:** `editor/tabs/docs.tsx`, `editor/tabs/specs.tsx`, `lib/component-source.ts`, and `app/(editor)/page.tsx` to pass the files on

**Build**
- Docs from `docs.md`, with the list of components it uses.
- Specs: variants, settings with their options and defaults, states, what it uses, and the code.
- Read the files on the server, only for a known component id.

**Done when**
- Both tabs follow the selected preview.
- Editing `docs.md` on disk shows up after a reload, and after returning to the window once step 7 is merged.
- There is no copy, export or edit button, including any that Astryx's code block adds by default.

### Step 9: Card

**Goal:** a second component that reuses Button, to prove nesting.

**Read:** DESIGN_SYSTEM.md [Card](DESIGN_SYSTEM.md#card-molecule), [Component defaults](DESIGN_SYSTEM.md#component-defaults), [Accessibility](DESIGN_SYSTEM.md#accessibility).

**Owns:** `components/card/`

**Build**
- Two variants with different structure: stacked, and side by side with the button next to the text. Neither needs an image.
- Padding, radius, title, body text and button label as settings.
- Button as its action.
- `docs.md`, every colour pair in `settings.ts`, and a `looks.json`, as for Button.

**Done when**
- Card matches the design system in both modes, and works at 320px wide and at 200% text size.
- Sending variables for `action` recolours only the button. Sending them for the root recolours both.
- No file outside `components/card/` changed.

### Step 10: Component checks

**Goal:** `npm run check` catches every component mistake the brief lists.

**Read:** ARCHITECTURE.md [Commands](ARCHITECTURE.md#commands). DESIGN_SYSTEM.md [Contrast](DESIGN_SYSTEM.md#contrast)

**Owns:** `scripts/`, `lib/contrast.ts`, and their tests

**Build**
- Every rule in the architecture's table. Each message names the file, the problem and the fix.
- Contrast for every pair and style, in both modes.
- Arbitrary sizes such as `px-[calc(--spacing(4)-1px)]` are allowed, because the design system uses them. Only colours and fonts are restricted.

**Done when**
- For each rule, one small broken example fails and its fixed version passes.
- The contrast function gives the same ratios as the design system's table.
- Button passes, and Card does too once both steps are merged.

**End of phase 2.** You can open Button and Card, change them, read their docs, and find everything as you left it after a reload.

---

## Phase 3: Styling and comparing

### Step 11: Global styles

**Goal:** create, edit and switch styles, with every preview following.

**Needs first:** the second starter style, defined in DESIGN_SYSTEM.md.

**Read:** BRIEF.md [Styles](BRIEF.md#styles). ARCHITECTURE.md [Styles](ARCHITECTURE.md#styles)

**Owns:** `editor/styles-modal.tsx`, `editor/style-fields.tsx`, the second file in `styles/`

**Build**
- The modal: list, create, duplicate, rename, edit, delete, and live previews of your components.
- `style-fields.tsx`: colour and typography inputs. Step 12 reuses them.
- A clear message when deleting is refused, saying what uses the style.

**Done when**
- Switching style in the toolbar restyles the previews at once, with no fade and no reload.
- Edits in the modal show live in both modes and are still there after a reload.
- Renaming a style breaks nothing. Deleting the active one is refused, and the message says why.
- The editor itself never changes colour with a style.
- `npm run check` passes with both styles.

### Step 12: Removed

Style overrides were built here and removed on 2026-12-12. Every component follows the active style. Don't build them again. The number stays, so the other steps keep theirs.

### Step 13: Variations

Replaces "Saved looks", which was never finished. Decided on 2026-12-13. Earlier steps still mention looks and `looks.json`; read those as history.

**Goal:** rename a component, and copy it into variations with their own code.

**Read:** ARCHITECTURE.md [Stored data](ARCHITECTURE.md#stored-data), the part on variations

**Decided**
- A variation copies the code, not only the settings.
- They are called variations. "Variant" in Controls stays what it is.
- Deleting moves the folder to `.trash/`, after a confirmation.

**Done when**
- Renaming changes only the name you see, never a folder or code.
- A new variation opens looking like what was on screen, and changing it leaves the original alone.
- The sidebar shows variations below their component, joined by a line.
- A variation that another component uses can't be deleted, and the message names that component.

**Left out:** a restore button, reordering, variations of variations.

### Step 14: Compare and Grid

**Goal:** see several previews at once.

**Read:** BRIEF.md [The app](BRIEF.md#the-app). ARCHITECTURE.md [Editor and preview](ARCHITECTURE.md#editor-and-preview)

**Owns:** `editor/views/`

**Build**
- Compare: 2, 4, 6 and so on. It starts as a copy of the current preview, and any preview can switch component or variation. The selected one is clearly marked.
- Removing previews takes the last ones away, and asks first if one has a draft.
- Grid: a component and its variations with one variant menu for all of them, or every component in a group. Clicking a tile opens it in Focus.

**Done when**
- Clicking inside a preview selects it, and so does the keyboard. Controls then change only that one.
- Style, mode and width apply to all previews.
- Opening a Grid tile does not lose an existing draft.
- Grid scrolls smoothly with at least 20 real tiles. If it does not, report the numbers before changing the design.

**End of phase 3.** Everything in the brief works, apart from Hero.

---

## Phase 4: Finish

### Step 15: Final review and done test

**Goal:** confirm the whole app against the brief, then hand it to you.

**Read:** all four documents

**Owns:** nothing at first. Fixes go into small branches, each naming the files it changes.

**Build**
- Walk through every sentence in the brief and every row in [Coverage](#coverage), and list what does not match.
- Review the editor by keyboard, at 200% zoom and in both modes. Review Button and Card against [Before calling a component done](DESIGN_SYSTEM.md#before-calling-a-component-done).
- Repeat step 3's `curl` checks against the finished app.
- Update the status lines, and the "Not tested yet" list in ARCHITECTURE.md.
- Build Hero once on a throwaway branch to prove the route works, then delete that branch. You add the real one.

**Done when you have run this test yourself**
1. Ask Claude Code to add a hero section. Only files in `components/hero/` change, and it appears in the app by itself.
2. Make two variations of it and open them side by side in Compare.
3. Switch light/dark. The editor and both previews change together.
4. Switch the global style. Hero, Button and Card all follow.
5. Change a setting on one variation. Only that variation changes.

---

## Differs from the brief's build order

| Change | Reason |
|---|---|
| `CLAUDE.md` and a basic check come first, not in step 6 | Agents need the rules and the check from their first line of code |
| Warm Neutral is created in step 2 | Button needs a style to show |
| Docs and Specs come earlier | They only need the editor shell, so they can be built alongside other work |

## Coverage

| Requirement | Step |
|---|---|
| Toolbar, sidebar, search and groups | 5 |
| Light/dark for editor and previews | 4, 5 |
| Width and zoom | 5 |
| Focus | 5 |
| Compare, Grid | 14 |
| Controls: variant, settings, state | 6 |
| Sidebar: names and variations | 13 |
| Docs, Specs | 8 |
| Automatic saving, `workspace.json` | 3, 7 |
| Styles modal and switching | 11 |
| The active style cannot be deleted | 3, 11 |
| Saving is locked down | 3 |
| Broken, changed or missing files | 2, 3, 7 |
| Check command | 1, 10 |
| Astryx stays out of components | 1, 10 |
| Two starter styles | 2, 11 |
| Button, Card, Hero | 4, 9, 15 |
| Untested: fonts, instant switching | 4 |
| Untested: saving when the page closes | 7 |
| Untested: Grid with real components | 14 |
