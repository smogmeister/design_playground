import { ClickableCard } from "@astryxdesign/core/ClickableCard";
import { Grid } from "@astryxdesign/core/Grid";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { draftKey, type Group, type Preview } from "../../lib/schema";
import { label } from "../controls/label";
import type { EditorProps } from "../editor";
import { PreviewFrame } from "../preview-frame";
import { currentSetup, previewState, type EditorState } from "../store";
import { NoComponents } from "./focus";

const groups: Group[] = ["atom", "molecule", "organism"];

type Tile = { title: string; preview: Preview; variant?: string };

/** Every variant and look of a component, or every component in a group. A tile opens in Focus. */
export function GridView({ state, dispatch }: EditorProps) {
  const { grid, zoom } = state.workspace;
  const components = Object.entries(state.components);
  if (components.length === 0) return <NoComponents />;

  const open = ({ preview, variant }: Tile) => {
    dispatch({ type: "show", component: preview.component, look: preview.look });
    if (variant !== undefined) dispatch({ type: "variant", variant });
    dispatch({ type: "view", view: "focus" });
  };
  const tiles = findTiles(state);

  return (
    <VStack gap={2} className="size-full">
      <HStack hAlign="center">
        <Selector
          label="Show in grid"
          isLabelHidden
          size="sm"
          width={200}
          options={[
            ...groups.map((group) => ({ value: `group:${group}`, label: `All ${group}s` })),
            { type: "divider" },
            ...components.map(([id, { name }]) => ({ value: `component:${id}`, label: name })),
          ]}
          value={"group" in grid ? `group:${grid.group}` : `component:${grid.component}`}
          onChange={(value) => {
            const [kind, id] = String(value).split(":");
            dispatch({ type: "grid", target: kind === "group" ? { group: id as Group } : { component: id } });
          }}
        />
      </HStack>
      <VStack className="min-h-0 flex-1 overflow-auto">
        {tiles.length === 0 && <Text type="supporting" className="m-auto">No components in this group yet.</Text>}
        <Grid columns={{ minWidth: 280 }} gap={2} rowHeight={320}>
          {tiles.map((tile) => {
            const shown = previewState(state, tile.preview);
            return (
              <ClickableCard
                key={`${draftKey(tile.preview.component, tile.preview.look)}:${tile.variant}`}
                label={`Open ${tile.title} in Focus`}
                variant="transparent"
                padding={0}
                height="100%"
                className="overflow-hidden border border-border"
                onClick={() => open(tile)}
              >
                <VStack className="size-full">
                  {/* Only a picture here: clicks, the wheel and the Tab key belong to the tile. */}
                  <VStack inert className="pointer-events-none min-h-0 flex-1">
                    {shown && <PreviewFrame title={tile.title} state={shown} zoom={zoom} loading="lazy" />}
                  </VStack>
                  <HStack padding={2}>
                    <Text type="supporting">{tile.title}</Text>
                  </HStack>
                </VStack>
              </ClickableCard>
            );
          })}
        </Grid>
      </VStack>
    </VStack>
  );
}

/** Tiles include the selected preview's drafts, so each one shows exactly what opens. */
function findTiles(state: EditorState): Tile[] {
  const { grid, previews, selected } = state.workspace;
  const current = previews[selected];
  const tile = (component: string, look: string | null): Preview => ({
    component,
    look,
    state: current.component === component ? current.state : state.components[component].states[0],
    drafts: current.drafts,
  });

  if ("group" in grid) {
    return Object.entries(state.components)
      .filter(([, { group }]) => group === grid.group)
      .map(([id, { name }]) => ({ title: name, preview: tile(id, null) }));
  }

  const { component } = grid;
  const base = tile(component, null);
  const setup = currentSetup(state, base);
  if (!setup) return [];
  return [
    ...state.components[component].variants.map((variant) => ({
      title: label(variant),
      variant,
      preview: { ...base, drafts: { ...base.drafts, [component]: { ...setup, variant } } },
    })),
    ...Object.entries(state.looks[component] ?? {}).map(([look, { name }]) => ({
      title: name,
      preview: tile(component, look),
    })),
  ];
}
