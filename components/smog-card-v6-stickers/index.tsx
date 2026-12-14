import { Photo } from "../smog-card/photo";
import { useReaction, type ReactionState } from "../smog-card/use-reaction";

const reply = "Prrrr";

export default function SmogCardStickers({ state = "default" }: { state?: ReactionState }) {
  const { reacting, press, announcement } = useReaction(reply, state);
  const display = "font-(family-name:--pg-face-bowlby-one-sc) font-normal";
  const value = "text-[min(1.25rem,12cqw)]/6";
  // A white cut edge on a hard shadow.
  const tile = "flex min-h-19 flex-1 flex-col justify-center gap-1 rounded-[0.875rem] px-[14px] py-3 shadow-[0_0_0_5px_#fefdfb,5px_6px_0_5px_#1b1813]";
  const tag = "absolute rounded-full px-3.5 py-1.5 shadow-[0_0_0_4px_#fefdfb,3px_4px_0_4px_#1b1813]";
  return (
    <div className="@container flex w-90 max-w-full flex-col items-start gap-6 rounded-3xl bg-[#f5f0e7] px-6 py-8 font-(family-name:--pg-face-sofia-sans) text-[1rem]/5 font-bold text-[#1b1813] outline-1 -outline-offset-1 outline-transparent">
      <div className="relative h-57 w-full px-2.5 pt-1.5">
        <Photo
          className={`h-53 w-full rounded-2xl shadow-[0_0_0_6px_#fefdfb,5px_6px_0_6px_#1b1813] transition-[rotate] duration-200 ${reacting ? "-rotate-3 motion-safe:rotate-3" : "-rotate-3"}`}
        />
        <p className={`${tag} right-3 bottom-0 rotate-5 bg-[#cae649]`}>Tuxedo cat</p>
        <p
          aria-hidden="true"
          className={`${tag} ${display} bottom-2 left-1 -rotate-8 bg-[#d3036a] text-[min(1.75rem,16cqw)]/8 text-[#fefdfb] transition-[opacity,scale] duration-200 ${reacting ? "" : "opacity-0 motion-safe:scale-90"}`}
        >
          {reply}
        </p>
      </div>
      {/* As wide as the card, also on a narrow phone or with large text. */}
      <h3 className={`text-[min(6rem,30.7cqw)]/19 ${display}`}>Smog</h3>
      <dl className="flex w-full flex-wrap gap-5 px-1.5 py-1">
        <div className={`${tile} -rotate-2 bg-[#cae649]`}>
          <dt>Loves</dt>
          <dd className={`${value} ${display}`}>Boxes</dd>
        </div>
        <div className={`${tile} rotate-2 bg-[#1b1813] text-[#fefdfb]`}>
          <dt>Hates</dt>
          <dd className={`${value} ${display}`}>Vacuums</dd>
        </div>
      </dl>
      <button
        type="button"
        {...press}
        className="inline-flex max-w-full items-center justify-center border border-transparent text-center focus-visible:outline-2 focus-visible:outline-offset-2 ml-1.5 rounded-full bg-[#d3036a] px-[23px] py-[13px] text-[1.125rem]/6 font-bold text-[#fefdfb] shadow-[0_0_0_5px_#fefdfb,5px_6px_0_5px_#1b1813] outline-[#1b1813] transition-[translate,box-shadow,background-color] hover:bg-[#b30057] focus-visible:outline-offset-[13px] active:bg-[#b30057] motion-safe:active:translate-x-1 motion-safe:active:translate-y-[5px] motion-safe:active:shadow-[0_0_0_5px_#fefdfb,1px_1px_0_5px_#1b1813]"
      >
        Give him scratches
      </button>
      {announcement}
    </div>
  );
}
