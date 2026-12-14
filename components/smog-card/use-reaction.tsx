import { useEffect, useState } from "react";

/** "reacting" keeps the reaction on screen, so it can be compared. */
export type ReactionState = "default" | "reacting";

/** Smog's answer to a scratch. It lasts two seconds, or `duration`. Put `press` on the button and `announcement` anywhere in the card. */
export function useReaction(reply: string, state: ReactionState, duration = 2000) {
  // Counts presses, so pressing again starts the time over while the reaction stays. 0 is no reaction.
  const [presses, setPresses] = useState(0);
  useEffect(() => {
    if (presses === 0) return;
    const timer = setTimeout(() => setPresses(0), duration);
    return () => clearTimeout(timer);
  }, [presses, duration]);

  return {
    reacting: presses > 0 || state === "reacting",
    presses,
    press: { onClick: () => setPresses((count) => count + 1) },
    announcement: (
      <span role="status" className="sr-only">
        {/* A new element for every press, so the answer is announced again. */}
        {presses > 0 && <span key={presses}>{reply}</span>}
      </span>
    ),
  };
}
