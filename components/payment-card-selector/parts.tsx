import { useRef, useState, type InputHTMLAttributes } from "react";
import type { SavedCard } from "./cards";

/** The picked card. Falls back to the default when the picked one is no longer shown. */
export function useChoice(cards: SavedCard[]) {
  const [picked, setPicked] = useState(cards[0].id);
  const chosen = cards.find((card) => card.id === picked && !card.isExpired) ?? cards[0];
  return [chosen, setPicked] as const;
}

/** A native radio, so arrow keys, Tab and screen readers work without extra code. The focus ring is on its row. */
export function Radio(props: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      type="radio"
      {...props}
      className="size-5 shrink-0 appearance-none rounded-full border border-muted/75 bg-background outline-none transition-[border-color,background-color] checked:border-6 checked:border-accent checked:bg-on-accent disabled:opacity-50"
    />
  );
}

/** "Visa •••• 4242", read as "Visa ending in 4242". */
export function CardName({ card }: { card: SavedCard }) {
  return (
    <>
      {card.brand}{" "}
      {/* Only the brand may wrap, so the digits stay with their dots. */}
      <span className="whitespace-nowrap">
        <span aria-hidden="true">••••</span>
        <span className="sr-only">ending in</span> {card.last4}
      </span>
    </>
  );
}

export function expiryText(card: SavedCard) {
  return `${card.isExpired ? "Expired" : "Expires"} ${card.expiry}`;
}

export function CardIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" className="size-5 shrink-0">
      <rect x="2.75" y="4.75" width="14.5" height="10.5" rx="2" />
      <path d="M2.75 8.25h14.5" />
    </svg>
  );
}

export function PlusIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" className="size-5 shrink-0">
      <path d="M10 4.5v11M4.5 10h11" />
    </svg>
  );
}

// Rows meet the box's rounded corners, which sit 1px inside its border.
const rowCorners = "first:rounded-t-[calc(var(--radius-xl)-1px)] last:rounded-b-[calc(var(--radius-xl)-1px)]";
// Inset, because a ring outside a row would cover its neighbours.
const rowFocus = "outline-foreground -outline-offset-2";

type RowsProps = {
  cards: SavedCard[];
  chosen: SavedCard;
  name: string;
  addCard: boolean;
  /** `byPointer` is false for arrow keys, which pick a card on the way to another one. */
  onPick: (id: string, byPointer: boolean) => void;
};

/** Joined rows in one box: one radio per card, then an optional row to add a card. */
export function CardRows({ cards, chosen, name, addCard, onPick }: RowsProps) {
  const pointer = useRef(false);
  return (
    <div
      className="flex flex-col divide-y divide-border rounded-xl border border-muted/75 bg-background"
      onPointerDown={() => (pointer.current = true)}
      onKeyDown={() => (pointer.current = false)}
    >
      {cards.map((card, index) => (
        <label
          key={card.id}
          className={`flex items-center gap-3 px-[calc(--spacing(4)-1px)] py-3 transition-[background-color] has-focus-visible:outline-2 has-enabled:cursor-pointer has-enabled:hover:bg-foreground/6 ${rowFocus} ${rowCorners}`}
        >
          <Radio
            name={name}
            value={card.id}
            checked={card.id === chosen.id}
            disabled={card.isExpired}
            onChange={() => onPick(card.id, false)}
            onClick={() => pointer.current && onPick(card.id, true)}
          />
          <span className={card.isExpired ? "text-muted" : "text-foreground"}>
            <CardIcon />
          </span>
          <span className="flex min-w-0 grow flex-col">
            <span className={`text-base wrap-break-word tabular-nums ${card.isExpired ? "text-muted" : "text-foreground"}`}>
              <CardName card={card} />
            </span>
            <span className="text-sm text-muted tabular-nums">{expiryText(card)}</span>
          </span>
          {index === 0 && <span className="text-sm text-muted">Default</span>}
        </label>
      ))}
      {addCard && (
        <button
          type="button"
          className={`flex items-center gap-3 px-[calc(--spacing(4)-1px)] py-3 text-left text-base font-medium text-foreground transition-[background-color] focus-visible:outline-2 enabled:hover:bg-foreground/6 disabled:opacity-50 ${rowFocus} ${rowCorners}`}
        >
          {/* Lines the plus up with the card icons and the label with the card names. */}
          <span className="size-5 shrink-0" />
          <PlusIcon />
          Add a card
        </button>
      )}
    </div>
  );
}
