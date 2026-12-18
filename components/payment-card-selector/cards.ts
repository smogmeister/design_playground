export type SavedCard = { id: string; brand: string; last4: string; expiry: string; isExpired?: boolean };

// The first card is the customer's default. The rest follow newest first, as Stripe orders saved cards.
const saved: SavedCard[] = [
  { id: "visa-4242", brand: "Visa", last4: "4242", expiry: "08/28" },
  { id: "mastercard-4444", brand: "Mastercard", last4: "4444", expiry: "11/27" },
  { id: "amex-0005", brand: "American Express", last4: "0005", expiry: "02/29" },
  { id: "visa-1881", brand: "Visa", last4: "1881", expiry: "05/27" },
];

const expired: SavedCard = { id: "mastercard-5100", brand: "Mastercard", last4: "5100", expiry: "03/26", isExpired: true };

/** The cards to show. An expired card goes last, since it can't be picked. */
export function savedCards(count: number, withExpired: boolean): SavedCard[] {
  const cards = saved.slice(0, Math.max(1, count));
  return withExpired ? [...cards, expired] : cards;
}

/** The settings in settings.ts, which the selector and its variations share. */
export type SelectorProps = {
  cards?: number;
  expiredCard?: boolean;
  addCard?: boolean;
  title?: string;
  buttonLabel?: string;
  state?: "default" | "paying";
};

/** The settings with their defaults filled in, and the cards to show. */
export function selectorProps({
  cards = 3,
  expiredCard = false,
  addCard = true,
  title = "Payment method",
  buttonLabel = "Pay €48.00",
  state = "default",
}: SelectorProps) {
  return { cards: savedCards(cards, expiredCard), addCard, title, buttonLabel, paying: state === "paying" };
}
