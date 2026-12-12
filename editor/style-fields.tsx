import { Button } from "@astryxdesign/core/Button";
import { FormLayout } from "@astryxdesign/core/FormLayout";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { NumberInput } from "@astryxdesign/core/NumberInput";
import { Selector } from "@astryxdesign/core/Selector";
import { StatusDot } from "@astryxdesign/core/StatusDot";
import { Table } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import { TextInput, type TextInputProps } from "@astryxdesign/core/TextInput";
import { useRef, useState, type ReactNode } from "react";
import {
  colorTokens,
  fontIds,
  fonts,
  typeLimits,
  type ColorToken,
  type FontId,
  type Mode,
  type Style,
  type StyleValues,
  type TypeField,
} from "../lib/schema";
import type { ResetTarget } from "./store";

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
  /** For overrides: marks these values, each with its own reset, and fits the fields into the narrow panel. */
  overrides?: { values: StyleValues; onReset: (target: ResetTarget) => void };
};

const modes = ["light", "dark"] as const;

export function ColorFields({ values, onChange, overrides }: FieldsProps<Style["colors"]>) {
  const cell = (token: ColorToken, mode: Mode) => (
    <ColorField
      label={`${colorNames[token]}, ${mode}`}
      value={values[token][mode]}
      onChange={(color) => onChange({ colors: { [token]: { [mode]: color } } })}
    />
  );
  if (overrides) {
    return (
      <VStack gap={2}>
        <HStack gap={2} aria-hidden>
          {modes.map((mode) => (
            <Text key={mode} type="supporting" className="flex-1">
              {mode === "light" ? "Light" : "Dark"}
            </Text>
          ))}
        </HStack>
        {colorTokens.map((token) => (
          <OverrideRow
            key={token}
            name={colorNames[token]}
            resets={modes
              .filter((mode) => overrides.values.colors?.[token]?.[mode])
              .map((mode) => ({ text: `Reset ${mode}`, onReset: () => overrides.onReset({ color: token, mode }) }))}
          >
            <HStack gap={2}>
              {modes.map((mode) => (
                <VStack key={mode} className="min-w-0 flex-1">
                  {cell(token, mode)}
                </VStack>
              ))}
            </HStack>
          </OverrideRow>
        ))}
      </VStack>
    );
  }
  return (
    <Table
      data={colorRows}
      idKey="token"
      density="compact"
      columns={[
        { key: "token", header: "Colour", renderCell: ({ token }) => colorNames[token] },
        { key: "light", header: "Light", renderCell: ({ token }) => cell(token, "light") },
        { key: "dark", header: "Dark", renderCell: ({ token }) => cell(token, "dark") },
      ]}
    />
  );
}

type OverrideRowProps = { name: string; resets: { text: string; onReset: () => void }[]; children: ReactNode };

/** A field with its name above it, and a mark and a reset for each overridden value. */
function OverrideRow({ name, resets, children }: OverrideRowProps) {
  const row = useRef<HTMLElement>(null);
  return (
    <VStack ref={row} role="group" aria-label={name} tabIndex={-1}>
      <HStack gap={1} vAlign="center" minHeight={28}>
        <Text type="label">{name}</Text>
        {resets.length > 0 && <StatusDot variant="accent" label="Overridden" tooltip="Overridden" />}
        <HStack hAlign="end" className="flex-1">
          {resets.map(({ text, onReset }) => (
            <Button
              key={text}
              label={`${text}, ${name}`}
              variant="ghost"
              size="sm"
              onClick={() => {
                onReset();
                row.current?.focus(); // the button is about to disappear
              }}
            >
              {text}
            </Button>
          ))}
        </HStack>
      </HStack>
      {children}
    </VStack>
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

const typeNames: Record<TypeField, string> = {
  headingFont: "Heading font",
  bodyFont: "Body font",
  baseSize: "Base size",
  scale: "Size scale",
  headingWeight: "Heading weight",
};

export function TypeFields({ values, onChange, overrides }: FieldsProps<Style["type"]>) {
  const shared = (type: TypeField) => ({ label: typeNames[type], isLabelHidden: overrides !== undefined, width: "100%" });
  const row = (type: TypeField, field: ReactNode) =>
    overrides ? (
      <OverrideRow
        name={typeNames[type]}
        resets={overrides.values.type?.[type] === undefined ? [] : [{ text: "Reset", onReset: () => overrides.onReset({ type }) }]}
      >
        {field}
      </OverrideRow>
    ) : (
      field
    );
  return (
    <FormLayout>
      {row(
        "headingFont",
        <Selector
          {...shared("headingFont")}
          options={fontOptions}
          value={values.headingFont}
          onChange={(font) => onChange({ type: { headingFont: font as FontId } })}
        />,
      )}
      {row(
        "bodyFont",
        <Selector
          {...shared("bodyFont")}
          options={fontOptions}
          value={values.bodyFont}
          onChange={(font) => onChange({ type: { bodyFont: font as FontId } })}
        />,
      )}
      {/* Stored in rem, so text still follows the reader's browser setting. */}
      {row(
        "baseSize",
        <NumberInput
          {...shared("baseSize")}
          units="px"
          min={baseSize.min * 16}
          max={baseSize.max * 16}
          value={values.baseSize * 16}
          onChange={(size) => onChange({ type: { baseSize: size / 16 } })}
        />,
      )}
      {row(
        "scale",
        <NumberInput
          {...shared("scale")}
          min={scale.min}
          max={scale.max}
          step={0.05}
          value={values.scale}
          onChange={(scale) => onChange({ type: { scale } })}
        />,
      )}
      {row(
        "headingWeight",
        <Selector
          {...shared("headingWeight")}
          options={weights}
          value={String(values.headingWeight)}
          onChange={(weight) => onChange({ type: { headingWeight: Number(weight) } })}
        />,
      )}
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
        const typed = parse(text);
        // Deleting a character and typing it again is not a change, and must not become an override.
        if (typed !== undefined && typed !== value) onChange(typed);
      }}
      onBlur={() => setText(null)}
    />
  );
}
