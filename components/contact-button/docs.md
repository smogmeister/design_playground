# Contact button

A social button from the portfolio (portfolio25): LinkedIn or email. Pointing at it fills it with colour and swaps the label for an invitation.

## When to use it

- For the one or two ways to reach you, next to each other, for example in a footer.

## When not to use it

- For an action on the page. Use Button.
- For a long list of links. The swapping labels would compete with each other.

## Settings

- **Variant:** LinkedIn or email. Each has its own icon, labels and link.

## Design decisions

- The label and the invitation share one space, so the button never changes size.
- Fully round, as in the portfolio. This is an exception to the rule that buttons are never fully round.
- The edge is stronger than in the portfolio, where it was too faint for something you can press.
- The circle uses the accent colour at 20%. In the Portfolio style that comes close to the original sand colour.
- It uses CSS transitions instead of framer-motion, and they are shorter than the original ones.

## Accessibility

- It is a real link. Screen readers read "LinkedIn" or "Email", not the invitation.
- It looks 40px tall but responds to 44px. Leave at least 16px between two of them, because the rings reach 12px outside.
- The invitation only appears on hover. Nobody misses anything without it, so keyboard and touch just show the label.
- With reduced motion on, the label and the colour swap at once, and the button doesn't shrink when pressed.

## What it needs

Nothing. The icons are from Lucide and are part of the code. Links don't open inside the playground, so both addresses are placeholders. Put in your own when you use it elsewhere.
