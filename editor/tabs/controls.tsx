import { Button } from "@astryxdesign/core/Button";
import { FormLayout } from "@astryxdesign/core/FormLayout";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { Heading } from "@astryxdesign/core/Text";
import { useRef, type ReactNode } from "react";
import { ChoiceField, SettingField } from "../controls/fields";
import { label } from "../controls/label";
import { OverrideFields } from "../controls/overrides";
import type { EditorProps } from "../editor";
import { hasDraft, previewState } from "../store";

const sections = ["layout", "appearance", "content"] as const;

/** Changes the selected preview. Every control but the style overrides comes from the component's settings.ts. */
export function ControlsTab({ state, dispatch }: EditorProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  const { previews, selected } = state.workspace;
  const preview = previews[selected];
  const shown = preview && previewState(state, preview);
  if (!shown) return null;

  const { name, variants, settings, states } = state.components[preview.component];
  const reset = () => {
    dispatch({ type: "resetDraft" });
    heading.current?.focus(); // the button is about to disappear
  };

  return (
    // The key drops a half-typed number when another preview, component or look is shown.
    <VStack key={`${selected}:${preview.component}:${preview.look}`} gap={6} paddingBlockStart={4}>
      <HStack hAlign="between" vAlign="center" gap={2} minHeight={32}>
        <Heading ref={heading} level={2} tabIndex={-1}>
          {name}
        </Heading>
        {hasDraft(preview) && (
          <Button label="Reset changes" variant="ghost" size="sm" className="shrink-0" onClick={reset} />
        )}
      </HStack>

      {/* Saved looks go here in step 13. */}
      {variants.length > 1 && (
        <ControlSection name="variant">
          <ChoiceField
            name="variant"
            isLabelHidden
            options={variants}
            value={shown.variant}
            onChange={(variant) => dispatch({ type: "variant", variant })}
          />
        </ControlSection>
      )}

      {sections.map((section) => {
        const fields = Object.entries(settings).filter(([, setting]) => setting.section === section);
        if (fields.length === 0) return null;
        return (
          <ControlSection key={section} name={section}>
            <FormLayout>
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
          </ControlSection>
        );
      })}

      {states.length > 1 && (
        <ControlSection name="state">
          <ChoiceField
            name="state"
            isLabelHidden
            options={states}
            value={shown.state}
            onChange={(state) => dispatch({ type: "state", state })}
          />
        </ControlSection>
      )}

      <ControlSection name="style overrides">
        <OverrideFields state={state} dispatch={dispatch} />
      </ControlSection>
    </VStack>
  );
}

function ControlSection({ name, children }: { name: string; children: ReactNode }) {
  return (
    <VStack gap={2}>
      <Heading level={4} accessibilityLevel={3}>
        {label(name)}
      </Heading>
      {children}
    </VStack>
  );
}
