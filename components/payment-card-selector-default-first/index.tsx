import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import Button from "../button";
import { selectorProps, type SelectorProps } from "../payment-card-selector/cards";
import { CardIcon, CardName, CardRows, expiryText, useChoice } from "../payment-card-selector/parts";

/**
 * Only the chosen card, as Apple Pay and Stripe show it. Pressing it swaps in every card. Picking one with a
 * click, Enter, Space or Escape swaps back. Arrow keys pick as they move, as in any radio group.
 */
export default function PaymentCardSelectorDefaultFirst(props: SelectorProps) {
  const { cards, addCard, title, buttonLabel, paying } = selectorProps(props);
  const [chosen, pick] = useChoice(cards);
  const [isOpen, setOpen] = useState(false);
  const name = useId();
  const titleId = useId();
  const group = useRef<HTMLFieldSetElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  // Focus only follows a swap the user made, never the first render.
  const hasSwapped = useRef(false);

  useEffect(() => {
    if (!hasSwapped.current) return;
    // The element that had focus is gone, so focus moves to what replaced it.
    if (isOpen) group.current?.querySelector<HTMLInputElement>("input:checked")?.focus();
    else toggle.current?.focus();
  }, [isOpen]);

  function swap(open: boolean) {
    hasSwapped.current = true;
    setOpen(open);
  }

  function onKeyDown(event: KeyboardEvent) {
    const onRadio = event.target instanceof HTMLInputElement;
    if (event.key === "Escape" || (onRadio && (event.key === "Enter" || event.key === " "))) {
      event.preventDefault();
      swap(false);
    }
  }

  return (
    // The border only shows in Windows high contrast mode, where the fill disappears.
    <div className="flex w-full max-w-md flex-col items-start gap-6 rounded-2xl border border-transparent bg-surface p-[calc(--spacing(6)-1px)] font-body">
      <div className="flex w-full flex-col gap-4">
        <h3 id={titleId} className="font-heading text-lg font-title text-balance text-foreground">
          {title}
        </h3>
        {isOpen ? (
          // Fades in, since it replaces what was there. Its height changes at once, never animated.
          <fieldset
            ref={group}
            aria-labelledby={titleId}
            disabled={paying}
            onKeyDown={onKeyDown}
            className="min-w-0 transition-[opacity] duration-200 starting:opacity-0"
          >
            <CardRows
              cards={cards}
              chosen={chosen}
              name={name}
              addCard={addCard}
              onPick={(id, byPointer) => {
                pick(id);
                if (byPointer) swap(false);
              }}
            />
          </fieldset>
        ) : (
          <div className="rounded-xl bg-background">
            <button
              ref={toggle}
              type="button"
              disabled={paying}
              onClick={() => swap(true)}
              className="flex w-full items-center gap-3 rounded-xl border border-muted/75 px-[calc(--spacing(4)-1px)] py-[calc(--spacing(3)-1px)] text-left outline-foreground outline-offset-2 transition-[background-color] focus-visible:outline-2 enabled:hover:bg-foreground/6 disabled:opacity-50"
            >
              <span className="text-foreground">
                <CardIcon />
              </span>
              <span className="flex min-w-0 grow flex-col">
                <span className="text-base wrap-break-word text-foreground tabular-nums">
                  <CardName card={chosen} />
                </span>
                <span className="text-sm text-muted tabular-nums">{expiryText(chosen)}</span>
              </span>
              <span className="text-sm font-medium text-foreground">Change</span>
            </button>
          </div>
        )}
      </div>
      {buttonLabel && <Button label={buttonLabel} state={paying ? "loading" : "default"} />}
    </div>
  );
}
