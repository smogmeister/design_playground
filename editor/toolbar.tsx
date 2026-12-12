import { Card } from "@astryxdesign/core/Card";
import {
  DropdownMenu,
  DropdownMenuDivider,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from "@astryxdesign/core/DropdownMenu";
import { Icon } from "@astryxdesign/core/Icon";
import { IconButton } from "@astryxdesign/core/IconButton";
import { HStack } from "@astryxdesign/core/Layout";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Selector } from "@astryxdesign/core/Selector";
import { VisuallyHidden } from "@astryxdesign/core/VisuallyHidden";
import { own, type Workspace } from "../lib/schema";
import type { EditorProps } from "./editor";
import { MoonIcon, SunIcon, SystemIcon } from "./icons";

const zoomSteps = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2];

const modes = {
  light: { name: "Light", icon: SunIcon, next: "dark" },
  dark: { name: "Dark", icon: MoonIcon, next: "system" },
  system: { name: "System", icon: SystemIcon, next: "light" },
} as const;

export function Toolbar({ state, dispatch, onOpenStyles }: EditorProps & { onOpenStyles: () => void }) {
  const { view, activeStyle, mode, width, zoom } = state.workspace;
  // The file may hold a zoom between the steps.
  const zooms = [...new Set([...zoomSteps, zoom])].sort((a, b) => a - b);
  const styleName = own(state.styles, activeStyle)?.name ?? "No style";
  const { name: modeName, icon, next } = modes[mode];
  const modeLabel = `Mode: ${modeName}. Switch to ${modes[next].name.toLowerCase()}`;

  return (
    <Card padding={2} elevation="low">
      <VisuallyHidden as="h1">Design Playground</VisuallyHidden>
      <HStack gap={3} vAlign="center" hAlign="between" wrap="wrap">
        <SegmentedControl
          label="View"
          value={view}
          onChange={(view) => dispatch({ type: "view", view: view as Workspace["view"] })}
        >
          <SegmentedControlItem value="focus" label="Focus" />
          <SegmentedControlItem value="compare" label="Compare" />
          <SegmentedControlItem value="grid" label="Grid" />
        </SegmentedControl>
        <HStack gap={2} vAlign="center" wrap="wrap">
          <SegmentedControl
            label="Preview width"
            value={width}
            onChange={(width) => dispatch({ type: "width", width: width as Workspace["width"] })}
          >
            <SegmentedControlItem value="phone" label="Phone" />
            <SegmentedControlItem value="tablet" label="Tablet" />
            <SegmentedControlItem value="full" label="Full" />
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
        <HStack gap={2} vAlign="center" wrap="wrap">
          <DropdownMenu button={{ label: `Active style: ${styleName}`, children: styleName }} alignment="end" menuWidth={200}>
            <DropdownMenuRadioGroup
              label="Active style"
              value={activeStyle}
              onChange={(style) => dispatch({ type: "activeStyle", style })}
            >
              {Object.entries(state.styles).map(([id, style]) => (
                <DropdownMenuRadioItem key={id} value={id} label={style.name} />
              ))}
            </DropdownMenuRadioGroup>
            <DropdownMenuDivider />
            <DropdownMenuItem label="Edit styles…" onClick={onOpenStyles} />
          </DropdownMenu>
          <IconButton
            label={modeLabel}
            tooltip={modeLabel}
            icon={<Icon icon={icon} />}
            onClick={() => dispatch({ type: "mode", mode: next })}
          />
        </HStack>
      </HStack>
    </Card>
  );
}
