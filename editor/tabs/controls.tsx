import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { FormLayout } from "@astryxdesign/core/FormLayout";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { Section } from "@astryxdesign/core/Section";
import { Heading } from "@astryxdesign/core/Text";
import { useEffect, useEffectEvent, useState } from "react";
import { ChoiceField, SettingField } from "../controls/fields";
import { label } from "../controls/label";
import type { EditorProps } from "../editor";
import { canUndoReset, fullName, hasDraft, previewState } from "../store";
import { PanelSection } from "./section";

const sections = ["layout", "appearance", "content"] as const;

/** Changes the selected preview. Every control comes from the component's settings.ts. */
export function ControlsTab({ state, dispatch }: EditorProps) {
  // Reset and its undo make new fields. The browser's own undo would otherwise mix old and new text.
  const [round, setRound] = useState(0);
  const canUndo = canUndoReset(state);
  const reset = () => {
    dispatch({ type: canUndo ? "undoReset" : "resetDraft" });
    setRound(round + 1);
  };
  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (!canUndo || !(event.ctrlKey || event.metaKey) || event.shiftKey || event.key.toLowerCase() !== "z") return;
    // Text fields have an undo of their own.
    if (event.target instanceof Element && event.target.closest("input, textarea, dialog")) return;
    event.preventDefault();
    reset();
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKeyDown(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  const { previews, selected } = state.workspace;
  const preview = previews[selected];
  const shown = preview && previewState(state, preview);
  if (!shown) return null;

  const { variants, settings, states } = state.components[preview.component];
  const hasControls = variants.length > 1 || Object.keys(settings).length > 0 || states.length > 1;

  return (
    // The key drops a half-typed number when another preview or component is shown.
    <VStack key={`${selected}:${preview.component}`}>
      <Section variant="transparent" padding={4}>
        <HStack hAlign="between" vAlign="center" gap={2} minHeight={32}>
          <Heading level={2}>{fullName(state, preview.component)}</Heading>
          {(canUndo || hasDraft(preview)) && (
            <Button
              label={canUndo ? "Undo reset" : "Reset changes"}
              variant="ghost"
              size="sm"
              className="shrink-0"
              onClick={reset}
            />
          )}
        </HStack>
      </Section>

      <VStack key={round}>
        {!hasControls && (
          <Section variant="transparent" padding={4} dividers={["top"]}>
            <EmptyState
              isCompact
              title="Nothing to change"
              description="This component has no settings, variants or states. Add them in its settings.ts."
            />
          </Section>
        )}
        {variants.length > 1 && (
          <PanelSection title="Variant">
            <ChoiceField
              name="variant"
              isLabelHidden
              options={variants}
              value={shown.variant}
              onChange={(variant) => dispatch({ type: "variant", variant })}
            />
          </PanelSection>
        )}

        {sections.map((section) => {
          const fields = Object.entries(settings).filter(([, setting]) => setting.section === section);
          if (fields.length === 0) return null;
          return (
            <PanelSection key={section} title={label(section)}>
              <FormLayout direction="horizontal-labels" className="grid-cols-[--spacing(24)_1fr]">
                {fields.map(([name, setting]) => (
                  <SettingField
                    key={name}
                    name={name}
                    setting={setting}
                    value={shown.settings[name]}
                    onChange={(value) => dispatch({ type: "setting", name, value })}
                  />
                ))}
              </FormLayout>
            </PanelSection>
          );
        })}

        {states.length > 1 && (
          <PanelSection title="State">
            <ChoiceField
              name="state"
              isLabelHidden
              options={states}
              value={shown.state}
              onChange={(state) => dispatch({ type: "state", state })}
            />
          </PanelSection>
        )}
      </VStack>
    </VStack>
  );
}
