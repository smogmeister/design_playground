import type { CSSProperties } from "react";
import ProjectCard, { popUp, type ProjectCardProps } from "../project-card";
import bearing from "./bearing.webp";

const chips = [
  {
    label: "Search",
    icon: (
      <>
        <path d="m21 21-4.34-4.34" />
        <circle cx="11" cy="11" r="8" />
      </>
    ),
    place: { left: "20%", bottom: 151, rotate: "1.4deg", "--from-x": "30cqw", "--from-y": "35px", "--float": "2.8px", "--pace": "1.05s" },
  },
  {
    label: "Configure",
    icon: (
      <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.106-3.105c.32-.322.863-.22.983.218a6 6 0 0 1-8.259 7.057l-7.91 7.91a1 1 0 0 1-2.999-3l7.91-7.91a6 6 0 0 1 7.057-8.259c.438.12.54.662.219.984z" />
    ),
    place: { left: "40%", bottom: 136, rotate: "-4.2deg", "--from-x": "10cqw", "--from-y": "25px", "--float": "4.5px", "--pace": "1.5s" },
  },
  {
    label: "Compare",
    icon: (
      <>
        <circle cx="18" cy="18" r="3" />
        <circle cx="6" cy="6" r="3" />
        <path d="M13 6h3a2 2 0 0 1 2 2v7" />
        <path d="M11 18H8a2 2 0 0 1-2-2V9" />
      </>
    ),
    place: { left: "60%", bottom: 122, rotate: "1.9deg", "--from-x": "-10cqw", "--from-y": "35px", "--float": "2.1px", "--pace": "1.4s" },
  },
  {
    label: "Buy",
    icon: (
      <>
        <circle cx="8" cy="21" r="1" />
        <circle cx="19" cy="21" r="1" />
        <path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" />
      </>
    ),
    place: { left: "80%", bottom: 128, rotate: "-2deg", "--from-x": "-30cqw", "--from-y": "15px", "--float": "2.3px", "--pace": "0.98s" },
  },
];

/** Soft blobs that rise from the bottom edge. */
const glow =
  "bg-[radial-gradient(circle_at_15%_112%,#52734dd9,transparent_50%),radial-gradient(circle_at_85%_115%,#91c788e6,transparent_50%),radial-gradient(circle_at_50%_106%,#ddffbcd9,transparent_52%),radial-gradient(circle_at_50%_98%,#feffde8c,transparent_48%)]";

export default function ProjectCardSchaeffler({ onOpen }: Pick<ProjectCardProps, "onOpen">) {
  return (
    <ProjectCard
      title="Schaeffler medias"
      description="Owning the design of the entire Schaeffler B2B eCom platform."
      glow={glow}
      picture={<img src={bearing.src} alt="" className="size-full object-contain" />}
      onOpen={onOpen}
    >
      {chips.map(({ label, icon, place }) => (
        <span
          key={label}
          style={place as CSSProperties}
          className={`${popUp} flex -translate-x-1/2 items-center gap-1.5 rounded-md bg-[#e7efe6bf] px-4 py-2 font-body text-[0.75rem]/none font-medium whitespace-nowrap text-[#003513] shadow-[0_1px_3px_#0000001a] backdrop-blur-sm motion-safe:translate-x-[calc(-50%+var(--idle)*var(--from-x))]`}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="size-3.5"
          >
            {icon}
          </svg>
          {label}
        </span>
      ))}
    </ProjectCard>
  );
}
