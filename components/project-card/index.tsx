import type { MouseEventHandler, ReactNode } from "react";
import "./float.css";

/**
 * `--idle` is 1 until someone points at the card or reaches it by keyboard, and everything that appears is
 * calculated from it. It stays 0 on touch screens, which can't hover, so nothing is hidden there.
 */
const idle = "[--idle:0] [@media(hover:hover)]:[--idle:1] hover:[--idle:0] has-focus-visible:[--idle:0]";

/** Comes up from the picture and keeps floating. `--from-x` and `--from-y` say where it starts. */
export const popUp =
  "absolute opacity-[calc(1-var(--idle))] blur-[calc(var(--idle)*8px)] transition-[translate,scale,opacity,filter] duration-300 " +
  "motion-safe:scale-[calc(1-var(--idle)*0.7)] motion-safe:translate-y-[calc(var(--idle)*var(--from-y))] " +
  "motion-safe:group-hover:animate-[project-card-float_var(--pace)_ease-in-out_infinite_alternate] " +
  "motion-safe:group-has-focus-visible:animate-[project-card-float_var(--pace)_ease-in-out_infinite_alternate]";

const grain = `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`;

export type ProjectCardProps = {
  title: string;
  description: string;
  /** A background class for the colour that rises from the bottom edge. */
  glow?: string;
  picture?: ReactNode;
  /** What pops up around the picture. Give each part the `popUp` classes. */
  children?: ReactNode;
  onOpen?: MouseEventHandler<HTMLButtonElement>;
  /** Whether someone points at the card or has focus on it. */
  onActiveChange?: (active: boolean) => void;
};

export default function ProjectCard({
  title,
  description,
  glow = "bg-linear-to-t from-border to-transparent to-70%",
  // An empty panel where a project puts its picture.
  picture = <div className="mx-auto h-36 w-[92%] rounded-2xl bg-surface" />,
  children,
  onOpen,
  onActiveChange,
}: ProjectCardProps) {
  return (
    <article
      onPointerEnter={() => onActiveChange?.(true)}
      onPointerLeave={() => onActiveChange?.(false)}
      onFocus={() => onActiveChange?.(true)}
      onBlur={() => onActiveChange?.(false)}
      className={`group w-98 max-w-full rounded-4xl border border-border/50 p-px outline-foreground has-focus-visible:outline-2 has-focus-visible:outline-offset-2 ${idle}`}
    >
      <div className="relative isolate min-h-90 overflow-hidden rounded-[1.875rem] border border-border/50 bg-background p-8">
        {/* Ends just inside the frame, so no colour shows through at its rounded edge. */}
        <div aria-hidden="true" className="absolute inset-1 -z-10 overflow-hidden rounded-[1.625rem] bg-background *:absolute *:inset-0">
          <div className={`${glow} bg-size-[140%_115%] bg-bottom bg-no-repeat`} />
          {/* Tones the glow down. */}
          <div className="bg-background/25 mask-t-from-35% mask-t-to-60%" />
          <div className="bg-size-[200px_200px] opacity-50 mix-blend-overlay mask-t-from-50% mask-t-to-85%" style={{ backgroundImage: grain }} />
        </div>
        <div aria-hidden="true" className="absolute inset-0 -z-10 rounded-[inherit] inset-ring-12 inset-ring-surface" />

        <div className="flex flex-col gap-4">
          <h3 className="font-heading text-xl font-title text-balance text-foreground">
            {/* Its click area covers the whole card, which also gets the focus ring. */}
            <button
              type="button"
              onClick={onOpen}
              className="cursor-pointer text-left outline-hidden after:absolute after:inset-0 after:z-10"
            >
              {title}
            </button>
          </h3>
          <p className="font-body text-base text-pretty text-muted opacity-[calc(1-var(--idle))] blur-[calc(var(--idle)*2px)] transition-[translate,opacity,filter] duration-300 motion-safe:translate-y-[calc(var(--idle)*-4px)]">
            {description}
          </p>
        </div>

        <div aria-hidden="true" className="pointer-events-none absolute inset-x-4 bottom-0 h-45 @container">
          {/* Makes room by sinking a little while the rest pops up. */}
          <div className="size-full transition-[translate] duration-300 motion-safe:translate-y-[calc((1-var(--idle))*8px)]">
            {picture}
          </div>
          {children}
        </div>
      </div>
    </article>
  );
}
