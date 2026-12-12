import { Button } from "@astryxdesign/core/Button";
import { HStack, LayoutHeader } from "@astryxdesign/core/Layout";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Selector } from "@astryxdesign/core/Selector";
import { VisuallyHidden } from "@astryxdesign/core/VisuallyHidden";
import type { Mode, Workspace } from "../lib/schema";
import type { EditorProps } from "./editor";

const zoomSteps = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2];

export function Toolbar({ state, dispatch, onOpenStyles }: EditorProps & { onOpenStyles: () => void }) {
  const { view, activeStyle, mode, width, zoom } = state.workspace;
  // The file may hold a zoom between the steps.
  const zooms = [...new Set([...zoomSteps, zoom])].sort((a, b) => a - b);

  return (
    <LayoutHeader hasDivider padding={2}>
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
          <Selector
            label="Active style"
            isLabelHidden
            width={176}
            value={activeStyle}
            options={Object.entries(state.styles).map(([value, style]) => ({ value, label: style.name }))}
            onChange={(style) => style !== null && dispatch({ type: "activeStyle", style })}
          />
          <Button label="Edit styles" onClick={onOpenStyles} />
          <SegmentedControl label="Mode" value={mode} onChange={(mode) => dispatch({ type: "mode", mode: mode as Mode })}>
            <SegmentedControlItem value="light" label="Light" />
            <SegmentedControlItem value="dark" label="Dark" />
          </SegmentedControl>
        </HStack>
      </HStack>
    </LayoutHeader>
  );
}
