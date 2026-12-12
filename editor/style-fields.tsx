import { FormLayout } from "@astryxdesign/core/FormLayout";
import { HStack } from "@astryxdesign/core/Layout";
import { NumberInput } from "@astryxdesign/core/NumberInput";
import { Selector } from "@astryxdesign/core/Selector";
import { pixel, proportional, Table } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import { TextInput, type TextInputProps } from "@astryxdesign/core/TextInput";
import { useState } from "react";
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

const colorNames: Record<ColorToken, string> = {
  background: "Background",
  surface: "Surface",
  foreground: "Text",
  muted: "Muted text",
  primary: "Primary",
  "on-primary": "Text on primary",
  accent: "Accent",
  "on-accent": "Text on accent",
  border: "Border",
  error: "Error",
  "on-error": "Text on error",
};
const colorRows = colorTokens.map((token) => ({ token }));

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
  const nameOf = (token: ColorToken) => names?.[token] ?? colorNames[token];
  const cell = (token: ColorToken, mode: Mode) => (
    <ColorField
      label={`${nameOf(token)}, ${mode}`}
      value={values[token][mode]}
      onChange={(color) => onChange({ colors: { [token]: { [mode]: color } } })}
    />
  );
  return (
    <Table
      data={colorRows}
      idKey="token"
      density="compact"
      columns={[
        {
          key: "name",
          header: "Name",
          width: proportional(1),
          renderCell: ({ token }) => (
            <CheckedInput
              label={`Name of ${token}`}
              isLabelHidden
              size="sm"
              width="100%"
              value={nameOf(token)}
              // Empty brings back the default name.
              parse={(text) => (text.trim() === "" ? colorNames[token] : nameSchema.safeParse(text).data)}
              error="Use up to 60 characters"
              onChange={(name) => onRename?.(token, name === colorNames[token] ? "" : name)}
            />
          ),
        },
        // What the code calls it, also after renaming.
        { key: "token", header: "Token", width: pixel(112), renderCell: ({ token }) => <Text type="supporting">{token}</Text> },
        { key: "light", header: "Light", width: pixel(148), renderCell: ({ token }) => cell(token, "light") },
        { key: "dark", header: "Dark", width: pixel(148), renderCell: ({ token }) => cell(token, "dark") },
      ]}
    />
  );
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (color: string) => void }) {
  return (
    <HStack gap={1} vAlign="center">
      {/* The browser's own picker, because Astryx has none. */}
      <input
        type="color"
        aria-label={`Pick ${label}`}
        className="size-8 shrink-0 cursor-pointer"
        value={value.toLowerCase()}
        onChange={(event) => onChange(event.target.value.toUpperCase())}
      />
      <CheckedInput
        label={label}
        isLabelHidden
        size="sm"
        width="100%"
        hasSpellCheck={false}
        value={value}
        parse={(text) => text.trim().match(/^#?([0-9a-f]{6})$/i)?.[1].toUpperCase().padStart(7, "#")}
        error="Use six digits, such as #1B1916"
        onChange={onChange}
      />
    </HStack>
  );
}

const fontOptions = fontIds.map((id) => ({ value: id, label: fonts[id].name }));
const { baseSize, scale, headingWeight } = typeLimits;
const weights: string[] = [];
for (let weight: number = headingWeight.min; weight <= headingWeight.max; weight += headingWeight.step) weights.push(String(weight));

export function TypeFields({ values, onChange }: FieldsProps<Style["type"]>) {
  return (
    <FormLayout>
      <Selector
        label="Heading font"
        width="100%"
        options={fontOptions}
        value={values.headingFont}
        onChange={(font) => onChange({ type: { headingFont: font as FontId } })}
      />
      <Selector
        label="Body font"
        width="100%"
        options={fontOptions}
        value={values.bodyFont}
        onChange={(font) => onChange({ type: { bodyFont: font as FontId } })}
      />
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
      <Selector
        label="Heading weight"
        width="100%"
        options={weights}
        value={String(values.headingWeight)}
        onChange={(weight) => onChange({ type: { headingWeight: Number(weight) } })}
      />
    </FormLayout>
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
