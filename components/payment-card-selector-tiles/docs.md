# Payment card selector: Tiles

Each saved card as its own card-shaped tile, two to a row, like cards laid out on a table.

## When to use it

- When recognising a card at a glance matters more than comparing details.
- When the person has two to four cards and there is room on the page.

## When not to use it

- In a narrow column or inside a card. The tiles are cards themselves, and they take the most room of the three.
- When people have many cards. Past six tiles, a list is quicker to scan.

## Settings

The same as Payment card selector: number of cards, an expired card, "Add a card", the title and the button label. Paying disables the tiles and shows the button loading.

## Design decisions

- The tiles sit on the page, not on a card, so they aren't cards inside a card.
- They have the proportions of a payment card, and grow when their text needs more room.
- The chosen tile has a filled radio and a 2px accent ring inside its edge. The ring adds no width, so nothing moves.
- "Add a card" is a tile too, with a control edge instead of a fill, so it reads as an action and not a card.
- An expired tile is dimmed to 50% and can't be picked. It still says "Expired 03/26".
- Hover darkens a tile with `foreground` at 8%, as on other clickable cards. Tiles don't scale when pressed.

## Accessibility

- Native radios in a fieldset, so arrow keys move between the tiles, in reading order, and skip the expired one.
- Tiles have 12px between them, so the focus ring sits outside the tile, 2px away, as everywhere else.
- Screen readers hear "Visa, Default, ending in 4242, Expires 08/28".

## What it needs

Button, for paying. The cards and the radio come from Payment card selector.
