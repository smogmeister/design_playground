import { Photo } from "../smog-card/photo";
import { useReaction, type ReactionState } from "../smog-card/use-reaction";

const reply = "Prrrr";

export default function SmogCardPeekaboo({ state = "default" }: { state?: ReactionState }) {
  const { reacting, press, announcement } = useReaction(reply, state);
  return (
    <div className="@container isolate w-90 max-w-full rounded-[2.25rem] bg-[#ff8a3d] font-(family-name:--pg-face-hanken-grotesk) text-[#3b0a30] outline-1 -outline-offset-1 outline-transparent">
      <div className="flex flex-col gap-2 px-[24px] pt-7">
        <h3 className="font-(family-name:--pg-face-shrikhand) text-[min(6.5rem,27cqw)]/[0.85] font-normal tracking-[-0.02em]">Smog</h3>
        <p className="text-[1.25rem]/7 font-semibold text-balance">Cat of all trades, master of naps</p>
      </div>
      <div className="relative aspect-[360/440] overflow-hidden rounded-b-[2.25rem]">
        {/* Behind the photo, so it comes up from behind his head. */}
        <span
          aria-hidden="true"
          className={`absolute inset-x-0 top-[11%] text-center font-(family-name:--pg-face-shrikhand) text-[17cqw]/none transition-[translate,opacity] duration-300 ${reacting ? "" : "opacity-0 motion-safe:translate-y-[125%]"}`}
        >
          {reply}
        </span>
        {/* Mixed into the card, so the white blanket turns orange. The fade hides the photo's top edge. */}
        <Photo
          className={`absolute top-[-22%] left-[-11%] w-[122%] max-w-none mask-t-from-75% mask-t-to-92% brightness-115 contrast-115 mix-blend-multiply transition-[translate] duration-300 ${reacting ? "motion-safe:translate-y-[1.5%]" : ""}`}
        />
        <button
          type="button"
          {...press}
          className="absolute inset-x-5 bottom-5 inline-flex min-h-14 items-center justify-center rounded-2xl border border-transparent bg-[#ffe9d6] px-4 py-2 text-center text-[1.125rem]/6 font-bold outline-[#3b0a30] transition-[scale,background-color] hover:bg-[#ffd3ae] focus-visible:outline-2 focus-visible:-outline-offset-6 active:bg-[#ffd3ae] motion-safe:active:scale-97"
        >
          Give him scratches
        </button>
      </div>
      {announcement}
    </div>
  );
}
