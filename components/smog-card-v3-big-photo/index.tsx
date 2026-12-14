import { Photo } from "../smog-card/photo";
import { useReaction, type ReactionState } from "../smog-card/use-reaction";

const reply = "prrrr";

export default function SmogCardBigPhoto({ state = "default" }: { state?: ReactionState }) {
  const { reacting, press, announcement } = useReaction(reply, state);
  return (
    <div className="flex w-60 max-w-full flex-col items-start gap-4 rounded-3xl border border-[#303030] bg-[#1b1b1b] p-4 font-(family-name:--pg-face-instrument-sans)">
      <Photo
        className={`h-40 w-full rounded-lg transition-[rotate] duration-200 ${reacting ? "motion-safe:rotate-3" : ""}`}
      />
      <div className="flex w-full flex-col gap-1">
        <h3 className="text-[1.375rem]/7 font-medium text-[#ffffff]">Smog</h3>
        <p className="text-[1rem]/6 text-[#ffffffbf]">{reacting ? reply : "funny tuxedo cat"}</p>
      </div>
      <button
        type="button"
        {...press}
        className="inline-flex max-w-full items-center justify-center border border-transparent text-center focus-visible:outline-2 focus-visible:outline-offset-2 rounded-lg bg-[#946632] px-[15px] py-[11px] text-[1rem]/5 font-medium text-[#ffffff] outline-[#ffffff] transition-[scale,background-color] hover:bg-[#8a5f2e] active:bg-[#8a5f2e] motion-safe:active:scale-97"
      >
        give him scratches
      </button>
      {announcement}
    </div>
  );
}
