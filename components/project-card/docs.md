# Project card

The card from the portfolio (portfolio25) that opens a project, without a project in it. Pointing at it shows the description. Schaeffler medias and Beautified.app are its variations.

## When to use it

- As the starting point for a new project: make a variation and give it its own picture and colours.
- For two or three featured projects next to each other.

## When not to use it

- For a long list of projects. The moving parts and colours would be too much.
- For a project without its own picture. Use Card.

## Settings

- **Title and description:** keep the description to two lines, so it stays clear of the picture.

## Design decisions

- The variations use this card, so a change to the frame, text or movement reaches both.
- The text, background and frame follow the active style. Use the Portfolio style for the original look.
- The glow, the grain, the 32px corners and the floating are the portfolio's own character. They are exceptions to the design system.
- Nothing moves until someone points at the card or reaches it by keyboard. In the portfolio, the card fades in when the page loads.

## Accessibility

- The title is a heading at level 3 with a real button inside. Its click area and focus ring cover the whole card.
- Reaching the card by keyboard shows the same things as pointing at it.
- On touch screens the description and the pop-up parts are always visible.
- Screen readers always get the description and skip the pictures.
- With reduced motion on, things only fade in. Nothing floats.

## What it needs

Nothing.
