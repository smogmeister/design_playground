import { Card } from "@astryxdesign/core/Card";
import { Grid } from "@astryxdesign/core/Grid";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { NumberInput } from "@astryxdesign/core/NumberInput";
import { Selector } from "@astryxdesign/core/Selector";
import { Heading, Text } from "@astryxdesign/core/Text";
import { TextInput, type TextInputProps } from "@astryxdesign/core/TextInput";
import { useState, type ReactNode } from "react";
import {
  colorTokens,
  fontIds,
  fonts,
  nameSchema,
  typeLimits,
  type ColorToken,
  type FontId,
  type Mode,
  type Style,
  type StyleValues,
} from "../lib/schema";

const groups = ["Surfaces", "Text", "Brand", "Status"] as const;
const colors: Record<ColorToken, { name: string; group: (typeof groups)[number] }> = {
  background: { name: "Background", group: "Surfaces" },
  surface: { name: "Surface", group: "Surfaces" },
  foreground: { name: "Text", group: "Text" },
  muted: { name: "Muted text", group: "Text" },
  primary: { name: "Primary", group: "Brand" },
  "on-primary": { name: "Text on primary", group: "Brand" },
  accent: { name: "Accent", group: "Brand" },
  "on-accent": { name: "Text on accent", group: "Brand" },
  border: { name: "Border", group: "Surfaces" },
  error: { name: "Error", group: "Status" },
  "on-error": { name: "Text on error", group: "Status" },
};

// The two columns of colour fields, also used by the words above them.
const COLUMN = 124;
const modes: Mode[] = ["light", "dark"];

/** A titled card. `end` sits across from the title. */
function FieldGroup({ title, end, children }: { title: string; end?: ReactNode; children: ReactNode }) {
  return (
    <VStack gap={2}>
      <HStack gap={2} vAlign="center" className="px-3">
        <Heading level={4} accessibilityLevel={3} className="flex-1">
          {title}
        </Heading>
        {end}
      </HStack>
      <Card padding={0}>{children}</Card>
    </VStack>
  );
}

/** `onChange` gets only what changed, also when that is one mode of a colour. */
type FieldsProps<T> = {
  values: T;
  onChange: (values: StyleValues) => void;
};

type ColorFieldsProps = FieldsProps<Style["colors"]> & {
  names?: Style["colorNames"];
  /** Gets a blank name when the default one is back. */
  onRename?: (color: ColorToken, name: string) => void;
};

