# Design Playground: design system

Status: draft. Based on [BRIEF.md](BRIEF.md), which is still waiting for approval. [ARCHITECTURE.md](ARCHITECTURE.md) says how styles are stored and turned into CSS.

## What this covers

This file specifies **Warm Neutral**, the default style for the components, and the rules every component follows.

It doesn't cover the editor. The toolbar, sidebar, tabs and modals use our Ivory theme, in `editor/theme/`, and styles never change them. It is Astryx's Stone with its violet grays replaced: almost neutral in light mode, warm in dark mode.

| Part | Where it lives | Changes when you switch style? |
|---|---|---|
| Colours and typography | The style | Yes |
| Radius, spacing, shadow | Each component's settings | No |
| Motion, finishing details and accessibility | Every component | No |

## Principles

Calm, exact and slightly warm. It should feel expensive because of its spacing, type and restraint, not because of decoration.

1. **One family of grays.** Every gray shares the same warm hue, in light and in dark. The warmth should be felt, not noticed.
2. **No colour except red.** The accent is a deeper warm gray. Red means an error or a destructive action, and nothing else.
3. **The main button is the strongest thing on the page.** It is the darkest value in light mode and the lightest in dark mode. Nothing else competes with it.
4. **Tone before lines, and no shadows.** Separate things with space first, then with a one-step change in tone, then with a line.
5. **Size and space make hierarchy, not weight.** Two weights, one family, and a clear jump between sizes.
6. **Light and dark are equals.** Each has its own chosen values. Dark is not light inverted.
7. **Readable in every state.** Every text and background pair listed here meets WCAG AA, including on hover.
8. **Motion answers the user.** Things move because someone pressed, opened or closed them. Nothing moves by itself.

### What to leave out

- Gradients, glows, glass effects and background patterns
- A small label above a heading, and text in spaced-out capitals
- Icons in tinted tiles, emoji as icons, and decorative dots or arrows
- Cards inside cards
- Entrance animations, scroll reveals and anything that loops, except a loading spinner
- One word of a heading in a different colour, weight or style
- Invented numbers, quotes or logos in sample content. Use plain, believable examples

## Colour

### Tokens

These are the colours the brief lists for a style, and no others.

| Token | In the brief | Light | Dark | Use for |
|---|---|---|---|---|
| `background` | background | `#FDFCFB` | `#161412` | The page, and the inside of fields |
| `surface` | surface | `#F5F3F0` | `#211F1C` | Cards |
| `foreground` | text | `#1E1B18` | `#E9E5E0` | Headings, body text, focus ring |
| `muted` | muted text | `#615C56` | `#A8A29A` | Secondary text and placeholders. At 75%, the edge of controls |
| `primary` | primary | `#1B1916` | `#F3EFEA` | Main button |
| `on-primary` | text on primary | `#FCFAF7` | `#1B1916` | Text and icons on `primary` |
| `accent` | accent | `#564B3C` | `#C9BCAB` | Links, selected items, small highlights |
| `on-accent` | text on accent | `#FCFAF7` | `#1B1916` | Text and icons on `accent` |
| `border` | border | `#E1DDD9` | `#383531` | Dividers, decorative only |
| `error` | error | `#A43C30` | `#E79A8D` | Error text and destructive buttons |
| `on-error` | text on error | `#FCFAF7` | `#1B1916` | Text and icons on `error`, such as an error badge |

`text` is called `foreground` here so the Tailwind class is `text-foreground` rather than `text-text`.

**Changing a gray.** In OKLCH, all of them sit near hue 75. Chroma is 0.0015 to 0.015, and 0.028 for the accent. Stay in that range, or the grays stop looking related. Save the result as hex, which is what style files hold.

### Rules

- Use tokens only. A hard-coded colour fails the check command and ignores style changes. The one exception is a component that is meant to keep its own look, with `ownColors` in its settings.
- **Cards are one tone away from the page:** darker in light mode, lighter in dark mode. They have no border and no shadow.
- **Control edges use one recipe:** fields and outline buttons get a 1px edge in `muted` at 75%, e.g. `border-muted/75`. It is softer than text, but still easy to see.
- Use `border` for dividers only, never as the edge of something interactive. It is too faint on purpose.
- Use `primary` and `accent` fills on small elements such as buttons and badges. Page sections sit on `background`.
- Use one `primary` button per section.
- Set `color-scheme` to match the current mode, so scrollbars and native form controls follow it.

