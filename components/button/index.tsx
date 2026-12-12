import type { MouseEventHandler } from "react";

const emphases = {
  primary: { look: "border-transparent bg-primary text-on-primary", hover: "hover:bg-primary/90" },
  outline: { look: "border-muted/75 text-foreground", hover: "hover:bg-foreground/6" },
  ghost: { look: "border-transparent text-foreground", hover: "hover:bg-foreground/6" },
  destructive: { look: "border-muted/75 text-error", hover: "hover:bg-foreground/6" },
};

// Padding is measured from the outer edge, so it gives up 1px to the border.
const sizes = {
  default: "min-h-11 px-[calc(--spacing(4)-1px)] text-base",
  // Looks 36px tall but responds to 44px: the extra area reaches 4px past the border, above and below.
  small:
    "min-h-9 px-[calc(--spacing(3)-1px)] text-sm before:absolute before:-inset-x-px before:-inset-y-[calc(--spacing(1)+1px)]",
};

const radii = { "8px": "rounded-lg", "12px": "rounded-xl", "16px": "rounded-2xl" };
const autoRadii = { default: radii["12px"], small: radii["8px"] };

type ButtonProps = {
  label: string;
  size?: keyof typeof sizes;
  emphasis?: keyof typeof emphases;
  /** "auto" follows the size. */
  radius?: keyof typeof radii | "auto";
  state?: "default" | "disabled" | "loading";
  onClick?: MouseEventHandler<HTMLButtonElement>;
};

export default function Button({
  label,
  size = "default",
  emphasis = "primary",
  radius = "auto",
  state = "default",
  onClick,
}: ButtonProps) {
  const { look, hover } = emphases[emphasis];
  const loading = state === "loading";
  return (
    <button
      type="button"
      disabled={state === "disabled"}
      aria-disabled={loading || undefined}
      aria-busy={loading || undefined}
      onClick={loading ? undefined : onClick}
      className={[
        "relative inline-flex max-w-full items-center justify-center border py-[calc(--spacing(2)-1px)] text-center font-body font-medium",
        "outline-foreground transition-[scale,background-color] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50",
        sizes[size],
        radius === "auto" ? autoRadii[size] : radii[radius],
        look,
        state === "default" ? `${hover} motion-safe:active:scale-97` : "",
      ].join(" ")}
    >
      {/* Hidden with opacity, so the button keeps its width and screen readers still read the label. */}
      <span className={`min-w-0 wrap-break-word transition-opacity ${loading ? "opacity-0" : ""}`}>{label}</span>
      {loading && <Spinner size={size} />}
    </button>
  );
}

function Spinner({ size }: { size: keyof typeof sizes }) {
  return (
    <span aria-hidden="true" className="absolute inset-0 grid place-items-center transition-opacity starting:opacity-0">
      <svg
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        className={`animate-spin [animation-duration:700ms] ${size === "small" ? "size-4" : "size-5"}`}
      >
        <circle cx="10" cy="10" r="8" className="opacity-25" />
        <path d="M10 2a8 8 0 0 1 8 8" />
      </svg>
    </span>
  );
}
