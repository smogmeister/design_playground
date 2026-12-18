# Payment card selector: Default first

Shows only the chosen card. Pressing it opens every saved card, and picking one closes them again. Apple Pay and Stripe both work this way.

## When to use it

- When most people pay with their default card and rarely change it.
- When the checkout has a lot on it already, and the card choice should stay quiet.

## When not to use it

- When changing cards is common. It takes one more step than the other two.
- When people need to compare their cards before choosing.

## Settings

The same as Payment card selector: number of cards, an expired card, "Add a card", the title and the button label. Paying disables the card and shows the button loading.

## Design decisions

- Closed, the chosen card sits in a box with a control edge and "Change" on the right, so the whole box reads as one button.
- Open, it shows the same rows as Payment card selector, in the same place.
- The list fades in over 200ms when it opens, since it replaces what was there. It closes at once. Its height is never animated, so the button below moves at once too.
- "Add a card" only appears in the open list.

## Accessibility

- Opening moves focus to the chosen card, and closing moves it back to the box, since the element that had focus is gone each time.
- Arrow keys pick as they move, as in any radio group. Enter, Space, Escape or a click closes the list on the card that is picked.
- The list is a fieldset named by the title, so screen readers hear "Payment method" when they enter it.

## What it needs

Button, for paying. The cards and their rows come from Payment card selector.
