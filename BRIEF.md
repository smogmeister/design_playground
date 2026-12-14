# Design Playground: brief

Status: built, except for the final review (step 15 of the implementation plan). This describes what the app does now.

A local web app for trying out UI components in different layouts, settings and styles, and comparing them side by side. Components are added and changed through Claude Code. Nothing is copied out of the app: it is only for trying things.

## Changed after your review

- **No copying.** The copy-into-project step, the CSS file for copying, and any export are gone.
- **One light/dark/system switch** covers the editor and every preview together.
- **Style settings** are a modal opened from the top bar, not a settings page. It was a side panel for a day, so the previews stayed in view. Changed back on 2026-12-14.
- **No preview sizes to choose.** A preview always fills the space between the panels. Decided on 2026-12-13.
- **A style only changes components.** The background behind them is always the editor's own colour. In Focus the component sits straight on it, so the toolbar and side panels look like they float. Decided on 2026-12-13.
- **Automatic saving.** Everything configured in the editor is saved as you change it. There are no unsaved changes and no save button.
- **Variations instead of saved looks.** A component can be copied into a variation with its own name and its own code, listed below it in the sidebar. Saved looks, which only stored settings, were never finished and are gone. Decided on 2026-12-13.
- **No style overrides.** Every component follows the active global style. This was built as step 12 and removed on 2026-12-12.
- **Compare works per preview.** Each preview has its own component, variant and settings.
- **Specs tab** on the right shows a component's specs and its code, read-only.
- **Compare is the only split view.** It holds two previews or more. There is no Both mode.
- **No accessibility checks in the editor**, contrast included. Those run in code.
- **Hero** is a full component (an organism), and it is the done test.
- **Groups** in the sidebar are Atoms, Molecules and Organisms.
- **Contrast threshold** for the check command is WCAG AA.

## What you chose

| # | Question | Your answer |
|---|---|---|
| 1 | Where does a finished component go? | ~~Copied into your projects~~ Not copied. The app is only for trying things out |
| 2 | Storybook or your own app? | Your own app |
| 3 | Where are ~~saved looks~~ variations kept? | In project files |
| 4 | What are your components built on? | Plain Tailwind |
| 5 | What kind of controls? | A curated list per component |
| 6 | How are docs edited? | Through Claude Code |
| 7 | What do controls change in Compare? | ~~The selected preview only~~ Compare has no controls, only a variant menu on each preview |
| 8 | Which components come first? | Button and card |

From your first message: Next.js, Tailwind, Astryx for the app's own interface, warm neutral and minimal, light and dark for both the app and the components.

Added after the questions:

- The whole editor, including the styles modal, is built on Astryx.
- Your components have global styles (colours and typography), edited in a modal from the top bar and applied to every component.
- You can save several styles and switch between them.

## What I assumed

These are my suggestions, not things you asked for. Approving this brief confirms them, so change any that are wrong.

- **Three separate things:** a *variant* is a different structure in code, a *setting* is adjusted live, and a *variation* is a copy of a component with its own name and code.
- **This computer only:** saving needs the app to run locally. There is no online version.
- **Previews are isolated from the app's code:** each preview runs on its own, separate from the editor. The light/dark switch still reaches every preview.
- **Your current setup saves to a file**, `workspace.json`, not the browser, so Claude Code can see what you have open.
- **Hover and focus** are seen by using the component, not forced on by a control.
- **Reuse goes one way:** larger components can use smaller ones. The docs and specs list what they use.
- **Checks happen in code:** the editor shows no accessibility warnings. The check command tests each component's text and background colours for contrast.

New with global styles:

- **Editor theme:** Ivory, our version of Astryx's Stone. Stone's own grays turned out to be violet, so Ivory replaces them: almost neutral in light mode, warm in dark mode. Your styles never change the editor, only the previews.
- **A style covers colours and typography only.** Corner radius, spacing and shadow stay component settings.
- **Changes belong to one preview.** They save automatically. A new variation starts with the changes you see on the component it was made from.
- **Fonts come from a short built-in list.** You add more through Claude Code.
- **Two starter styles:** Warm Neutral (the default) and a clearly different one, so switching has something to show.

## The app

**Top: toolbar.** View, zoom, one icon button that steps through light, dark and system, and active style. The style dropdown also holds "Edit styles…", which opens the styles modal. The preview fills the space between the toolbar and the side panels. "Hide UI" hides all of them and leaves a "Show UI" button, and in Focus the preview then fills the whole window.

**Left: sidebar.** Search, and components sorted into groups. A line connects a component to its variations. The menu of each row renames it, makes a variation or deletes it. Deleting a component also deletes its variations, and everything goes to a `.trash` folder. Atoms, Molecules and Organisms are the groups, and page sections such as a hero count as organisms.

