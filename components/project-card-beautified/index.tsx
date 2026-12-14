import { useState, type CSSProperties } from "react";
import ProjectCard, { popUp, type ProjectCardProps } from "../project-card";
import area from "./area.svg";
import bar from "./bar.svg";
import combo from "./combo.svg";
import pie from "./pie.svg";
import { PromptField } from "./prompt-field";

const charts = [
  { image: pie, place: { left: "calc(50% - 35px)", bottom: 146, width: 72, rotate: "-1.1deg", "--from-y": "30px", "--float": "3.7px", "--pace": "1.1s" } },
  { image: area, place: { left: "calc(50% + 8px)", bottom: 100, width: 71, rotate: "-7deg", "--from-y": "20px", "--float": "6.2px", "--pace": "1.55s" } },
  { image: bar, place: { left: "calc(50% + 33px)", bottom: 138, width: 74, rotate: "-3.9deg", "--from-y": "40px", "--float": "2.8px", "--pace": "1.2s" } },
  { image: combo, place: { left: "calc(50% - 4px)", bottom: 179, width: 52, rotate: "7.4deg", "--from-y": "80px", "--float": "3.1px", "--pace": "0.95s" } },
];

/** Soft blobs that rise from the bottom edge. */
const glow =
  "bg-[radial-gradient(circle_at_20%_112%,#ead4c9e6,transparent_50%),radial-gradient(circle_at_80%_115%,#ffd2a3f2,transparent_50%),radial-gradient(circle_at_50%_106%,#ffb36ae6,transparent_52%),radial-gradient(circle_at_50%_98%,#8e5d4899,transparent_48%)]";

export default function ProjectCardBeautified({ onOpen }: Pick<ProjectCardProps, "onOpen">) {
  const [typing, setTyping] = useState(false);
  return (
    <ProjectCard
      title="Beautified.app"
      description="I created Beautified.app to visualize data and experiment with AI."
      glow={glow}
      picture={<PromptField typing={typing} />}
      onActiveChange={(active) => setTyping(active && !matchMedia("(prefers-reduced-motion: reduce)").matches)}
      onOpen={onOpen}
    >
      {charts.map(({ image, place }) => (
        <img
          key={place.left}
          src={image.src}
          alt=""
          style={place as CSSProperties}
          className={`${popUp} drop-shadow-[0_2px_4px_#0000001a]`}
        />
      ))}
    </ProjectCard>
  );
}
