import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Grid } from "@astryxdesign/core/Grid";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { useState } from "react";
import { draftKey } from "../../lib/schema";
import type { EditorProps } from "../editor";
import { PreviewFrame } from "../preview-frame";
import { previewState } from "../store";
import { NoComponents } from "./focus";

/** All previews side by side. Controls change the selected one. */
export function CompareView({ state, dispatch }: EditorProps) {
  const [isRemoving, setIsRemoving] = useState(false);
  const { previews, selected, zoom } = state.workspace;
  const choices = Object.entries(state.components).flatMap(([component, { name }]) => [
    { value: draftKey(component, null), label: name, component, look: null },
    ...Object.entries(state.looks[component] ?? {}).map(([look, saved]) => ({
      value: draftKey(component, look),
      label: `${name}: ${saved.name}`,
      component,
      look,
    })),
  ]);
  if (choices.length === 0) return <NoComponents />;

  const remove = () => {
    setIsRemoving(false);
    dispatch({ type: "count", count: previews.length - 2 });
  };
  // A preview also keeps drafts of components and looks it showed earlier.
  const losesDrafts = previews.slice(-2).some(({ drafts }) => Object.keys(drafts).length > 0);

  return (
    <VStack gap={2} className="size-full">
      <HStack gap={2} hAlign="center">
        <Button label="Add 2 previews" size="sm" onClick={() => dispatch({ type: "count", count: previews.length + 2 })} />
        <Button
          label="Remove last 2"
          size="sm"
          isDisabled={previews.length <= 2}
          onClick={() => (losesDrafts ? setIsRemoving(true) : remove())}
        />
      </HStack>
      <VStack className="min-h-0 flex-1 overflow-auto">
        <Grid columns={{ minWidth: 280, max: 2 }} gap={2} className="min-h-full auto-rows-[minmax(--spacing(72),1fr)]">
          {previews.map((preview, index) => {
            const shown = previewState(state, preview);
            const isSelected = index === selected;
            const select = () => dispatch({ type: "select", preview: index });
            return (
              <Card
                key={index}
                role="group"
                aria-label={`Preview ${index + 1}`}
                aria-current={isSelected || undefined}
                variant="transparent"
                padding={0}
                className={`overflow-hidden border-2 ${isSelected ? "border-accent" : "border-border"}`}
                onPointerDown={select}
                onFocus={select}
              >
                <VStack className="size-full">
                  <HStack gap={2} padding={2} vAlign="center" hAlign="between">
                    <Selector
                      label={`Component or look in preview ${index + 1}`}
                      isLabelHidden
                      size="sm"
                      options={choices.map(({ value, label }) => ({ value, label }))}
                      value={draftKey(preview.component, preview.look)}
                      onChange={(value) => {
                        const choice = choices.find((choice) => choice.value === value);
                        if (!choice) return;
                        select();
                        dispatch({ type: "show", component: choice.component, look: choice.look });
                      }}
                    />
                    {isSelected && <Text type="supporting">Selected</Text>}
                  </HStack>
                  <VStack className="min-h-0 flex-1">
                    {shown && (
                      <PreviewFrame
                        title={`Preview ${index + 1}: ${state.components[shown.component].name}`}
                        state={shown}
                        zoom={zoom}
                        onSelect={select}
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
        isOpen={isRemoving}
        onOpenChange={setIsRemoving}
        title="Remove the last 2 previews?"
        description="They have changes that aren't saved as a look. You can't get those back."
        actionLabel="Remove previews"
        onAction={remove}
      />
    </VStack>
  );
}
