# Design Playground: architecture

Status: the app is built, except for the final review (step 15 of the implementation plan). This describes how it works now. The risky parts were tried in a throwaway project first; see [Tested](#tested).

- [BRIEF.md](BRIEF.md) says what the app does and why. It wins over this file, except for the points under [Differs from the brief](#differs-from-the-brief).
- [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) holds the default style's values and the rules components follow. Values in the examples here are only examples.

## Overview

One Next.js app, run locally with the dev server. Files in the repository are the storage. The app has two halves that share no page and no stylesheet:

- The **editor**: toolbar, sidebar, panels and dialogs, built on Astryx.
- The **preview**: a bare page that renders one component with plain Tailwind. Each preview is an iframe.

```mermaid
flowchart LR
  E["Editor (Astryx)"] -- "complete preview state" --> P["Preview iframes"]
  P -- "ready, select" --> E
  E -- "autosave" --> A["Save routes"]
  A --> L["components/*/component.json"]
  A --> S["styles/*.json"]
  A --> W["workspace.json"]
  CC["Claude Code"] -- "adds and edits" --> C["components/*"]
  CC -- "reads" --> W
```

## Folders

```
app/
  (editor)/layout.tsx, editor.css, page.tsx      /
  (preview)/layout.tsx, preview.css, fonts.ts    next/font calls live here only
  (preview)/preview/page.tsx                     /preview
  api/workspace/route.ts
  api/styles/[id]/route.ts
  api/components/[component]/route.ts
editor/            the editor's UI (Astryx allowed)
  theme/           the Ivory theme. Edit ivoryTheme.ts, then run `npx astryx theme build editor/theme/ivoryTheme.ts`
components/        your components (Astryx forbidden)
  button/
    index.tsx      the component
    settings.ts    group, variants, settings, states, colour pairs
    docs.md        the Docs tab
    component.json its name, and what it is a variation of
styles/            one JSON file per style
lib/
  schema.ts        zod schemas, types and the list of font ids
  settings.ts      finds every component's settings.ts
  style-vars.ts    style + mode -> CSS variables
  files.ts         the only module that writes to disk
scripts/check.ts   the check command
workspace.json     what is open now (not in git)
```

There is deliberately no `app/layout.tsx`. Each route group has its own root layout, which keeps the stylesheets apart.

## Component contract

Adding a component means adding one folder. `settings.ts` is plain data, so the editor, the save routes and the check can read it without rendering anything:

```ts
import type { ComponentSettings } from "../../lib/schema";

export default {
  group: "molecule",                          // atom | molecule | organism
  variants: ["stacked", "side-by-side"],      // different structure in code
  settings: {                                 // the curated controls
    padding: { section: "layout", type: "select", options: ["sm", "md", "lg"], default: "md" },
    title:   { section: "content", type: "text", default: "Card title" },
  },
  states: ["default"],
  pairs: [["foreground", "surface"], ["muted", "surface"]],  // text on background
} satisfies ComponentSettings;
```

- `ownColors` is optional, for a component that keeps its own colours and fonts in every style, such as Smog card. It lists each text colour with what is behind it, as hex. The check then allows hard-coded colours and fonts in that component, and tests the contrast of this list. Its fonts are loaded in `(preview)/fonts.ts`.
- Control types are `select`, `toggle`, `number` and `text`.
- Its name is in `component.json`: `{ "name": "Card" }`. A variation also has `"variationOf": "card"`.
- The component receives `variant`, `state` and its settings as props.
- It sets colour, font and text size on its own elements.
- Larger components import smaller ones. The "uses" list in Docs and Specs comes from those imports.

**Discovery.** Next's `import.meta.glob` finds the folders, so there is no list to maintain. `lib/settings.ts` loads every `settings.ts`. The preview page has its own glob that loads a component's code only when it is shown. A folder added while the app runs appears by itself.

## Styles

```json
{
  "name": "Example",
  "colors": { "primary": { "light": "#222222", "dark": "#eeeeee" } },
  "type": { "headingFont": "hanken-grotesk", "bodyFont": "hanken-grotesk", "baseSize": 1, "scale": 1.25, "headingWeight": 500 }
}
```

- **Colours:** every token in the design system's table is required, as six-digit hex. The example shows one.
- **Colour names:** `colorNames` optionally renames a colour in the editor, per style. Code and the check always use the token.
- **Fonts** are ids. The list is in `lib/schema.ts`; `(preview)/fonts.ts` maps each id to a `next/font` call. They are separate because `next/font` crashes outside Next, and the check command reads the schema. The first run needs internet to fetch the fonts.
- **Base size** is in `rem`.
- **Ids:** a style's file name is its permanent id, made from its first name plus a number if taken. `name` is only a label, so renaming breaks nothing. Components and variations work the same way: the folder name is the id.
- **Deleting** moves the file to `.trash/`. To restore a style, move it back to `styles/`. Deleting the active style is refused.

### From style to pixels

The editor turns the active style and the current mode into final variables, such as `--pg-primary: #222222`. Previews only apply them. `preview.css` connects Tailwind classes to the variables:

```css
@import "tailwindcss" source(none);
@source "../../components/**/*.tsx";
@source "./**/*.tsx";

@theme inline {
  --color-*: initial;   /* removes bg-red-500 and the rest of the default palette */
  --font-*: initial;
  --text-*: initial;
  --color-primary: var(--pg-primary);
  --font-heading: var(--pg-font-heading);         /* class: font-heading */
  --font-weight-title: var(--pg-heading-weight);  /* class: font-title */
  --text-lg: calc(var(--pg-base) * var(--pg-scale));
  --text-lg--line-height: 1.4;
  --text-4xl: calc(var(--pg-base) * pow(var(--pg-scale), 5));
}
```

- **Keep `inline`.** Each class then reads the preview's variables directly, without a second set of theme variables in between.
- **Keep `source(none)`.** Otherwise Tailwind scans the JSON files too, and every autosave recompiles the CSS.
- **Headings need both `font-heading` and `font-title`.** If the weight were also named `heading`, the two would share one class and the weight would be lost.
- **Switch transitions off while applying variables,** as the design system shows, so a style or mode change is instant.

`editor.css` also uses `source(none)`, scanning `editor/` and `app/(editor)/`. Astryx's `@layer` line must stay above all its imports; lower down, it silently inverts the cascade.

### One style for everything

The variables are set on each preview's `<html>`, and nested components inherit them. There are no overrides for single components: they were built in step 12 and removed. Files that still hold `overrides` load without them.

The page itself has no background, so the editor's canvas shows through and no style can change it. A component that needs `background` behind it paints it itself.

## Editor and preview

The editor creates the iframes only after it has started listening for messages. Then:

1. The iframe sends `ready`.
2. The editor sends the complete state: component, variant, state, settings, mode, and the variables.
3. Every later change sends the complete state again, so nothing can get out of step and a reloaded iframe recovers by itself.

The preview page also:

- sends `select` when it is clicked or focused, because those events never reach the editor's page
- sends `size`, the room its component needs, which Grid uses to lay out its tiles
- blocks links and form submits, which would otherwise navigate the preview away
- catches a crashing component, shows the error, and tries again on the next change

Both sides ignore messages from any other origin or window.

| Feature | How |
|---|---|
| Size, zoom | There is no width to choose: a preview always fills its space, and the iframe's own width sets the breakpoints. Zoom scales it with CSS. Zooming out makes the page larger by the same amount, so it still fills its space and shows more. Zooming in scrolls |
| Light/dark/system | One value drives Astryx's `<Theme mode>`, every preview's variables and its `color-scheme`. Previews only ever get light or dark: for `system`, the store uses `systemMode`, which follows the computer and is never saved |
| Focus | The selected preview, straight on the canvas between the side panels, without an edge or background of its own, so the panels look like they float. With the UI hidden it fills the window |
| Compare | Two previews or more. Opening it with one copies that one, and any can be removed while more than two are left. Two sit side by side when both fit, else below each other. With an organism among them, each gets the full width. Each has a menu for its component and its variant |
| Right panel | Only in Focus. In Compare and Grid it is hidden but stays mounted, so the open tab is kept, and the previews get its room |
| Grid | One `<iframe loading="lazy">` for the component, titled "Original", and one per variation, or one per component in a group. The variant menu above them changes the draft of every tile, the same as Controls does for one in Focus. It picks the number of columns that leaves the most room around the tiles, so wide ones go below each other and tall ones next to each other. If they don't all fit, each row takes what it has room for and the grid scrolls. The selected component is always one of the tiles, so the sidebar never marks one you can't see |
| Styles modal | Opens over the editor, which is dimmed and blurred behind it. Save messages show in it too. Colours and Typography tabs. The active style is marked, and another one has a "Use this style" button. A name that is already used gets a warning. Five dots beside each name, also in the toolbar, show its colours in the current mode. Rename, duplicate and delete sit in each style's menu |
| Docs, Specs | `docs.md`, `settings.ts` and the component's code files, read from disk and shown with Astryx's Markdown, table and code block. In Specs, Settings starts open and Code closed. Both stay as you left them until a reload. "Used by" lists the components that import this one |
| Colour fields | The browser's colour input beside an Astryx text field. Astryx has no colour picker |
| Editor state | One React reducer, no state library |

## Stored data

| File | Holds | Written by | In git |
|---|---|---|---|
| `components/*/component.json` | The name, and the component it is a variation of | Editor, Claude Code | Yes |
| `styles/*.json` | Styles | Editor, Claude Code | Yes |
| `workspace.json` | What is open now | Editor only | No |

```json
{
  "view": "compare",
  "grid": { "group": "atom" },
  "activeStyle": "warm-neutral",
  "mode": "light",
  "zoom": 1,
  "selected": 1,
  "previews": [
    {
      "component": "card", "state": "default",
      "drafts": {
        "card": { "variant": "stacked", "settings": { "padding": "lg" } },
        "button": { "variant": "default", "settings": { "size": "small" } }
      }
    },
    {
      "component": "card-quiet", "state": "default",
      "drafts": {
        "card-quiet": {
          "variant": "stacked", "settings": {}
        }
      }
    }
  ]
}
```

`settings` lists only values that differ from the defaults. `grid` is `{ "group": … }` or `{ "component": … }`.

**Drafts.** The first change to a component creates a draft in that preview, and later changes autosave there. Each preview keeps one draft per component, so switching away and back loses nothing. With no draft, the preview shows the component's defaults. **Reset** removes the draft. "Undo reset" or Ctrl+Z brings it back until that preview changes again. This is never saved, so a reload ends it.

**Variations.** A variation is an ordinary component folder next to the original, such as `components/card-quiet/`. Imports like `../button` keep working, and discovery, drafts and the check need nothing special.

- **New variation** copies the folder on the server, without tests, and writes its `component.json`. The copy is put together in `.trash/` and then moved into place, so the app never loads half a component. The draft you see is copied too.
- **One level deep.** A copy of a variation belongs to the same original.
- **Delete** moves the folder to `.trash/`, which is not in git. Deleting an original takes all its variations along. The server refuses when another component imports one of the folders. To restore one, move its folder back.
- These two can't wait for autosave, so they are sent at once and the editor changes after the answer.

### Autosave

1. A change shows at once.
2. 300 ms after the last change, the file is sent to its save route, one save per file at a time. Leaving the page sends what is pending.
3. The route validates it, writes a temporary file and renames it over the old one, so nobody reads a half-written file. Windows refuses the rename while another program is reading the file, so on `EPERM` the route repeats the write and rename after a short random delay.

Stored JSON is read from disk and never imported, so saving does not reload anything.

| Problem | What happens |
|---|---|
| The server doesn't answer | A message stays, and the editor tries again every 3 seconds. The change stays on screen |
| A file can't be written, for example because it is read-only | A message names the file. The editor tries again after your next change, or when the window regains focus |
| A component's `settings.ts` or folder name is not valid | The component is left out, and a message names the file. A `settings.ts` with a syntax error still stops the app, with Next's own message |
| The file changed on disk, for example by Claude Code or a second tab | Each save carries a fingerprint of the version it started from. On a mismatch the editor asks which version to keep. It also re-reads files when the window regains focus |
| A component, style or setting no longer exists | That value falls back to its default, and a variation to the component it belonged to. The rest of the file is kept |
| A file is not valid JSON or has the wrong shape | The editor names the file and will not overwrite it. `workspace.json` is moved to `workspace.broken.json` and started fresh |

### Write protection

Next.js lets any origin call a route, and by default listens on your whole network. So:

- The dev server runs with `-H 127.0.0.1`.
- Save routes require `Content-Type: application/json`, a `Host` of `localhost` or `127.0.0.1`, and an `Origin` that matches it. Without this, any website open in your browser could write files.
- `lib/files.ts` refuses outside development. It builds paths itself from a known component id or a style id matching `^[a-z0-9-]+$`; requests never contain a path.
- The zod schemas let only hex colours, listed fonts and bounded numbers through to the CSS.

## Commands

`npm run dev` starts the app. `npm run check` runs the type check, the unit tests and these rules:

| Fails when | How it is found |
|---|---|
| Docs or settings are missing or invalid | Files and schema |
| A variation belongs to nothing, or to another variation | `component.json` |
| A component imports `@astryxdesign/*`, something from the editor, or a larger component | Imports and groups. Same size is allowed |
| A colour or font is hard-coded, unless the component has `ownColors` | Hex, colour functions, arbitrary colour and font classes, default palette names |
| Text contrast is below WCAG AA, 4.5:1 | Every pair in `settings.ts`, for every style, in both modes. Experimental styles are not exempt. Also every pair in `ownColors` |
| A text or background colour is in none of the component's `pairs` | Class names, ignoring opacity such as `/90` |

Pairs are declared, not detected, because a text and its background often sit on different elements. The check cannot spot two declared colours paired wrongly, and hover contrast is checked by hand.

Unit tests cover what fails quietly: merging style values, validation and write paths, and contrast maths. Scripts are ES modules run with `tsx`.

## Versions

| Package | Version | Why |
|---|---|---|
| `next` | 16.5.1 or later 16 | Turbopack only; discovery does not work with webpack |
| `react`, `react-dom` | 19 | |
| `tailwindcss`, `@tailwindcss/postcss` | 4 | |
| `@astryxdesign/core`, `theme-stone`, `cli` | exactly 0.7.23 | Beta, and the theme requires the identical core version. Rebuild `editor/theme/` after an upgrade |
| `@stylexjs/stylex` | ^0.19 | Required by Astryx core |
| `typescript` | 6.0.x | Next's default type checker cannot load 7 yet |
| `zod`, `tsx` | 4 | Validation; running the check and tests |

Node 22.13 or later, for Astryx's CLI. `devIndicators: false` in the Next config keeps the Next.js badge out of every preview.

## CLAUDE.md

`next dev` writes its own block into `AGENTS.md` and puts it back if removed. `astryx init` writes a guide telling Claude Code to build with Astryx. Keep both in `AGENTS.md`. Like the other `.md` files in the root, it stays on this computer. `CLAUDE.md` is ours: it imports `@AGENTS.md`, then says:

- Astryx is only for `editor/` and `app/(editor)/`, never for `components/`.
- Follow the component contract and DESIGN_SYSTEM.md.
- Read `workspace.json` to see what is open. Never write to it.
- Run `npm run check` before finishing.

## Differs from the brief

1. **No generated component list** (technical decision 3, approved 2026-12-12). Next can now find the folders itself, which removes a script, a generated file and a step to remember.

## How "done" is met

| From the brief | Met by |
|---|---|
| Hero added without touching app code | Component folder and discovery |
| Make two variations and compare them | New variation, then two previews in Compare |
| Light/dark changes the editor and both previews | One mode value |
| A global style restyles hero, button and card | Classes read variables set on each preview's `<html>` |
| A setting changed on one variation changes only that variation | One draft per component |

## Tested

Tried on Windows 11 with Next 16.5.1, Tailwind 4, Astryx 0.7.23 and TypeScript 6.0.3:

| Claim | Result |
|---|---|
| Stylesheets stay apart | No Astryx rules in the preview, no `--pg-` variables in the editor, and the default palette is gone |
| Saving does not disturb previews | 8 saves to `styles/`, then 8 to `looks.json` (since replaced) and `workspace.json`: no reload, no CSS change |
| New components appear by themselves | A hero folder added while running showed up, styled, without a reload |
| Saving works on Windows | 1,000 saves while the file was read every few milliseconds: none failed, at most 2 retries. Without retries, renames failed |
| Grid copes | 24 simple previews loaded in 1.6 s in development |

Not tested yet: fonts inside previews, switching transitions off, sending pending saves when the page closes, and Grid with real components. Try each in the build step that adds it.

## Still open

- **The second starter style.** The brief wants one clearly different from Warm Neutral. Build step 3 needs it.
