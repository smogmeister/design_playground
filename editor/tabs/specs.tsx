import { Code } from "@astryxdesign/core/CodeBlock";
import { Collapsible, CollapsibleGroup } from "@astryxdesign/core/Collapsible";
import type { AnimatedLayout } from "@astryxdesign/core/hooks";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { MetadataList, MetadataListItem } from "@astryxdesign/core/MetadataList";
import { Section } from "@astryxdesign/core/Section";
import { Table } from "@astryxdesign/core/Table";
import { Heading, Text } from "@astryxdesign/core/Text";
import { useState } from "react";
import type { ComponentSource, Sources } from "../../lib/component-source";
import { own, type Setting } from "../../lib/schema";
import { fullName, parentOf } from "../store";
import { SourceCode, usedNames, type AboutProps } from "./docs";

/** A folder added while the app is open has no source until the files are read again. */
const RELOAD = "Reload the page to see this.";

/** `open` lists the sections that are open: "settings", "code". */
type SpecsProps = AboutProps & {
  sources: Sources;
  open: string[];
  onOpenChange: (open: string[]) => void;
  animatedLayout: AnimatedLayout;
};

/** Generated from settings.ts and the code, with the names the code uses. */
export function SpecsTab({ state, component, source, sources, open, onOpenChange, animatedLayout }: SpecsProps) {
  const [isKeyboard, setIsKeyboard] = useState(false);
  const specs = component === undefined ? undefined : own(state.components, component);
  if (component === undefined || !specs) return null;

  const settings = Object.entries(specs.settings).map(([name, setting]) => ({
    name,
    options: options(setting),
    default: String(setting.default) || "Empty",
  }));

  // Without it, a section opens at once.
  const motion = isKeyboard ? undefined : animatedLayout;

  return (
    <VStack>
      <Section variant="transparent" padding={4}>
        <VStack gap={3}>
          <Heading level={2}>{fullName(state, component)}</Heading>
          <MetadataList label={{ width: 72 }}>
            <MetadataListItem label="Variants">
              <Names names={specs.variants} />
            </MetadataListItem>
            <MetadataListItem label="States">
              <Names names={specs.states} />
            </MetadataListItem>
            {settings.length === 0 && <MetadataListItem label="Settings">None</MetadataListItem>}
            <MetadataListItem label="Uses">{source ? usedNames(state, source.uses) : RELOAD}</MetadataListItem>
            <MetadataListItem label="Used by">{source ? usedByNames(state, sources, component) : RELOAD}</MetadataListItem>
          </MetadataList>
        </VStack>
      </Section>
      <Section variant="transparent" padding={4} paddingBlock={0} dividers={["top"]}>
        {/* The margin takes the lines to the edges, and ivoryTheme.ts puts the padding back in each row. */}
        <CollapsibleGroup
          className="-mx-4"
          type="multiple"
          hasDividers
          density="spacious"
          value={open}
          // A click made with the keyboard counts no presses.
          onClickCapture={(event) => setIsKeyboard(event.detail === 0)}
          onChange={(open) => onOpenChange([open].flat())}
        >
          {settings.length > 0 && (
            <Collapsible
              value="settings"
              animatedLayout={motion}
              trigger={<SectionTitle title="Settings" note={String(settings.length)} />}
            >
              <Table
                data={settings}
                idKey="name"
                density="compact"
                verticalAlign="top"
                columns={[
                  {
                    key: "name",
                    header: "Name and options",
                    renderCell: ({ name, options }) => (
                      <VStack gap={1} hAlign="start">
                        <Code>{name}</Code>
                        <Text type="supporting">{options}</Text>
                      </VStack>
                    ),
                  },
                  { key: "default", header: "Default" },
                ]}
              />
            </Collapsible>
          )}
          <Collapsible
            value="code"
            animatedLayout={motion}
            trigger={<SectionTitle title="Code" note={source ? codeSize(source.code) : ""} />}
          >
            <VStack gap={3}>
              {source ? (
                source.code.map(({ file, text }) =>
                  text ? (
                    <SourceCode key={file} code={text} language={file.split(".").pop()} title={file} hasCopyButton />
                  ) : (
                    <Text key={file}>{`${file} is missing or can't be read.`}</Text>
                  ),
                )
              ) : (
                <Text>{RELOAD}</Text>
              )}
            </VStack>
          </Collapsible>
        </CollapsibleGroup>
      </Section>
    </VStack>
  );
}

/** A component's own variations are counted, because their names repeat its own and can fill half the panel. */
function usedByNames(state: SpecsProps["state"], sources: Sources, component: string) {
  const users = Object.keys(sources).filter((id) => sources[id].uses.includes(component));
  const variations = users.filter((id) => parentOf(state, id) === component);
  if (variations.length < 2) return usedNames(state, users);
  const others = users.filter((id) => !variations.includes(id)).map((id) => fullName(state, id));
  return [...others, `${variations.length} variations`].join(", ");
}

/** The note says how much is inside, also while the section is closed. */
function SectionTitle({ title, note }: { title: string; note: string }) {
  return (
    <HStack hAlign="between" vAlign="center" gap={2}>
      <Heading level={4} accessibilityLevel={3}>
        {title}
      </Heading>
      <Text type="supporting" className="me-2">
        {note}
      </Text>
    </HStack>
  );
}

function codeSize(code: ComponentSource["code"]) {
  if (code.length > 1) return `${code.length} files`;
  const lines = code[0].text?.trimEnd().split("\n").length ?? 0;
  return `${lines} ${lines === 1 ? "line" : "lines"}`;
}

function Names({ names }: { names: string[] }) {
  return (
    <HStack gap={1} wrap="wrap">
      {names.map((name) => (
        <Code key={name}>{name}</Code>
      ))}
    </HStack>
  );
}

function options(setting: Setting): string {
  switch (setting.type) {
    case "select":
      return setting.options.join(", ");
    case "toggle":
      return "true, false";
    case "number":
      return `${setting.min} to ${setting.max}${setting.step ? `, in steps of ${setting.step}` : ""}`;
    case "text":
      return "Any text";
  }
}
