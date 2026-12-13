import { Code } from "@astryxdesign/core/CodeBlock";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { MetadataList, MetadataListItem } from "@astryxdesign/core/MetadataList";
import { Section } from "@astryxdesign/core/Section";
import { Table } from "@astryxdesign/core/Table";
import { Heading, Text } from "@astryxdesign/core/Text";
import { own, type Setting } from "../../lib/schema";
import { fullName } from "../store";
import { SourceCode, usedNames, type AboutProps } from "./docs";
import { PanelSection } from "./section";

/** Generated from settings.ts and the code, with the names the code uses. */
export function SpecsTab({ state, component, source }: AboutProps) {
  const specs = component === undefined ? undefined : own(state.components, component);
  if (component === undefined || !specs) return null;

  const settings = Object.entries(specs.settings).map(([name, setting]) => ({
    name,
    options: options(setting),
    default: String(setting.default) || "Empty",
  }));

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
            <MetadataListItem label="Uses">{source ? usedNames(state, source.uses) : "Reload the page to see this."}</MetadataListItem>
          </MetadataList>
        </VStack>
      </Section>
      <PanelSection title="Settings">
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
      </PanelSection>
      <PanelSection title="Code">
        {source?.code ? (
          <SourceCode code={source.code} language="tsx" title="index.tsx" hasCopyButton />
        ) : (
          <Text>{source ? "index.tsx is missing or can't be read." : "Reload the page to see this."}</Text>
        )}
      </PanelSection>
    </VStack>
  );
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
