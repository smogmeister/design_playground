import { Photo } from "../smog-card/photo";
import { useReaction, type ReactionState } from "../smog-card/use-reaction";

const answer = "“Fine. A little to the left.";
const punchline = "No, my left.”";

export default function SmogCardMagazine({ state = "default" }: { state?: ReactionState }) {
  // Three seconds, because the punchline comes late.
  const { reacting, presses, press, announcement } = useReaction(`${answer} ${punchline}`, state, 3000);
  // Every other scratch is on his other side, so scratching again always gets a response.
  const tilt = presses > 0 && presses % 2 === 0 ? "motion-safe:rotate-2" : "motion-safe:-rotate-2";
  const heading = "font-extrabold font-stretch-75% [font-variation-settings:'opsz'_96]";
  const facts = [
    { value: "6", name: "Years old" },
    { value: "5.4 kg", name: "Weight" },
    { value: "14 h", name: "Asleep a day" },
  ];
  return (
    // The edge is drawn last, because the photo would cover an outline.
    <div className="group @container relative w-80 max-w-full bg-[#f7f5f0] font-(family-name:--pg-face-bricolage-grotesque) text-[#0c0d12] after:pointer-events-none after:absolute after:inset-0 after:border after:border-[#0000001a]">
      <div className="relative h-90 overflow-hidden">
        {/* Larger than its frame, which also crops a dark corner. He leans in from a point between his ears and his nose, and comes a little closer when the mouse is on the button. */}
        <Photo
          className={`-ml-[4%] h-120 w-[110%] max-w-none object-[50%_21%] origin-[50%_200px] transition-[scale,rotate] ${reacting ? `duration-300 motion-safe:scale-110 ${tilt}` : "duration-200 [@media(hover:hover)]:motion-safe:group-has-[button:hover]:scale-102"}`}
        />
        {/* Never wider than the card, also with large text. */}
        <h3 className={`absolute -top-0.5 left-4.5 text-[min(7.75rem,40cqw)]/none ${heading}`}>Smog</h3>
      </div>
      <div className="flex flex-col gap-5 p-5">
        {/* Both lines share one spot, so the card keeps its height when one of them wraps more. */}
        <p className="grid font-(family-name:--pg-face-source-serif-4) text-[1.375rem]/7 *:[grid-area:1/1]">
          <span className={`transition-[opacity,translate,visibility] ${reacting ? "invisible opacity-0 duration-100 motion-safe:-translate-y-1" : "delay-75 duration-200"}`}>
            He has seen the new sofa. He prefers the box.
          </span>
          <span className={`transition-[opacity,translate,visibility] ${reacting ? "delay-75 duration-200" : "invisible opacity-0 duration-100 motion-safe:translate-y-1"}`}>
            {answer}{" "}
            <span className={`transition-opacity ${reacting ? "delay-700 duration-200" : "opacity-0 duration-100"}`}>{punchline}</span>
          </span>
        </p>
        <dl className="flex gap-3 @max-[15rem]:flex-wrap border-t-4 border-[#0c0d12] pt-3">
          {facts.map(({ value, name }) => (
            <div key={name} className="flex grow flex-col-reverse justify-end border-[#d0cdc7] not-first:border-l not-first:pl-3 last:grow-0">
              <dt className="text-[0.875rem]/5 font-medium text-[#615d57]">{name}</dt>
              <dd className={`text-[1.625rem]/7 whitespace-nowrap ${heading}`}>{value}</dd>
            </div>
          ))}
        </dl>
        <button
          type="button"
          {...press}
          className="inline-flex max-w-full items-center justify-center border border-transparent text-center focus-visible:outline-2 focus-visible:outline-offset-2 min-h-12 bg-[#0c0d12] px-4 py-2 text-[1rem]/5 font-medium text-[#f7f5f0] outline-[#0c0d12] transition-[scale,background-color] hover:bg-[#2a2b31] active:bg-[#2a2b31] motion-safe:active:scale-97"
        >
          Give him scratches
        </button>
      </div>
      {announcement}
    </div>
  );
}
