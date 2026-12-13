import { NumberInput } from "@astryxdesign/core/NumberInput";
import { Selector } from "@astryxdesign/core/Selector";
import { Switch } from "@astryxdesign/core/Switch";
import { TextArea } from "@astryxdesign/core/TextArea";
import type { Setting, SettingValue } from "../../lib/schema";
import { label } from "./label";

type ChoiceProps = {
  name: string;
  options: string[];
  value: string;
  onChange: (value: string) => void;
  isLabelHidden?: boolean;
};

export function ChoiceField({ name, options, value, onChange, isLabelHidden }: ChoiceProps) {
  return (
    <Selector
      label={label(name)}
      isLabelHidden={isLabelHidden}
      width="100%"
      value={value}
      options={options.map((option) => ({ value: option, label: label(option) }))}
      onChange={(value) => value !== null && onChange(value)}
    />
  );
}

type SettingProps = { name: string; setting: Setting; value: SettingValue; onChange: (value: SettingValue) => void };

/** The input for one setting. Which one depends only on its type in settings.ts. */
export function SettingField({ name, setting, value, onChange }: SettingProps) {
  switch (setting.type) {
    case "select":
      return <ChoiceField name={name} options={setting.options} value={value as string} onChange={onChange} />;
    case "toggle":
      return (
        // One element, so without the span it would sit in the label column.
        <Switch
          label={label(name)}
          labelPosition="start"
          labelSpacing="spread"
          className="col-span-full"
          value={value as boolean}
          onChange={(value) => onChange(value)}
        />
      );
    case "number":
      return (
        <NumberInput
          label={label(name)}
          width="100%"
          min={setting.min}
          max={setting.max}
          step={setting.step}
          value={value as number}
          onChange={onChange}
        />
      );
    case "text":
      return (
        // One line, and taller when the text needs it.
        <TextArea
          label={label(name)}
          width="100%"
          rows={1}
          controlClassName="[&_textarea]:field-sizing-content [&_textarea]:resize-none"
          value={value as string}
          onChange={(value) => onChange(value)}
        />
      );
  }
}
