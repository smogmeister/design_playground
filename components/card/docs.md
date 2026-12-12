# Card

Groups a title, a short text and one action about the same thing.

## When to use it

- For one offer, choice or setting that should stand apart from the rest of the page.
- Stacked in a column or a grid of cards. Side by side for a single card across a wider space.

## When not to use it

- For long text or whole sections. Put those directly on the page.
- Inside another card. Use space or a divider instead.
- In a group where every card has an equally strong button. Then nothing stands out.

## Settings

- **Variant:** stacked puts the button below the text. Side by side puts it next to the text, and moves it below when there isn't enough room.
- **Padding:** 24px suits most cards. Use 32px when a card has a lot of space around it.
- **Radius:** 16px by default. The button keeps its own corners, because it is never closer than 24px to the edge.
- **Title, text and button label:** leave one empty to leave it out.

## Design decisions

- The card is one tone away from the page: darker in light mode, lighter in dark mode. It has no visible border and no shadow.
- There is no padding below 24px. The corners of the card and the button would then have to match, and the button can't go that small.
- The card fills the space it gets, up to 384px stacked and 672px side by side, so lines stay short enough to read.
- The button is a primary one, because the action is the reason the card is there.

## Accessibility

- The title is a real heading, at level 3. It belongs under a level 2 heading.
- Only the button can be pressed, not the whole card, so it is clear what happens.
- A button label such as "Turn on" needs the title to make sense. Use a fuller label, such as "Turn on weekly summary", when several cards share a page.
- Long words break onto the next line, also with text at 200% or on a 320px wide screen.
- In Windows high contrast mode the card gets a visible edge.

## What it needs

Button, for its action.
