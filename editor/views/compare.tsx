import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Grid } from "@astryxdesign/core/Grid";
import { Icon } from "@astryxdesign/core/Icon";
import { IconButton } from "@astryxdesign/core/IconButton";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { label } from "../controls/label";
import type { EditorProps } from "../editor";
import { PreviewFrame } from "../preview-frame";
import { fullName, previewState } from "../store";
import { NoComponents } from "./focus";

const entrance =
  "motion-safe:transition-[scale,opacity] motion-safe:duration-(--duration-fast-max) starting:scale-95 starting:opacity-0";
/** Quicker than the entrance. The fade stays with reduced motion, only the scale goes. */
const exit = "transition-[scale,opacity] duration-(--duration-fast) opacity-0 motion-safe:scale-95";
/** In milliseconds. A little longer than the exit. */
const LEAVE = 150;

/** A preview's border, in pixels, on both sides. */
const BORDER = 4;
/** Room for a preview, in pixels, also when its component is small. */
const MIN_HEIGHT = 240;

/** All previews side by side, or below each other when they need the width. Focus opens the selected one, with its controls. */
export function CompareView({ state, dispatch }: EditorProps) {
  const [removing, setRemoving] = useState<number | null>(null);
  // Fading out. The others can't be removed meanwhile, because their numbers are about to change.
  const [leaving, setLeaving] = useState<number | null>(null);
  // What each preview needs, and for which content. While the content is the same the width only grows: a
  // component that needs less once it has more would otherwise keep switching between one and two columns.
  const [sizes, setSizes] = useState<Record<number, { content: string; width: number; height: number }>>({});
  const addButton = useRef<HTMLButtonElement>(null);
  // A preview's own id, so removing one keeps the cards after it, and their frames, instead of handing its card to the next.
  const ids = useRef<number[]>([]);
  const nextId = useRef(0);
  // Only previews you add come in with motion, not the ones that are here when the view opens.
  const [firstNew, setFirstNew] = useState(Infinity);
  const { previews, selected, zoom } = state.workspace;
  while (ids.current.length < previews.length) ids.current.push(nextId.current++);
  ids.current.length = previews.length; // fewer, when the workspace was changed outside this window
  const choices = Object.keys(state.components)
    .map((value) => ({ value, label: fullName(state, value) }))
    .sort((a, b) => a.label.localeCompare(b.label, "en"));
  if (choices.length === 0) return <NoComponents />;

  const remove = (preview: number) => {
    // At once, so the dialog has closed and given back the focus before it moves.
    flushSync(() => {
      setRemoving(null);
      setLeaving(preview);
    });
    addButton.current?.focus(); // the button that was clicked is going
    setTimeout(() => {
      setLeaving(null);
      setFirstNew(Infinity);
      ids.current.splice(preview, 1);
      dispatch({ type: "removePreview", preview });
    }, LEAVE);
  };
  // An organism is a page section, so it always gets the full width.
  const hasOrganism = previews.some(({ component }) => state.components[component]?.group === "organism");
  const widest = Math.max(...ids.current.map((id) => (sizes[id]?.width ?? 0) * zoom + BORDER));

  return (
    <VStack gap={2} className="size-full">
      <HStack gap={2} hAlign="center">
        <Button
          ref={addButton}
          label="Add preview"
          size="sm"
          onClick={() => {
            setFirstNew(previews.length);
            dispatch({ type: "addPreview" });
          }}
        />
      </HStack>
      <VStack className="min-h-0 flex-1 overflow-auto">
        <Grid
          columns={hasOrganism ? 1 : { minWidth: Math.max(280, widest), max: 2 }}
          gap={2}
          className="min-h-full auto-rows-auto"
        >
          {previews.map((preview, index) => {
            const shown = previewState(state, preview);
            const isSelected = index === selected;
            const select = () => dispatch({ type: "select", preview: index });
            const content = JSON.stringify([zoom, shown]);
            const variants = shown ? state.components[shown.component].variants : [];
            // Tells previews of the same component apart.
            const variant = shown && variants.length > 1 ? label(shown.variant) : undefined;
            const name = `Preview ${index + 1}`;
            const id = ids.current[index];
            return (
              <Card
                key={id}
                role="group"
                aria-label={variant ? `${name}, ${variant}` : name}
                aria-current={isSelected || undefined}
                variant="transparent"
                padding={0}
                // Not overflow-hidden: the row would then ignore how tall the preview is.
                inert={index === leaving}
                className={`overflow-clip border-2 ${isSelected ? "border-accent" : "border-border"} ${
                  index === leaving ? exit : index >= firstNew ? entrance : ""
                }`}
                onPointerDown={select}
                onFocus={select}
              >
                <VStack className="size-full">
                  <HStack gap={2} padding={2} vAlign="center" wrap="wrap">
                    <Selector
                      label={`Component in preview ${index + 1}`}
                      isLabelHidden
                      size="sm"
                      options={choices}
                      value={preview.component}
                      onChange={(value) => {
                        select();
                        dispatch({ type: "show", component: String(value) });
                      }}
                    />
                    {shown && variants.length > 1 && (
                      <Selector
                        label={`Variant in preview ${index + 1}`}
                        isLabelHidden
                        size="sm"
                        options={variants.map((variant) => ({ value: variant, label: label(variant) }))}
                        value={shown.variant}
                        onChange={(variant) => {
                          select();
                          dispatch({ type: "variant", variant: String(variant) });
                        }}
                      />
                    )}
                    <HStack gap={2} vAlign="center" className="ms-auto">
                      {isSelected && <Text type="supporting">Selected</Text>}
                      {previews.length > 2 && (
                        <IconButton
                          label={`Remove preview ${index + 1}`}
                          tooltip="Remove"
                          size="sm"
                          variant="ghost"
                          icon={<Icon icon="close" />}
                          // A preview also keeps drafts of components it showed earlier.
                          onClick={() => {
                            if (leaving !== null) return;
                            if (Object.keys(preview.drafts).length > 0) setRemoving(index);
                            else remove(index);
                          }}
                        />
                      )}
                    </HStack>
                  </HStack>
                  <VStack className="flex-1" style={{ minHeight: Math.max(MIN_HEIGHT, (sizes[id]?.height ?? 0) * zoom) }}>
                    {shown && (
                      <PreviewFrame
                        title={`${name}: ${fullName(state, shown.component)}`}
                        state={shown}
                        zoom={zoom}
                        onSelect={select}
                        onSize={({ width, currentHeight: height }) =>
                          setSizes((sizes) => {
                            const known = sizes[id]?.content === content ? sizes[id].width : 0;
                            return { ...sizes, [id]: { content, width: Math.max(known, width), height } };
                          })
                        }
                      />
                    )}
                  </VStack>
                </VStack>
              </Card>
            );
          })}
        </Grid>
      </VStack>
      <AlertDialog
        isOpen={removing !== null}
        onOpenChange={() => setRemoving(null)}
        title="Remove this preview?"
        description="It has settings you changed. You can't get those back."
        actionLabel="Remove preview"
        onAction={() => removing !== null && remove(removing)}
      />
    </VStack>
  );
}
