import { Card } from "@astryxdesign/core/Card";
import { Icon } from "@astryxdesign/core/Icon";
import { IconButton } from "@astryxdesign/core/IconButton";
import { HStack } from "@astryxdesign/core/Layout";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Selector } from "@astryxdesign/core/Selector";
import { VisuallyHidden } from "@astryxdesign/core/VisuallyHidden";
import type { Ref } from "react";
import { own, type Workspace } from "../lib/schema";
import type { EditorProps } from "./editor";
import { MoonIcon, SunIcon, SystemIcon } from "./icons";
import { currentMode } from "./store";
import { StyleDots } from "./style-dots";

const zoomSteps = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2];
// The colon keeps it apart from every style id.
const EDIT_STYLES = "edit:styles";

const modes = {
  light: { name: "Light", icon: SunIcon, next: "dark" },
  dark: { name: "Dark", icon: MoonIcon, next: "system" },
  system: { name: "System", icon: SystemIcon, next: "light" },
} as const;

/** All three lie on top of each other. The next one waits a quarter turn back, so each switch turns it in. */
function ModeIcon({ mode }: { mode: Workspace["mode"] }) {
  return (
    <HStack as="span" className="grid *:col-start-1 *:row-start-1">
      {Object.entries(modes).map(([id, { icon }]) => (
        <Icon
          key={id}
          icon={icon}
          data-keeps-motion=""
          className={`motion-safe:transition-[rotate,opacity] motion-safe:duration-(--duration-medium-min) ${
            id === mode ? "" : id === modes[mode].next ? "-rotate-90 opacity-0" : "rotate-90 opacity-0"
          }`}
        />
      ))}
    </HStack>
  );
}

type Props = EditorProps & {
  onOpenStyles: () => void;
  styleButton: Ref<HTMLButtonElement>;
  className?: string;
};

export function Toolbar({ state, dispatch, onOpenStyles, styleButton, className }: Props) {
  const { view, activeStyle, mode, zoom } = state.workspace;
  // The file may hold a zoom between the steps.
  const zooms = [...new Set([...zoomSteps, zoom])].sort((a, b) => a - b);
  const { name: modeName, next } = modes[mode];
  const modeLabel = `Mode: ${modeName}. Switch to ${modes[next].name.toLowerCase()}`;

  return (
    <Card padding={2} elevation="med" className={className}>
      <VisuallyHidden as="h1">Design Playground</VisuallyHidden>
      <HStack gap={3} vAlign="center" hAlign="between" wrap="wrap">
        {/* The start is left free for the Hide UI button, which editor.tsx puts on top. */}
        <HStack vAlign="center" className="ps-22">
          <IconButton
            label={modeLabel}
            tooltip={modeLabel}
            icon={<ModeIcon mode={mode} />}
            onClick={() => dispatch({ type: "mode", mode: next })}
          />
        </HStack>
        <HStack gap={2} vAlign="center" wrap="wrap">
          <SegmentedControl
            label="View"
            value={view}
            onChange={(view) => dispatch({ type: "view", view: view as Workspace["view"] })}
          >
            <SegmentedControlItem value="focus" label="Focus" />
            <SegmentedControlItem value="compare" label="Compare" />
            <SegmentedControlItem value="grid" label="Grid" />
          </SegmentedControl>
          <Selector
            label="Zoom"
            isLabelHidden
            width={96}
            value={String(zoom)}
            options={zooms.map((zoom) => ({ value: String(zoom), label: `${Math.round(zoom * 100)}%` }))}
            onChange={(zoom) => dispatch({ type: "zoom", zoom: Number(zoom) })}
          />
        </HStack>
        <Selector
          ref={styleButton}
          label="Active style"
          isLabelHidden
          width={208}
          placeholder="No style"
          value={own(state.styles, activeStyle) && activeStyle}
          options={[
            ...Object.entries(state.styles).map(([id, style]) => ({
              value: id,
              label: style.name,
              icon: <StyleDots style={style} mode={currentMode(state)} />,
            })),
            { type: "divider" },
            { value: EDIT_STYLES, label: "Edit styles…" },
          ]}
          onChange={(style) => (style === EDIT_STYLES ? onOpenStyles() : dispatch({ type: "activeStyle", style }))}
        />
      </HStack>
    </Card>
  );
}
