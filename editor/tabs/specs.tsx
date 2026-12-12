import { Code } from "@astryxdesign/core/CodeBlock";
import { VStack } from "@astryxdesign/core/Layout";
import { Table } from "@astryxdesign/core/Table";
import { Heading, Text } from "@astryxdesign/core/Text";
import type { ReactNode } from "react";
import { own, type Setting } from "../../lib/schema";
import { SourceCode, usedNames, type AboutProps } from "./docs";

/** Generated from settings.ts and the code, with the names the code uses. */
export function SpecsTab({ state, component, source }: AboutProps) {
  const specs = component === undefined ? undefined : own(state.components, component);
  if (!specs) return null;

  const settings = Object.entries(specs.settings).map(([name, setting]) => ({
    name,
    options: options(setting),
    default: String(setting.default) || "Empty",
  }));
  const parts = Object.entries(specs.parts).map(([part, id]) => `${part} (${usedNames(state, [id])})`);

  return (
    <VStack gap={6} paddingBlockStart={4}>
      <Heading level={2}>{specs.name}</Heading>
      <Spec title="Variants">{specs.variants.join(", ")}</Spec>
      <Spec title="Settings">
        <Table
          data={settings}
          idKey="name"
          density="compact"
          verticalAlign="top"
          columns={[
            { key: "name", header: "Name", renderCell: ({ name }) => <Code>{name}</Code> },
            { key: "options", header: "Options" },
            { key: "default", header: "Default" },
          ]}
        />
      </Spec>
      <Spec title="States">{specs.states.join(", ")}</Spec>
      <Spec title="Parts">{parts.join(", ") || "None"}</Spec>
      <Spec title="Uses">{source ? usedNames(state, source.uses) : "Reload the page to see this."}</Spec>
      <Spec title="Code">
        {source?.code ? (
          <SourceCode code={source.code} language="tsx" title="index.tsx" />
        ) : (
          <Text>{source ? "index.tsx is missing or can't be read." : "Reload the page to see this."}</Text>
        )}
      </Spec>
    </VStack>
  );
}

function Spec({ title, children }: { title: string; children: ReactNode }) {
  return (
    <VStack gap={2}>
      <Heading level={4} accessibilityLevel={3}>
        {title}
      </Heading>
      {typeof children === "string" ? <Text>{children}</Text> : children}
    </VStack>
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
