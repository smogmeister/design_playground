import type { MouseEventHandler } from "react";
import { Part } from "../../lib/part";
import Button from "../button";

const layouts = {
  stacked: { card: "max-w-sm flex-col items-start", text: "w-full" },
  // The button moves below the text when there isn't enough room next to it.
  "side-by-side": { card: "max-w-2xl flex-wrap items-center", text: "min-w-0 grow basis-60" },
};

// Padding is measured from the outer edge, so it gives up 1px to the border.
const paddings = {
  "24px": "p-[calc(--spacing(6)-1px)]",
  "32px": "p-[calc(--spacing(8)-1px)]",
};

const radii = { "8px": "rounded-lg", "12px": "rounded-xl", "16px": "rounded-2xl" };

type CardProps = {
  title: string;
  text: string;
  buttonLabel: string;
  variant?: keyof typeof layouts;
  padding?: keyof typeof paddings;
  radius?: keyof typeof radii;
  onAction?: MouseEventHandler<HTMLButtonElement>;
};

export default function Card({
  title,
  text,
  buttonLabel,
  variant = "stacked",
  padding = "24px",
  radius = "16px",
  onAction,
}: CardProps) {
  const layout = layouts[variant];
  return (
    // The border only shows in Windows high contrast mode, where the fill disappears.
    <div className={`flex w-full gap-6 border border-transparent bg-surface ${layout.card} ${paddings[padding]} ${radii[radius]}`}>
      {(title || text) && (
        <div className={`flex flex-col gap-2 ${layout.text}`}>
          {title && (
            <h3 className="font-heading text-lg font-title text-balance wrap-break-word text-foreground">{title}</h3>
          )}
          {text && <p className="max-w-prose font-body text-base text-pretty wrap-break-word text-muted">{text}</p>}
        </div>
      )}
      {buttonLabel && (
        <Part name="action">
          <Button label={buttonLabel} onClick={onAction} />
        </Part>
      )}
    </div>
  );
}
