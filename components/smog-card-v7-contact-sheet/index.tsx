import { Photo } from "../smog-card/photo";
import { useReaction, type ReactionState } from "../smog-card/use-reaction";

const reply = "Prrrr. That’s my good side.";

/** In reading order. `x` and `y` are the middle of the close-up, as a share of the square portrait. */
const works = [
  { title: "The ear", x: 0.176, y: 0.146, color: "bg-[#ff8257]" },
  { title: "The glare", x: 0.655, y: 0.505, color: "bg-[#ffd94f]" },
  { title: "The snoot", x: 0.523, y: 0.673, color: "bg-[#86d4ff]" },
  { title: "The whiskers", x: 0.77, y: 0.71, color: "bg-[#7fe0b4]" },
];

/** Every tile holds the whole portrait, two tiles wide, and shows its own quarter. This moves its close-up there instead. */
function placeClosely({ x, y }: { x: number; y: number }, index: number) {
  const column = index % 2;
  const row = Math.floor(index / 2);
  // The middle of a quarter: the portrait is two tiles of 160px with a gap of 8px.
  const middle = (position: number) => (position * 168 + 80) / 328;
  return {
    left: `calc(${column} * (-100% - 8px))`,
    top: `calc(${row} * (-100% - 8px))`,
    transformOrigin: `${x * 100}% ${y * 100}%`,
    "--close-up": `${(middle(column) - x) * 100}% ${(middle(row) - y) * 100}%`,
  };
}

export default function SmogCardContactSheet({ state = "default" }: { state?: ReactionState }) {
  const { reacting, press, announcement } = useReaction(reply, state);
  return (
    <div className="@container flex w-90 max-w-full flex-col gap-4 rounded-[1.75rem] bg-[#ffb8cd] p-4 font-(family-name:--pg-face-gabarito) text-[#4a0820] outline-1 -outline-offset-1 outline-transparent">
      <h3 className="pl-1 font-(family-name:--pg-face-bagel-fat-one) pt-1 text-[min(6rem,30cqw)]/none font-normal tracking-[-0.03em]">
        Smog
      </h3>
      <ul aria-label="Four close-ups of a black and white cat" className="grid grid-cols-2 gap-2">
        {works.map((work, index) => (
          <li key={work.title} className={`relative isolate aspect-square overflow-hidden rounded-xl ${work.color}`}>
            <Photo
              alt=""
              style={placeClosely(work, index)}
              className={`absolute aspect-square w-[calc(200%+8px)] max-w-none object-[50%_61.6%] brightness-115 contrast-115 mix-blend-multiply transition-[translate,scale] duration-300 [translate:var(--close-up)] scale-220 ${reacting ? "motion-safe:[translate:0_0] motion-safe:scale-100" : ""}`}
            />
            <span
              className={`absolute bottom-[8px] left-[8px] rounded-md bg-[#ffb8cd] px-[8px] py-0.5 text-[min(0.875rem,8cqw)]/5 font-medium transition-[opacity] duration-200 ${reacting ? "motion-safe:opacity-0" : ""}`}
            >
              {work.title}
            </span>
          </li>
        ))}
      </ul>
      <p className="min-h-12 px-1 text-[1.25rem]/6 font-medium text-balance">{reacting ? reply : "Cat model. Four works, all of them me."}</p>
      <button
        type="button"
        {...press}
        className="inline-flex min-h-12 items-center justify-center rounded-xl border border-transparent bg-[#4a0820] px-4 py-2 text-center text-[1.125rem]/6 font-semibold text-[#ffe6ee] outline-[#4a0820] transition-[scale,background-color] hover:bg-[#6b1233] focus-visible:outline-2 focus-visible:outline-offset-2 active:bg-[#6b1233] motion-safe:active:scale-97"
      >
        Give him scratches
      </button>
      {announcement}
    </div>
  );
}
