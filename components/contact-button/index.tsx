import type { ReactNode } from "react";

const contacts = {
  linkedin: {
    label: "LinkedIn",
    hoverLabel: "Let’s connect!",
    href: "https://www.linkedin.com/in/your-name/",
    icon: (
      <>
        <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
        <rect x="2" y="9" width="4" height="12" />
        <circle cx="4" cy="4" r="2" />
      </>
    ),
  },
  email: {
    label: "Email",
    hoverLabel: "Let’s talk!",
    href: "mailto:you@example.com",
    icon: (
      <>
        <path d="m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7" />
        <rect x="2" y="4" width="20" height="16" rx="2" />
      </>
    ),
  },
} satisfies Record<string, { label: string; hoverLabel: string; href: string; icon: ReactNode }>;

/** They appear one after the other, from the inside out, and leave together. */
const rings = [
  "-inset-1.25 group-hover:opacity-75 group-hover:delay-150",
  "-inset-2.25 group-hover:opacity-50 group-hover:delay-200",
  "-inset-3.25 group-hover:opacity-25 group-hover:delay-250",
];

export default function ContactButton({ variant = "linkedin" }: { variant?: keyof typeof contacts }) {
  const { label, hoverLabel, href, icon } = contacts[variant];
  return (
    <a
      href={href}
      className="group relative inline-flex min-h-10 items-center gap-2 rounded-full border border-muted/75 pr-4 font-body text-sm font-medium text-foreground outline-foreground transition-[scale] before:absolute before:-inset-x-px before:-inset-y-0.75 focus-visible:outline-2 focus-visible:outline-offset-2 motion-safe:active:scale-97"
    >
      {/* A circle behind the icon that opens up to fill the whole button. */}
      <span
        aria-hidden="true"
        className="absolute -inset-px rounded-full bg-accent/20 transition-[clip-path] duration-300 [clip-path:inset(0_calc(100%_-_2.5rem)_0_0_round_9999px)] group-hover:[clip-path:inset(0_0%_0_0_round_9999px)] motion-reduce:transition-none"
      />
      {rings.map((ring) => (
        <span
          key={ring}
          aria-hidden="true"
          className={`pointer-events-none absolute rounded-full border border-border opacity-0 transition-[opacity] ${ring}`}
        />
      ))}
      <span className="relative -ml-px grid w-10 shrink-0 place-items-center">
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="size-4"
        >
          {icon}
        </svg>
      </span>
      {/* Both texts share one cell, so the button is as wide as the longer one and never changes size. */}
      <span className="relative grid grow place-items-center *:col-start-1 *:row-start-1 *:whitespace-nowrap *:transition-[clip-path] *:duration-200 motion-reduce:*:transition-none">
        <span className="[clip-path:inset(0_0%_0_0%)] group-hover:[clip-path:inset(0_0%_0_100%)]">{label}</span>
        <span aria-hidden="true" className="[clip-path:inset(0_100%_0_0%)] group-hover:[clip-path:inset(0_0%_0_0%)]">
          {hoverLabel}
        </span>
      </span>
    </a>
  );
}
