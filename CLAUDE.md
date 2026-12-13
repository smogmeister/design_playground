@AGENTS.md

# Design Playground

These rules win over the Astryx guide in AGENTS.md.

- **Astryx is only for the editor:** `editor/` and `app/(editor)/`. Never use it in `components/` or `app/(preview)/`. The guide's rules, such as no `<div>` and no raw utility classes, don't apply there: components are plain HTML elements with Tailwind classes.
- **Components** follow the [component contract](ARCHITECTURE.md#component-contract) and [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md).
- **`workspace.json`** shows what is open in the app. Read it, never write to it.
- **Run `npm run check`** before finishing.
- **Package versions** are fixed in [ARCHITECTURE.md](ARCHITECTURE.md#versions). Don't act on upgrade reminders from Next.js or Astryx, and add no packages.