export function ColorFields({ values, names, onChange, onRename }: ColorFieldsProps) {
  const row = (token: ColorToken) => {
    const initialName = colors[token].name;
    const name = names?.[token] ?? initialName;
    return (
      <HStack key={token} gap={2} vAlign="center" className="border-border px-3 py-1 not-first:border-t">
        <CheckedInput
          label={`Name of ${token}`}
          isLabelHidden
          width="100%"
          containerClassName="min-w-0 flex-1"
          // Reads as text until you point at it or type in it. The negative margin lines the text up with the title.
          controlClassName="-ms-2 bg-transparent not-hover:not-focus-within:border-transparent"
          value={name}
          // Empty brings back the default name.
          parse={(text) => (text.trim() === "" ? initialName : nameSchema.safeParse(text).data)}
          error="Use up to 60 characters"
          onChange={(name) => onRename?.(token, name === initialName ? "" : name)}
        />
        {/* What the code calls it, also after renaming. Narrow windows need the room for the name. */}
        <Text type="supporting" className="w-24 shrink-0 max-lg:hidden">
          {token}
        </Text>
        {modes.map((mode) => (
          <ColorField
            key={mode}
            label={`${name}, ${mode}`}
            value={values[token][mode]}
            onChange={(color) => onChange({ colors: { [token]: { [mode]: color } } })}
          />
        ))}
      </HStack>
    );
  };
  return groups.map((group) => (
    <FieldGroup
      key={group}
      title={group}
      end={["Light", "Dark"].map((mode) => (
        <HStack key={mode} width={COLUMN}>
          <Text type="supporting">{mode}</Text>
        </HStack>
      ))}
    >
      {colorTokens.filter((token) => colors[token].group === group).map(row)}
    </FieldGroup>
  ));
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (color: string) => void }) {
  return (
    <CheckedInput
      label={label}
      isLabelHidden
      width={COLUMN}
      controlClassName="ps-0.75 tabular-nums"
      hasSpellCheck={false}
      startIcon={
        // The browser's own picker, because Astryx has none.
        <input
          type="color"
          aria-label={`Pick ${label}`}
          className="size-6 shrink-0 cursor-pointer appearance-none overflow-hidden rounded-sm p-0 outline-1 -outline-offset-1 outline-primary/20 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary [&::-moz-color-swatch]:border-0 [&::-webkit-color-swatch]:border-0 [&::-webkit-color-swatch-wrapper]:p-0"
          value={value.toLowerCase()}
          onChange={(event) => onChange(event.target.value.toUpperCase())}
        />
      }
      value={value}
      parse={(text) => text.trim().match(/^#?([0-9a-f]{6})$/i)?.[1].toUpperCase().padStart(7, "#")}
      error="Use six digits, such as #1B1916"
      onChange={onChange}
    />
  );
}

const fontOptions = fontIds.map((id) => ({ value: id, label: fonts[id].name }));
const { baseSize, scale, headingWeight } = typeLimits;
const weights: string[] = [];
for (let weight: number = headingWeight.min; weight <= headingWeight.max; weight += headingWeight.step) weights.push(String(weight));

export function TypeFields({ values, onChange }: FieldsProps<Style["type"]>) {
  return (
    <>
      <FieldGroup title="Fonts">
        <Grid columns={3} gap={3} className="p-3">
          <Selector
            label="Heading font"
            width="100%"
            options={fontOptions}
            value={values.headingFont}
            onChange={(font) => onChange({ type: { headingFont: font as FontId } })}
          />
          <Selector
            label="Heading weight"
            width="100%"
            options={weights}
            value={String(values.headingWeight)}
            onChange={(weight) => onChange({ type: { headingWeight: Number(weight) } })}
          />
          <Selector
            label="Body font"
            width="100%"
            options={fontOptions}
            value={values.bodyFont}
            onChange={(font) => onChange({ type: { bodyFont: font as FontId } })}
          />
        </Grid>
      </FieldGroup>
      <FieldGroup title="Sizes">
        <Grid columns={3} gap={3} className="p-3">
          {/* Stored in rem, so text still follows the reader's browser setting. */}
          <NumberInput
            label="Base size"
            width="100%"
            units="px"
            min={baseSize.min * 16}
            max={baseSize.max * 16}
            value={values.baseSize * 16}
            onChange={(size) => onChange({ type: { baseSize: size / 16 } })}
          />
          <NumberInput
            label="Size scale"
            width="100%"
            min={scale.min}
            max={scale.max}
            step={0.05}
            value={values.scale}
            onChange={(scale) => onChange({ type: { scale } })}
          />
        </Grid>
      </FieldGroup>
    </>
  );
}

type CheckedInputProps = Omit<TextInputProps, "onChange" | "status"> & {
  /** The value to save, or undefined while the text isn't valid. */
  parse: (text: string) => string | undefined;
  error: string;
  onChange: (value: string) => void;
};

/** Saves every valid value while you type. Anything else goes back to the last valid one when you leave the field. */
export function CheckedInput({ value, parse, error, onChange, ...props }: CheckedInputProps) {
  const [text, setText] = useState<string | null>(null);
  const parsed = text === null ? value : parse(text);
  const isWrong = parsed === undefined;
  // A value that changed in the meantime, for example on disk, wins over what was typed.
  const isCurrent = isWrong || parsed === value;
  return (
    <TextInput
      {...props}
      value={isCurrent && text !== null ? text : value}
      status={isWrong ? { type: "error", message: error } : undefined}
      statusVariant="tooltip"
      onChange={(text) => {
        setText(text);
        const value = parse(text);
        if (value !== undefined) onChange(value);
      }}
      onBlur={() => setText(null)}
    />
  );
}
