# Button

Starts an action: save, send, delete, open a dialog.

## When to use it

- For something that happens when you press it.
- One primary button per section, for the main action. Use outline or ghost for the others.
- Destructive for an action that deletes or can't be undone.

## When not to use it

- To go to another page. Use a link.
- To switch a setting on or off. Use a switch or a checkbox.
- Several primary buttons side by side. If everything stands out, nothing does.

## Settings

- **Emphasis:** primary is the strongest thing on the page. Outline is for the second action, and ghost for the quietest.
- **Size:** default is 44px tall. Small is 36px tall, for tight places such as toolbars.
- **Radius:** auto gives the default size 12px and the small size 8px. Pick a value only when the button has to fit a shape around it.
- **Label:** say what happens, starting with a verb: "Save changes", not "OK".

## Design decisions

- Destructive is an outline button with red text. A solid red button would outweigh the main one.
- Heights are minimums. A long label wraps onto a second line, and nothing is cut off.
- A loading button keeps its width, so nothing around it moves.
- There is no shadow and no fully round shape.

## Accessibility

- It is a real `<button>`, so it works with Enter and Space and shows a focus ring when you reach it by keyboard.
- The small size looks 36px tall but responds to 44px. Keep at least 8px between small buttons stacked above each other.
- Loading keeps the keyboard focus, ignores presses, and tells screen readers that the button is busy. They still read the label.
- Disabled buttons can't be focused. If people may wonder why, say what is missing next to the button.
- With reduced motion on, the button doesn't shrink when pressed. The spinner keeps turning, because it shows that something is happening.

## What it needs

Nothing. It uses no other component.
