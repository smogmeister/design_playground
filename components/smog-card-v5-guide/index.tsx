import { Photo } from "../smog-card/photo";
import { useReaction, type ReactionState } from "../smog-card/use-reaction";

const reply = "Prrrr";

export default function SmogCardGuide({ state = "default" }: { state?: ReactionState }) {
  const { reacting, press, announcement } = useReaction(reply, state);
  const rules = [
    { spot: "Chin", rule: reacting ? reply : "Always", isScratched: reacting },
    { spot: "Ears", rule: "If he asks" },
    { spot: "Belly", rule: "Never" },
  ];
  return (
    // The text moves below the photo when there isn't enough room next to it.
    <div className="flex w-full max-w-140 flex-wrap gap-x-6 gap-y-5 rounded-[2rem] bg-[#075930] p-4 font-(family-name:--pg-face-manrope) text-[1rem]/6 font-medium text-[#d1e4d4] outline-1 -outline-offset-1 outline-transparent">
      <Photo
        className={`h-71 w-52 grow rounded-2xl transition-[rotate] duration-200 ${reacting ? "motion-safe:rotate-3" : ""}`}
      />
      <div className="@container flex w-74 max-w-full grow flex-col items-start gap-4">
        <div>
          <h3 className="mb-1 font-(family-name:--pg-face-gabarito) text-[min(3.5rem,38cqw)]/none font-extrabold tracking-[-0.025em] text-[#fdfcf8]">
            Smog
          </h3>
          <p>Funny tuxedo cat with clear rules</p>
        </div>
        <dl className="w-full rounded-2xl bg-[#004523]">
          {rules.map(({ spot, rule, isScratched }) => (
            <div
              key={spot}
              className={`flex min-h-10 flex-wrap items-center justify-between gap-x-4 px-4 not-first:border-t not-first:border-[#3c8256] ${isScratched ? "rounded-2xl inset-ring-3 inset-ring-[#ffb37c]" : ""}`}
            >
              <dt className="font-bold text-[#fdfcf8]">{spot}</dt>
              <dd className={isScratched ? "font-bold text-[#fdfcf8]" : ""}>{rule}</dd>
            </div>
          ))}
        </dl>
        <button
          type="button"
          {...press}
          className="inline-flex max-w-full items-center justify-center border border-transparent text-center focus-visible:outline-2 focus-visible:outline-offset-2 rounded-2xl bg-[#ffb37c] px-[23px] py-[11px] font-bold text-[#4a2010] outline-[#ffd060] transition-[translate,background-color] hover:bg-[#f68953] active:bg-[#f68953] motion-safe:active:translate-y-px"
        >
          Give him scratches
        </button>
      </div>
      {announcement}
    </div>
  );
}