### Hover

Hover needs no extra tokens. Timing is under [Motion](#motion).

| Element | Hover |
|---|---|
| Filled button | Same fill at 90% opacity, e.g. `bg-primary/90` |
| Outline, ghost or destructive button | `foreground` at 6% as the background, e.g. `bg-foreground/6` |
| Clickable card | `foreground` at 8% in place of `surface`, e.g. `bg-foreground/8` |
| Link | Thicker underline, at once |

### Contrast

WCAG AA needs 4.5:1 for normal text. These are the approved text pairs.

| Text | On | Light | Dark |
|---|---|---|---|
| `foreground` | `background` | 16.73 | 14.65 |
| `foreground` | `surface` | 15.48 | 13.11 |
| `muted` | `background` | 6.46 | 7.26 |
| `muted` | `surface` | 5.97 | 6.50 |
| `accent` | `background` | 8.31 | 9.86 |
| `accent` | `surface` | 7.68 | 8.82 |
| `error` | `background` | 6.27 | 8.23 |
| `error` | `surface` | 5.80 | 7.36 |
| `on-primary` | `primary` | 16.84 | 15.32 |
| `on-accent` | `accent` | 8.17 | 9.41 |
| `on-error` | `error` | 6.17 | 7.86 |

On hover, the lowest ratio is 5.16, for a destructive button on a card in light mode.

Control edges and focus rings need 3:1 against what's next to them. The control edge is 3.46 at its lowest, in light mode on `surface`. The focus ring is far above that. `border` is 1.22 to 1.51, which is why it is decorative only.

If you change a colour, recalculate every row that uses it, in both modes.

## Typography

### Style values

| Field | Warm Neutral |
|---|---|
| Heading font | Hanken Grotesk |
| Body font | Hanken Grotesk |
| Base size | 1rem (16px) |
| Size scale | 1.25 |
| Heading weight | 500 |

Hanken Grotesk is even and quiet, with slightly soft shapes that suit the warm grays. Built-in font list: Hanken Grotesk, Source Serif 4, Plus Jakarta Sans, Zodiak (bold only) and the system font. All fall back to `system-ui, sans-serif`, or `serif` for Source Serif 4 and Zodiak.

### Sizes

Every size follows the base size. `lg` and up also follow the scale. `sm` ignores the scale, so small text stays at 14px with the default base.

| Step | Calculation | Size | Line height | Letter spacing | Use for |
|---|---|---|---|---|---|
| `sm` | base × 0.875 | 14px | 20px (1.45) | 0 | Captions, hints, field labels, small buttons |
| `base` | base | 16px | 24px (1.5) | 0 | Body text, buttons, fields |
| `lg` | base × 1.25 | 20px | 28px (1.4) | -0.01em | Card title, lead paragraph |
| `xl` | base × 1.25² | 25px | 32px (1.25) | -0.015em | Small heading |
| `2xl` | base × 1.25³ | 31.3px | 36px (1.2) | -0.02em | Section heading |
| `3xl` | base × 1.25⁴ | 39.1px | 44px (1.1) | -0.025em | Hero heading on phones |
| `4xl` | base × 1.25⁵ | 48.8px | 52px (1.08) | -0.025em | Hero heading from 768px up |

Font sizes come from the scale, so they don't sit on the 4px grid. Line heights do: multiply by the number in brackets, then round to the nearest 4px. CSS does this with `round(1.25em, 0.25rem)`, so it also works when a style changes the base size or scale.

Line height and letter spacing belong to the step, not the style. Tailwind can attach them to each size, so `text-4xl` sets all three.

### Fixed defaults

These aren't part of a style, so they are the same in all of them.

- **Weight:** 400 for body text, 500 for buttons and field labels. In Warm Neutral, headings are 500 too.
- **Line length:** at most 65 characters for body text, 40 for a lead paragraph and about 16 for a hero heading.
- **Wrapping:** `text-balance` on headings and `text-pretty` on paragraphs, so neither ends on a stray word.
- **Numbers:** `tabular-nums` wherever figures line up or change in place.
- **Alignment:** left by default, including the hero.
- **Case:** sentence case everywhere. No all-caps labels.
- **Units:** `rem`, so text follows the reader's browser font size.
- Nothing smaller than `sm`.

## Component defaults

Starting values for settings. They belong to each component and can be changed in Controls.

| Setting | Default |
|---|---|
| Spacing and sizes | On the 4px grid. See [Grid and spacing](#grid-and-spacing) |
| Radius | 8, 12 or 16px. See [Corner radius](#corner-radius) |
| Control edge | 1px, `muted` at 75% |
| Shadow | None |
| Icons | 16px beside `sm` text, 20px beside `base`. Outline style, in the text's colour |

Breakpoints are Tailwind's. Design for the phone width first, then add `md:` (768px) and up.

### Grid and spacing

Everything sits on a 4px grid: spacing, heights, icon sizes, line heights and corners. Above 16px, spacing moves in steps of 8px or more.

| Spacing | Tailwind | Use for |
|---|---|---|
| 4px | `1` | Edge of a menu to its items, field to its hint or error |
| 8px | `2` | Icon to text, label to field, card title to text, badge side padding, button vertical padding |
| 12px | `3` | Small button side padding, between buttons in a row |
| 16px | `4` | Default button and field side padding, between fields |
| 24px | `6` | Card and modal padding, between cards, hero heading to lead paragraph |
| 32px | `8` | Hero lead paragraph to buttons |
| 48px | `12` | Between blocks in a section |
| 64px | `16` | Section padding on phones |
| 96px | `24` | Section padding from 768px up |

Use only these steps for spacing. If a gap looks wrong, move a whole step. Adding 4px to a large gap reads as a mistake.

| Size | Value |
|---|---|
| Badge | 24px tall |
| Small button | 36px tall |
| Default button and field | 44px tall |
| Icon | 16 or 20px |

**Borders count as padding.** Measure padding from the outer edge, so a 1px border never pushes things off the grid. 16px of side padding with a 1px border is `px-[calc(--spacing(4)-1px)]`. This includes transparent borders.

**Control heights are minimums.** Set them with `min-h-*`, centre the text, and add 8px of vertical padding to buttons. A label that wraps then keeps its space and stays on the grid: a default button goes from 44px to 64px, a small one from 36px to 56px. Badges stay on one line and need no vertical padding.

**What may leave the grid:** lines (1px borders and image outlines, the 2px focus ring and its 2px gap), font sizes, letter spacing, the offset of a small item centred beside a taller one, and small nudges that centre an icon by eye.

### Corner radius

Three values, all on the grid. Small things get small corners, so everything looks about equally round.

| Element | Radius | Tailwind class |
|---|---|---|
| Badge, tooltip, small button | 8px | `rounded-lg` |
| Default button, field | 12px | `rounded-xl` |
| Card, menu, modal | 16px | `rounded-2xl` |
| Avatar, switch | Fully round | `rounded-full` |

Buttons and badges are never fully round.

**Nested corners.** When one rounded shape sits just inside another with an even gap, their curves should run parallel:

> inner radius = outer radius − gap

The gap runs from outer edge to outer edge, so it includes the border.

| Outer | Gap | Inner |
|---|---|---|
| Menu, 16px | 4px | Menu item, 12px |
| Card, 16px | 8px | Inset image, 8px |
| Field, 12px | 4px | Small button inside the field, 8px |

- **Calculate the inner radius** from the outer one, so it still fits when someone changes the outer radius in Controls. Never go below 4px.
- **From 24px of gap up,** the shapes no longer look connected, so each keeps its own radius. That is why a default button in a card stays at 12px.
- **An image that reaches the card's edge** covers the card's transparent border with a -1px margin, and takes the same 16px on the corners it touches. Don't hide the card's overflow to round it, because that also cuts off focus rings.
- **Joined controls,** such as a button group, are rounded only on the outside corners.
- **Focus rings** follow the shape by themselves. Set the radius on the element that has the outline.

## Motion

Motion is the same in every style. It is quick and quiet: people should feel that the interface responded, not notice an animation.

### When to animate

| How often it is seen | What to do |
|---|---|
| Constantly, or started from the keyboard | No animation |
| Many times a day: hover, press | Colour or a tiny scale, 150ms |
| Now and then: menus, modals | A short fade and scale |
| When the page or component first appears | No animation |

The last row matters in this app. Changing variant or scrolling through Grid loads components again, so an entrance animation would keep replaying.

### Timing

| What | Change | In | Out |
|---|---|---|---|
| Hover | Colour | 150ms | 150ms |
| Press | Scale to 0.97 | 150ms | 150ms |
| Tooltip | Fade, and scale from 0.97 | 125ms | 100ms |
| Menu or popover | Fade, and scale from 0.97 | 200ms | 150ms |
| Modal | Fade, and scale from 0.97 | 250ms | 200ms |

- **Closing is faster than opening.** Nothing takes longer than 300ms.
- **Never scale from 0.** Things shouldn't appear out of nowhere.
- **Menus, popovers and tooltips grow from the thing that opened them.** Set `transform-origin` to that side. Modals grow from their centre.
- **Tooltips** wait about 600ms the first time. While one is open, the next ones appear at once with no animation.

### Curves

| Curve | Value | Use for |
|---|---|---|
| `ease-out` | `cubic-bezier(0.23, 1, 0.32, 1)` | Everything, unless listed below |
| `ease-in-out` | `cubic-bezier(0.77, 0, 0.175, 1)` | Something already on screen that moves to a new place |
| `linear` | `linear` | The loading spinner |

Never use `ease-in`. It starts slowly, so the interface feels late.

### Press

- Buttons scale to 0.97 while pressed, with `motion-safe:active:scale-97`. Their text and icon scale with them.
- Clickable cards only change tone. At their size, the same scale looks like a jump.
- Disabled and loading buttons don't react to hover or press.

### How to build it

- **Move things with scale, translate and opacity only.** Never animate width, height, margin or padding. Colour changes are fine on small elements.
- **Name the properties,** e.g. `transition-[scale,background-color]`. Never use `transition-all`. Don't use `transition-colors` or plain `transition` on anything that can be focused either, because in Tailwind 4 they also fade the focus ring.
- **Use transitions, not keyframes,** for anything the user can interrupt. A transition turns around smoothly halfway, while keyframes start again. For opening, `starting:` sets the values to start from.
- **Closing a native popover or dialog** only animates if `display` and `overlay` are in the transition too, with `transition-discrete`. Otherwise it disappears at once.
- **Scale is its own property** in Tailwind 4. In handwritten CSS, transition `scale`. `transition: transform` does nothing for it.
- **CSS is enough.** Don't add an animation library until a component needs dragging.

### Reduced motion

Under `prefers-reduced-motion: reduce`, remove movement and keep short fades and colour changes, which still help people follow what happened. Put `motion-safe:` in front of every scale or translate, e.g. `motion-safe:active:scale-97`. The loading spinner keeps turning, because it shows that something is happening.

## Finishing details

- **Icons in buttons:** 8px between icon and text, and 4px less padding on the icon's side. Equal padding looks lopsided. Centre icons by eye, not only by number.
- **Small buttons** look 36px tall but respond to 44px. Extend the clickable area 4px above and below with a pseudo-element, and keep neighbouring areas from overlapping.
- **Nothing shifts.** Hover, selection, loading and errors never change an element's size or push its neighbours. That rules out changing font weight for a state.
- **Images** get a 1px inset outline in `foreground` at 10%, so pale pictures keep an edge in light mode and dark ones in dark mode.
- **Floating layers,** such as menus and modals, use `surface` with a 1px `border` edge, since there are no shadows. Behind a modal, cover the page with `background` at 70%. `foreground` would turn into a pale haze in dark mode.
- **Text rendering:** use `antialiased` on the preview page, so light text doesn't look heavier on macOS.

### Before calling a component done

1. Slow its animations to 10% in the browser's Animations panel. Look for jumps, a wrong origin, or colour and movement that don't finish together.
2. Press, hover and close quickly, several times. Nothing should restart or get stuck.
3. Turn on reduced motion, then try it with the keyboard only, then on a touch screen.
4. Look again the next day.

## Accessibility

Target: WCAG 2.2 AA. The editor shows no warnings, so these rules have to be met in the component itself.

- **Focus:** a 2px `foreground` outline with a 2px offset, using `:focus-visible`. It appears at once, with no transition. Never remove it without a replacement.
- **Target size:** 44px tall by default. Small controls can be 36px. Never go below 24 × 24px.
- **Keyboard:** everything works without a mouse. Use real `<button>`, `<a>` and `<input>` elements before adding ARIA.
- **Colour is never the only signal.** Errors have an icon or text as well as red. Links inside text are underlined. Selected items also show a mark, such as a tick or an underline.
- **Forms:** every field has a visible label. A placeholder is not a label. Error text is linked to its field with `aria-describedby`, and the field gets `aria-invalid`.
- **Icon-only buttons** have an accessible name. Decorative icons use `aria-hidden="true"`.
- **Reduced motion:** no movement under `prefers-reduced-motion: reduce`. See [Motion](#reduced-motion).
- **Zoom:** nothing is cut off at 200% text size, and there is no sideways scrolling at 320px wide.
- **Forced colours:** filled buttons and cards keep a 1px transparent border, so they still have an edge in Windows high contrast mode.
- **Headings:** the heading level is a content choice and doesn't depend on its size.

## First components

### Button (atom)

| Emphasis | Fill | Text | Border |
|---|---|---|---|
| Primary | `primary` | `on-primary` | Transparent |
| Outline | None | `foreground` | `muted` at 75% |
| Ghost | None | `foreground` | Transparent |
| Destructive | None | `error` | `muted` at 75% |

Destructive is an outline button with red text. A solid red button would outweigh the main one.

| Size | Height | Side padding | Radius | Text |
|---|---|---|---|---|
| Default | 44px | 16px | 12px | `base` |
| Small | 36px | 12px | 8px | `sm` |

Heights are minimums, so the button grows if its text wraps or is enlarged.

| State | Behaviour |
|---|---|
| Disabled | 50% opacity, native `disabled`. Exempt from contrast rules |
| Loading | Keeps its width. The label fades to invisible but screen readers still read it, and a spinner fades in at the centre, one turn every 700ms. Sets `aria-busy` and `aria-disabled`, ignores clicks and stays focusable |

### Card (molecule)

- `surface` fill, no visible border, 16px radius and 24px padding.
- Title in `lg` with the heading font and weight, and body text in `base` `muted`. 8px between them, and 24px before actions.
- Reuses Button.
- If the whole card is clickable, use one link for the title and stretch its click area over the card. The focus ring goes around the whole card too. Don't nest other buttons or links in it.
- Fields inside a card use `background` as their fill, so they stand out from it.

### Hero (organism)

- Sits on `background`, left-aligned. 96px padding above and below, or 64px on phones.
- Heading in `4xl`, or `3xl` on phones. Lead paragraph in `lg` `muted`, 24px below the heading and 32px above the buttons.
- One primary button and at most one outline or ghost button. They wrap onto a second line when they don't fit.
- No entrance animation.
- Reuses Button, and can reuse Card.

## Notes for building it

- **Class names:** each token becomes a Tailwind 4 theme variable, so `--color-surface` gives `bg-surface` and `--color-muted` gives `text-muted`.
- **Type sizes:** the calculation goes in `@theme inline`, as ARCHITECTURE.md shows, so the sizes follow the style's base size and scale.
- **Faded colours:** hover fills and control edges use Tailwind's opacity modifier on a token, e.g. `bg-foreground/6`. The check command ignores the opacity when it matches pairs, so check hover contrast by hand.
- **Motion defaults:** put them in `preview.css`. Removing Tailwind's own curves also removes `ease-in`. A plain `transition-[...]` class then gets the right duration and curve.

  ```css
  @theme {
    --ease-*: initial;
    --ease-out: cubic-bezier(0.23, 1, 0.32, 1);
    --ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);
    --default-transition-duration: 150ms;
    --default-transition-timing-function: var(--ease-out);
  }
  ```

- **Switching mode or style must be instant.** Otherwise everything with a hover transition fades to its new colours while the rest jumps, and previews lag behind edits in the styles modal. The preview page turns transitions off while it applies new variables. ARCHITECTURE.md doesn't cover this yet.

  ```css
  [data-applying], [data-applying] *, [data-applying] ::before, [data-applying] ::after {
    transition: none !important;
  }
  ```

  ```ts
  root.toggleAttribute("data-applying", true);
  applyVariables();
  getComputedStyle(root).opacity; // makes the browser apply the new values now
  root.toggleAttribute("data-applying", false);
  ```

- **Hover on touch screens:** Tailwind 4's `hover:` only applies on devices that can hover, so it needs nothing extra.
- **Check command:** as the brief describes it, it covers text contrast and hard-coded colours and fonts. It doesn't cover the 3:1 rule for control edges and focus rings, hover colours, motion or the other accessibility rules. Check those when reviewing a component.

## Still open

- **The second starter style.** The brief wants one that is clearly different from Warm Neutral. It isn't specified here.
