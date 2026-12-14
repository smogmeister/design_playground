# Smog card

Introduces Smog, a funny tuxedo cat, with one button to give him scratches. This is the first design from Figma (example v1), unchanged. The other versions are its variations.

## When to use it

- As the starting point, to compare the variations with. Open it in Grid to see them all.

## When not to use it

- On a real page. Use one of the variations: they fix the faults below.
- For other content. Use Card, which follows the active style.

## Design decisions

- It keeps its known faults, so the improvements stay visible. The button's text has too little contrast (4.24:1, and 4.5:1 is the minimum) and almost touches the sides.
- Pressing the button does nothing, as in Figma.
- This card and its variations keep their own colours and fonts in every style and in both modes, because those are what the versions are about. They are listed as `ownColors` in settings.ts, so the check still tests their contrast.

## Accessibility

- The button is a real `<button>` with a visible focus ring, the name is a heading at level 3, and the photo has a description.
- The button does not meet the contrast minimum.

## What it needs

Nothing. The variations share its photo and the code for the reaction.