| View | Shows |
|---|---|
| Focus | One component, large |
| Compare | Two previews or more, side by side or below each other, whichever gives them the width they need. Starts as a copy of the current one, and any preview can switch component |
| Grid | A component ("Original") and its variations, with one variant menu for all of them, or every component in a group. Click to open in Focus |

In Compare, the active style, mode and zoom apply to all previews. Each preview has its own variant and settings. A menu on each preview picks its variant. For its settings and state, select it and open Focus.

**Right: three tabs, only in Focus.** Compare and Grid are for looking at components next to each other, so they use that room for the previews. Decided on 2026-12-14.

- **Controls:** variant, then settings (layout, appearance, content), then state (default, disabled, loading and so on).
- **Docs:** what it's for, when to use it and when not to, design decisions, accessibility, what it needs.
- **Specs:** generated from the component. The list of variants and settings, and the component's code, read-only. There is no export.

**Saving.** Everything set in the editor saves as you change it, including the toolbar, settings and names. Nothing waits for a save button, and nothing is lost on reload. What's currently open, with its settings, is kept in one `workspace.json` file that Claude Code can read. It stays out of git because it changes constantly.

**Styles modal.** Opened from the style dropdown in the top bar, over the dimmed and blurred editor. Create, duplicate, rename, edit, use and delete styles, and rename their colours. Deleted styles go to the `.trash` folder. Changes apply as you edit and save automatically.

## Styles

A style is a named set of:

- **Colours**, each with a light and a dark value: background, surface, text, muted text, primary, accent, border and error, plus the text colours that sit on top of them.
- **Typography:** heading font, body font, base size, size scale and heading weight.

**Switching.** Choosing a style in the toolbar restyles every preview at once.

A variation always follows the active style, like every component.

## First components

- **Button** (atom): tests settings and states.
- **Card** (molecule): tests layout variants and reuses the button.
- **Hero** (organism): a full section. It is the done test, added through Claude Code, and it can reuse Button and Card.

## Done means

You add a hero section through Claude Code without touching the app's own code, make two variations of it, and compare them side by side. The light/dark switch changes the editor and both previews together. Switching the global style restyles the hero, button and card together, and changing a setting on one variation changes only that variation.

## Not in the first version

- Accounts, a database or an online version
- Editing docs or code inside the app
- Any copy, export or download button
- Figma sync
- Version history beyond git
- A control that forces hover styles
- Style overrides for single components
- Uploading fonts
- Accessibility warnings in the editor, contrast included (checked in code instead)

## Technical decisions

**One folder per component**, holding the component, its settings list, its docs and its name (`component.json`). **One file per style** in a `styles` folder.

1. **Two separate stylesheets.** Astryx's Tailwind bridge and your components both want class names like `text-primary`. The app and the previews are therefore separate Next.js route groups, each with its own root layout and CSS. Previews load in iframes with only Tailwind and your styles, and nothing from Astryx is shared.
2. **Astryx stays out of components.** `astryx init` writes a guide telling Claude Code to build with Astryx. `CLAUDE.md` must limit that to the app's own interface.
3. **New components appear automatically.** A small script builds the component list from the folders. It runs before the dev server starts and as part of the check.
4. **Saving is locked down.** The app can only write `component.json` for a component already in the list, files in the `styles` folder, and `workspace.json`. It can also copy a component into a variation, and move a component or a style to `.trash`. Style names are limited to safe file names, and colours and fonts are validated before they reach any CSS. Saving returns an error outside development.
5. **Automatic saving must not reset previews.** Names, styles and `workspace.json` are read from disk on the server, not imported, so a save doesn't trigger a hot reload.
6. **One check command.** It fails if a component is missing docs or settings, is a variation of something that does not exist, imports `@astryxdesign/*`, uses a larger component, or hard-codes a colour or font. Hard-coded values would ignore style changes. It also checks text-to-background contrast for each colour pair a component uses, in light and dark, against WCAG AA.
7. **Styles are CSS variables.** Tailwind classes point to variables, and each preview sets their values. Switching therefore needs no rebuild and no change to component code.
8. **A style in use can't be deleted.** The active style can't be deleted. In the same way, a component or variation that another component uses can't be deleted, and the app names that component.
9. **Versions.** Next.js 16, React 19, Tailwind 4. Astryx is in beta, so it is pinned to exactly 0.7.23.

## Build order

1. `git init`, Next.js, Tailwind and Astryx, with the two route groups
2. Button, with Focus view, controls and light/dark
3. Global styles: the two starters, the toolbar switcher and the styles modal
4. Variations
5. Card, then Compare (two or more) and Grid
6. Docs and Specs tabs, `CLAUDE.md` and the check command
7. You run the "done" test by adding the hero
