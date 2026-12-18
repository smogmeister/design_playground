# Payment card selector

Lets someone pick one of their saved cards to pay with, at checkout.

Every card is in view at once, in one box of joined rows. Two variations try other directions: Tiles shows each card as its own tile, and Default first shows only the chosen card until you press it.

## When to use it

- At checkout, when the person has one or more saved cards.
- For picking the card for this payment only. The choice doesn't change their default.

## When not to use it

- For entering a new card. "Add a card" starts that flow somewhere else.
- For managing cards: removing one, or changing the default. Do that on an account page. Stripe advises the same, because removing a card can also take it off a subscription.
- For choosing between kinds of payment, such as card, PayPal or bank transfer. That is a different choice with different follow-up steps.

## Settings

- **Cards:** how many saved cards to show, from 1 to 4. The first is the default.
- **Expired card:** adds an expired card at the end. It can't be picked.
- **Add a card:** shows a way to add another card.
- **Title and button label:** leave the button label empty to leave the button out.
- **State:** paying disables the cards and shows the button loading.

## Design decisions

- The default card is first and already chosen. The rest are newest first, as Stripe orders them.
- A card shows its brand, its last four digits and its expiry. Brands are text, not coloured logos, so the component keeps to the style's colours.
- The chosen card has a filled radio, never only a change of colour.
- An expired card stays in the list and says "Expired 03/26", so it's clear why it can't be picked.
- Nothing moves when you pick a card. Only the radio fills, in 150ms.
- The focus ring sits inside the row, because a ring outside it would cover the rows next to it.

## Accessibility

- Native radios in a fieldset, so Tab moves into and out of the cards, and arrow keys move between them and skip the expired card.
- Screen readers hear "Visa ending in 4242" instead of four dots.
- Long brand names wrap, also with text at 200%.

## What it needs

Button, for paying.
