import { useId } from "react";
import Button from "../button";
import { selectorProps, type SelectorProps } from "./cards";
import { CardRows, useChoice } from "./parts";

/** Every card in view at once, in one box of joined rows. */
export default function PaymentCardSelector(props: SelectorProps) {
  const { cards, addCard, title, buttonLabel, paying } = selectorProps(props);
  const [chosen, pick] = useChoice(cards);
  const name = useId();
  return (
    // The border only shows in Windows high contrast mode, where the fill disappears.
    <div className="flex w-full max-w-md flex-col items-start gap-6 rounded-2xl border border-transparent bg-surface p-[calc(--spacing(6)-1px)] font-body">
      <fieldset disabled={paying} className="w-full min-w-0">
        <legend className="mb-4 font-heading text-lg font-title text-balance text-foreground">{title}</legend>
        <CardRows cards={cards} chosen={chosen} name={name} addCard={addCard} onPick={pick} />
      </fieldset>
      {buttonLabel && <Button label={buttonLabel} state={paying ? "loading" : "default"} />}
    </div>
  );
}
