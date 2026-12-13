import { useId } from "react";
import type { ColorToken, Mode, Style } from "../lib/schema";

/** The colours that tell styles apart, from the page to the main button. */
const tokens: ColorToken[] = ["background", "surface", "muted", "accent", "primary"];
const SIZE = 16;
const STEP = 10;

/** A small preview of a style, for next to its name. */
export function StyleDots({ style, mode }: { style: Style; mode: Mode }) {
  const mask = useId();
  const width = SIZE + STEP * (tokens.length - 1);
  return (
    <svg aria-hidden width={width} height={SIZE} className="shrink-0">
      {/* Cuts the next dot and a gap out of each one. The gap is see-through, so it fits any background. */}
      <mask id={mask} maskUnits="userSpaceOnUse" x={0} y={0} width={SIZE} height={SIZE}>
        <rect width={SIZE} height={SIZE} fill="white" />
        <circle cx={SIZE / 2 + STEP} cy={SIZE / 2} r={SIZE / 2 + 1.5} fill="black" />
      </mask>
      {tokens.map((token, index) => (
        <g key={token} transform={`translate(${index * STEP} 0)`}>
          <circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={SIZE / 2 - 0.5}
            fill={style.colors[token][mode]}
            stroke="currentColor"
            strokeOpacity={0.3}
            mask={index < tokens.length - 1 ? `url(#${mask})` : undefined}
          />
        </g>
      ))}
    </svg>
  );
}
