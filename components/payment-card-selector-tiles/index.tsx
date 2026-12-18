import { useId } from "react";
import Button from "../button";
import { selectorProps, type SelectorProps } from "../payment-card-selector/cards";
import { PlusIcon, Radio, useChoice } from "../payment-card-selector/parts";

// Card-shaped, so each one reads as a card at a glance. They grow when their text needs more room.
const tile = "flex aspect-8/5 flex-col gap-2 rounded-2xl p-[calc(--spacing(4)-1px)] outline-foreground outline-offset-2";

/** Each card as its own tile, laid out like cards on a table. Sits on the page, so the tiles aren't cards in a card. */
export default function PaymentCardSelectorTiles(props: SelectorProps) {
  const { cards, addCard, title, buttonLabel, paying } = selectorProps(props);
  const [chosen, pick] = useChoice(cards);
  const name = useId();
  return (
    <div className="flex w-full max-w-md flex-col items-start gap-6 font-body">
      <fieldset disabled={paying} className="w-full min-w-0">
        <legend className="mb-4 font-heading text-lg font-title text-balance text-foreground">{title}</legend>
        <div className="grid grid-cols-2 gap-3">
          {cards.map((card, index) => (
            <label
              key={card.id}
              // The border only shows in Windows high contrast mode, where the fill disappears.
              className={`${tile} justify-between border border-transparent bg-surface transition-[background-color] has-checked:ring-2 has-checked:ring-accent has-checked:ring-inset has-disabled:opacity-50 has-focus-visible:outline-2 has-enabled:cursor-pointer has-enabled:hover:bg-foreground/8`}
            >
              <span className="flex items-start justify-between gap-2">
                <span className="flex min-w-0 flex-col">
                  <span className="text-base font-medium wrap-break-word text-foreground">{card.brand}</span>
                  {index === 0 && <span className="text-sm text-muted">Default</span>}
                </span>
                <Radio
                  name={name}
                  value={card.id}
                  checked={card.id === chosen.id}
                  disabled={card.isExpired}
                  onChange={() => pick(card.id)}
                />
              </span>
              <span className="flex flex-wrap items-end justify-between gap-x-2 tabular-nums">
                <span className="text-base text-foreground">
                  <span aria-hidden="true">••••</span>
                  <span className="sr-only">ending in</span> {card.last4}
                </span>
                <span className="text-sm text-muted">
                  {card.isExpired ? "Expired " : <span className="sr-only">Expires </span>}
                  {card.expiry}
                </span>
              </span>
            </label>
          ))}
          {addCard && (
            <button
              type="button"
              className={`${tile} items-center justify-center border border-muted/75 text-base font-medium text-foreground transition-[background-color] focus-visible:outline-2 enabled:hover:bg-foreground/6 disabled:opacity-50`}
            >
              <PlusIcon />
              Add a card
            </button>
          )}
        </div>
      </fieldset>
      {buttonLabel && <Button label={buttonLabel} state={paying ? "loading" : "default"} />}
    </div>
  );
}
