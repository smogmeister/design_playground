import { Photo } from "../smog-card/photo";
import { useReaction, type ReactionState } from "../smog-card/use-reaction";

const reply = "Slow blink. You’re hired.";

export default function SmogCardSlowBlink({ state = "default" }: { state?: ReactionState }) {
  const { reacting, press, announcement } = useReaction(reply, state);
  return (
    <div className="@container flex w-120 max-w-full flex-col gap-5 rounded-[2.5rem] bg-[#1f35d6] p-5 font-(family-name:--pg-face-anybody) text-[#eef1ff] outline-1 -outline-offset-1 outline-transparent">
      <div className="relative aspect-[440/152] overflow-hidden">
        {/* Only the part with his eyes shows. */}
        <div className="absolute inset-0 overflow-hidden rounded-full">
          <Photo className="absolute top-[-394%] left-[-48%] w-[187%] max-w-none" />
        </div>
        {/* His eyelids: an oval opening in the card's colour, too big to see until it closes. */}
        <div
          aria-hidden="true"
          className={`absolute -inset-x-[4%] -inset-y-[75%] rounded-[50%] shadow-[0_0_0_40rem_#1f35d6] transition-[scale] duration-300 ${reacting ? "motion-safe:scale-y-14" : ""}`}
        />
      </div>
      <h3 className="text-[min(8rem,21cqw)]/[0.9] font-black tracking-[-0.04em] font-stretch-150%">Smog</h3>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <p className="min-h-14 flex-1 basis-44 text-[1.25rem]/7 font-medium text-balance">
          {reacting ? reply : "Paid to stare. Never blinks."}
        </p>
        <button
          type="button"
          {...press}
          className="inline-flex min-h-14 max-w-full items-center justify-center rounded-[1.25rem] border border-transparent bg-[#f3e64a] px-6 py-2 text-center text-[1.125rem]/6 font-bold text-[#141a5c] outline-[#eef1ff] transition-[scale,background-color] hover:bg-[#ffd21f] focus-visible:outline-2 focus-visible:outline-offset-2 active:bg-[#ffd21f] motion-safe:active:scale-97"
        >
          Give him scratches
        </button>
      </div>
      {announcement}
    </div>
  );
}
