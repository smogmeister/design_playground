// The editor's theme: Astryx's Stone without the violet grays. Light is almost neutral, dark is warm.
// After a change, run `npx astryx theme build editor/theme/ivoryTheme.ts`. It writes the ivory.* files.
import { defineTheme } from "@astryxdesign/core/theme";
import { stoneTheme } from "@astryxdesign/theme-stone/built";

const light = {
  white: "#ffffff",
  ivory: "#f9f9f8",
  cream: "#f4f4f2",
  sand: "#ececeb",
  line: "#e3e3e1",
  faint: "#cdccca",
  edge: "#88837d",
  soft: "#5e5a55",
  strong: "#45423d",
  ink: "#1a1815",
};
const dark = {
  page: "#110f0d",
  panel: "#1a1816",
  card: "#22201d",
  popover: "#292724",
  muted: "#383531",
  badge: "#55524c",
  faint: "#615d57",
  edge: "#857f77",
  icon: "#a29e96",
  soft: "#b2ada5",
  strong: "#d1cdc6",
  ink: "#eeebe5",
  // Dark mode has its own copies, so a change to the light colors leaves it alone.
  onFill: "#25221f",
  white: "#fefdfa",
};

const shadow = (alpha: string) => `light-dark(${light.ink}${alpha}, ${dark.onFill}${alpha})`;
const statusRing = `inset 0 0 0 2px light-dark(${light.edge}30, #88827a30)`;
const onStatus: [string, string] = [light.white, dark.panel];
const syntaxText: [string, string] = [light.soft, dark.soft];
// Secondary text on a tinted card needs more contrast than on a panel.
const onTint = { "--color-text-secondary": `light-dark(${light.strong}, ${dark.ink})` };
const neutralBar = { backgroundColor: `light-dark(var(--color-text-secondary), ${dark.strong})` };

export const ivoryTheme = defineTheme({
  name: "ivory",
  extends: stoneTheme,
  tokens: {
    "--color-accent": [light.ink, dark.ink],
    "--color-accent-muted": [`${light.ink}14`, `${dark.ink}20`],
    "--color-neutral": [`${light.ink}0f`, `${dark.ink}1a`],
    "--color-background-surface": [light.ivory, dark.panel],
    "--color-background-body": [light.cream, dark.page],
    "--color-background-muted": [light.sand, dark.muted],
    "--color-background-card": [light.white, dark.card],
    "--color-background-popover": [light.white, dark.popover],
    "--color-background-inverted": [light.ink, dark.ink],
    "--color-overlay": [`${light.ink}80`, `${dark.page}cc`],
    "--color-overlay-hover": [`${light.ink}0d`, `${dark.ink}0d`],
    "--color-overlay-pressed": [`${light.ink}1a`, `${dark.ink}1a`],

    "--color-text-primary": [light.ink, dark.ink],
    "--color-text-secondary": [light.soft, dark.soft],
    "--color-text-disabled": [light.faint, dark.faint],
    "--color-text-accent": [light.ink, dark.ink],
    "--color-on-dark": [light.white, dark.white],
    "--color-on-light": [light.ink, dark.onFill],
    "--color-on-accent": [light.white, dark.onFill],
    "--color-on-success": onStatus,
    "--color-on-error": onStatus,
    "--color-on-warning": onStatus,
    "--color-on-info": onStatus,

    "--color-icon-accent": [light.ink, dark.ink],
    "--color-icon-primary": [light.ink, dark.ink],
    "--color-icon-secondary": [light.edge, dark.icon],
    "--color-icon-disabled": [light.faint, dark.faint],

    "--color-border": [light.line, `${dark.ink}1a`],
    "--color-border-emphasized": [light.edge, dark.edge],
    "--color-border-control": [light.edge, dark.edge],
    "--color-skeleton": [light.faint, dark.faint],

    "--color-background-gray": [light.sand, dark.badge],
    "--color-border-gray": [light.faint, dark.muted],
    "--color-icon-gray": [light.strong, dark.strong],
    "--color-text-gray": [light.strong, dark.strong],

    "--color-syntax-background": [light.cream, dark.page],
    "--color-syntax-comment": syntaxText,
    "--color-syntax-operator": syntaxText,
    "--color-syntax-punctuation": syntaxText,
    "--color-syntax-variable": syntaxText,

    "--color-shadow": [`${light.ink}1a`, "#0000004d"],
    "--shadow-low": `0 2px 4px ${shadow("0d")}, 0 4px 8px ${shadow("1a")}`,
    // Black in dark mode: the shared shadow color is lighter than the page there.
    "--shadow-med": `0 2px 4px light-dark(${light.ink}0d, #00000026), 0 4px 16px light-dark(${light.ink}1f, #00000040)`,
    "--shadow-high": `0 4px 6px ${shadow("1a")}, 0 12px 24px ${shadow("26")}`,
    "--shadow-inset-hover": `inset 0 0 0 2px ${shadow("30")}`,
    "--shadow-inset-selected": `inset 0 0 0 2px ${shadow("50")}`,
    "--shadow-inset-success": statusRing,
    "--shadow-inset-warning": statusRing,
    "--shadow-inset-error": statusRing,
  },
  components: {
    card: {
      // The shadow sets the panels apart. Transparent, not removed: forced-colors mode draws the border and drops the shadow.
      "variant:default": { borderColor: "transparent" },
      "variant:muted": onTint,
      "variant:blue": onTint,
      "variant:cyan": onTint,
      "variant:gray": onTint,
      "variant:green": onTint,
      "variant:orange": onTint,
      "variant:pink": onTint,
      "variant:purple": onTint,
      "variant:red": onTint,
      "variant:teal": onTint,
      "variant:yellow": onTint,
    },
    // Alert dialogs are dialogs too, so this reaches every modal.
    dialog: { base: { "::backdrop": { backdropFilter: "blur(4px)" } } },
    // The padding is on the title and not around it, so its hover and press reach the edges of the panel.
    // The hover is in editor.css: a theme can't hold a media query.
    "collapsible-trigger": {
      base: {
        paddingInline: "var(--spacing-4)",
        // Inside, because the panel would cut it off.
        ":focus-visible": { outlineOffset: "-2px" },
      },
    },
    "collapsible-content": { base: { paddingInline: "var(--spacing-4)" } },
    "progress-bar-fill": { "variant:neutral": neutralBar, "variant:disabled": neutralBar },
  },
});
