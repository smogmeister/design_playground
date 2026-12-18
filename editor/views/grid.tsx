import { ClickableCard } from "@astryxdesign/core/ClickableCard";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { useCallback, useState } from "react";
import type { Group, Preview, PreviewSize } from "../../lib/schema";
import { label } from "../controls/label";
import type { EditorProps } from "../editor";
import { PreviewFrame } from "../preview-frame";
import { currentSetup, fullName, gridComponents, nameOf, parentOf, previewState, type EditorState } from "../store";
import { NoComponents } from "./focus";
import { findColumns } from "./grid-columns";

const groups: Group[] = ["atom", "molecule", "organism"];

/** Between the tiles, in pixels. The same as gap={2}. */
const GAP = 8;
/** A tile's title and border, in pixels. */
const TITLE = 38;
/** Keeps a tile's title readable when you zoom out. */
const MIN_WIDTH = 160;
/** For a tile that hasn't loaded yet. */
const unknownSize: PreviewSize = { width: 320, height: 200, currentHeight: 200 };

type Tile = { title: string; preview: Preview };

/** A component and its variations, or every component in a group. A tile opens in Focus. */
export function GridView({ state, dispatch }: EditorProps) {
  const { grid, zoom } = state.workspace;
  const components = Object.keys(state.components);
  const [sizes, setSizes] = useState<Record<string, PreviewSize>>({});
  const [area, setArea] = useState({ width: 0, height: 0 });
  // The outer size, so a scrollbar that comes or goes can't change the columns.
  const watchArea = useCallback((element: HTMLElement | null) => {
    if (!element) return;
    const observer = new ResizeObserver(() => setArea({ width: element.offsetWidth, height: element.offsetHeight }));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  if (components.length === 0) return <NoComponents />;

  const open = ({ preview }: Tile) => {
    dispatch({ type: "show", component: preview.component });
    dispatch({ type: "view", view: "focus" });
  };
  // A variation stands for the component it belongs to, so it shows the same tiles.
  const original = "component" in grid ? (parentOf(state, grid.component) ?? grid.component) : undefined;
  const tiles = findTiles(state).map((tile) => {
    const key = tile.preview.component;
    const { width, height, currentHeight } = sizes[key] ?? unknownSize;
    return { ...tile, key, width: Math.max(MIN_WIDTH, width * zoom), height: height * zoom, minHeight: currentHeight * zoom };
  });
  const columns = findColumns(
    tiles.map(({ width, height }) => ({ width, height: height + TITLE })),
    area,
    GAP,
  );
  const tallest = Math.max(...tiles.map(({ height }) => height));

  // The component and its variations each have their own list, because a variation can change its code.
  const variants = original === undefined ? [] : [...new Set(tiles.flatMap(({ key }) => state.components[key].variants))];
  const shownVariants = new Set(tiles.map(({ preview }) => currentSetup(state, preview)?.variant));

  return (
    <VStack gap={2} className="size-full">
      <HStack gap={2} hAlign="center">
        <Selector
          label="Show in grid"
          isLabelHidden
          size="sm"
          width={200}
          options={[
            ...groups.map((group) => ({ value: `group:${group}`, label: `All ${group}s` })),
            { type: "divider" },
            ...components
              .filter((id) => parentOf(state, id) === undefined)
              .map((id) => ({ value: `component:${id}`, label: nameOf(state, id) })),
          ]}
          value={"group" in grid ? `group:${grid.group}` : `component:${original}`}
          onChange={(value) => {
            const [kind, id] = String(value).split(":");
            dispatch({ type: "grid", target: kind === "group" ? { group: id as Group } : { component: id } });
          }}
        />
        {variants.length > 1 && (
          <Selector
            label="Variant of every tile"
            isLabelHidden
            size="sm"
            width={200}
            placeholder="Variant: Mixed"
            options={variants.map((variant) => ({ value: variant, label: label(variant) }))}
            renderValue={(option) => `Variant: ${option.label}`}
            value={shownVariants.size === 1 ? [...shownVariants][0] : undefined}
            onChange={(variant) => tiles.forEach(({ key }) => dispatch({ type: "variant", variant, component: key }))}
          />
        )}
      </HStack>
      <VStack ref={watchArea} className="min-h-0 flex-1 overflow-auto">
        {tiles.length === 0 && <Text type="supporting" className="m-auto">No components in this group yet.</Text>}
        {/* Growing tiles fill every row, also the last one, and the rows share the height that is left.
            When not everything fits, each row takes as many tiles as it has room for, and the grid scrolls. */}
        <HStack gap={2} wrap="wrap" vAlign="stretch" className="shrink-0 grow content-stretch">
          {tiles.map((tile) => {
            const shown = previewState(state, tile.preview);
            return (
              <ClickableCard
                key={tile.key}
                label={`Open ${tile.title} in Focus`}
                variant="transparent"
                padding={0}
                // The preview covers the card's own hover, so the border shows it.
                className="min-w-0 grow overflow-hidden border border-border transition-[border-color] hover:border-border-strong"
                // 1px less, so rounding can't push the last tile of a row to the next one.
                style={{ flexBasis: columns ? `calc((100% + ${GAP}px) / ${columns} - ${GAP + 1}px)` : tile.width }}
                onClick={() => open(tile)}
              >
                <VStack className="size-full">
                  {/* Only a picture here: clicks, the wheel and the Tab key belong to the tile. */}
                  <VStack inert className="pointer-events-none flex-1" style={{ minHeight: columns ? tallest : tile.minHeight }}>
                    {shown && (
                      <PreviewFrame
                        title={tile.title}
                        state={shown}
                        zoom={zoom}
                        onSize={(size) => setSizes((sizes) => ({ ...sizes, [tile.key]: size }))}
                        loading="lazy"
                      />
                    )}
                  </VStack>
                  <HStack padding={2}>
                    <Text type="supporting">{tile.title}</Text>
                  </HStack>
                </VStack>
              </ClickableCard>
            );
          })}
        </HStack>
      </VStack>
    </VStack>
  );
}

/** Tiles include the selected preview's drafts, so each one shows exactly what opens. */
function findTiles(state: EditorState): Tile[] {
  const { grid, previews, selected } = state.workspace;
  const current = previews[selected];
  return gridComponents(state).map((component, index) => ({
    title: "group" in grid ? fullName(state, component) : index === 0 ? "Original" : nameOf(state, component),
    preview: {
      component,
      state: current.component === component ? current.state : state.components[component].states[0],
      drafts: current.drafts,
    },
  }));
}
