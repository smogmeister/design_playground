import { VStack } from "@astryxdesign/core/Layout";
import { Selector } from "@astryxdesign/core/Selector";
import { Heading } from "@astryxdesign/core/Text";
import { useState } from "react";
import { own, partPaths, type StyleValues } from "../../lib/schema";
import { mergeValues } from "../../lib/style-vars";
import type { EditorProps } from "../editor";
import { currentSetup, type ResetTarget } from "../store";
import { ColorFields, TypeFields } from "../style-fields";
import { effectiveStyle } from "./effective-style";
import { label } from "./label";

/** Changes the style of the selected preview, or of one component inside it. */
export function OverrideFields({ state, dispatch }: EditorProps) {
  const [chosen, setChosen] = useState("");
  const { components, styles, workspace } = state;
  const preview = workspace.previews[workspace.selected];
  const setup = preview && currentSetup(state, preview);
  const active = own(styles, workspace.activeStyle);
  if (!setup || !active) return null;

  const { name } = components[preview.component];
  const parts = partPaths(components, preview.component);
  const part = own(parts, chosen) ? chosen : ""; // the part can disappear while the app runs
  const partName = (path: string) => {
    const place = path.split("/").map(label).join(", ");
    return `${place} (${own(components, parts[path])?.name ?? parts[path]})`;
  };
  const parent = part.split("/").slice(0, -1).join("/");
  const inherited = part === "" ? `Active style (${active.name})` : `Same as ${parent === "" ? name : partName(parent)}`;

  const override = own(setup.overrides, part) ?? {};
  const reset = (target: ResetTarget) => dispatch({ type: "resetOverride", part, target });
  const style = effectiveStyle(active, setup.overrides, styles, part);
  const fields = {
    onChange: (values: StyleValues) => {
      // Picking or retyping the value already shown is not a change, and must not become an override.
      if (JSON.stringify(mergeValues(style, values)) === JSON.stringify(style)) return;
      dispatch({ type: "override", part, override: { values } });
    },
    overrides: { values: override.values ?? {}, onReset: reset },
  };

  return (
    <VStack gap={4}>
      {Object.keys(parts).length > 0 && (
        <Selector
          label="Apply to"
          width="100%"
          value={part === "" ? "/" : part}
          // "/" stands for the component, because an empty value means that nothing is selected.
          options={[{ value: "/", label: name }, ...Object.keys(parts).map((path) => ({ value: path, label: partName(path) }))]}
          onChange={(path) => setChosen(path === null || path === "/" ? "" : path)}
        />
      )}
      <Selector
        label="Style"
        width="100%"
        hasClear
        placeholder={inherited}
        value={override.style ?? null}
        options={Object.entries(styles).map(([id, { name }]) => ({ value: id, label: name }))}
        onChange={(style) => (style === null ? reset("style") : dispatch({ type: "override", part, override: { style } }))}
      />
      {/* The keys drop half-typed values when another part is shown. */}
      <VStack gap={2}>
        <Heading level={5} accessibilityLevel={4}>
          Colours
        </Heading>
        <ColorFields key={part} values={style.colors} {...fields} />
      </VStack>
      <VStack gap={2}>
        <Heading level={5} accessibilityLevel={4}>
          Typography
        </Heading>
        <TypeFields key={part} values={style.type} {...fields} />
      </VStack>
    </VStack>
  );
}
