import type { ComponentProps } from "react";
import smog from "./smog.jpg";

/** Smog's photo, for every version of the card. It fills the size that `className` gives it. */
export function Photo({ className, ...props }: Pick<ComponentProps<"img">, "alt" | "className" | "style">) {
  return (
    <img
      src={smog.src}
      width={smog.width}
      height={smog.height}
      alt="A black and white cat with half-closed yellow eyes"
      {...props}
      className={`object-cover ${className}`}
    />
  );
}
