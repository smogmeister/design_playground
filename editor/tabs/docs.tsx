import { CodeBlock } from "@astryxdesign/core/CodeBlock";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { VStack } from "@astryxdesign/core/Layout";
import { Markdown, type MarkdownComponents } from "@astryxdesign/core/Markdown";
import { Section } from "@astryxdesign/core/Section";
import { Heading, Text } from "@astryxdesign/core/Text";
import { own } from "../../lib/schema";
import type { EditorProps } from "../editor";
import { PanelSection } from "./section";

/** What page.tsx reads from a component's folder for the Docs and Specs tabs. Null when a file is missing. */
export type ComponentSource = { docs: string | null; code: string | null; uses: string[] };
export type Sources = Record<string, ComponentSource>;

/** `component` is the selected preview's, and `source` what page.tsx read from its folder. */
export type AboutProps = { state: EditorProps["state"]; component?: string; source?: ComponentSource };

type SourceCodeProps = { code: string; language?: string; title?: string; hasCopyButton?: boolean };

/** Read-only. */
export function SourceCode({ code, language, title, hasCopyButton = false }: SourceCodeProps) {
  return (
    // Wrapped, because a keyboard can't scroll it sideways.
    <CodeBlock
      code={code}
      language={language}
      title={title}
      hasLanguageLabel={!title}
      hasCopyButton={hasCopyButton}
      hasLineNumbers={!!title}
      isWrapped
      size="sm"
      width="100%"
    />
  );
}

const markdownComponents: Partial<MarkdownComponents> = {
  code: ({ code, language }) => <SourceCode code={code} language={language} />,
  // The same sizes and lines as PanelSection.
  heading: ({ level, id, children }) =>
    level === 3 ? (
      <Heading level={4} accessibilityLevel={3} id={id} className="-mx-4 mt-4 mb-3 border-t border-border px-4 pt-4">
        {children}
      </Heading>
    ) : (
      <Heading level={level} id={id} className={level === 2 ? "mb-2" : "mt-3 mb-2"}>
        {children}
      </Heading>
    ),
};

export function DocsTab({ state, component, source }: AboutProps) {
  if (component === undefined) return null;
  // A folder added while the app is open has no source until the files are read again.
  if (!source) {
    return (
      <Section variant="transparent" padding={4}>
        <EmptyState isCompact title="Not loaded yet" description="Reload the page to see this component's files." />
      </Section>
    );
  }

  return (
    <VStack>
      <Section variant="transparent" padding={4}>
        {source.docs === null ? (
          <EmptyState isCompact title="No docs to show" description={`components/${component}/docs.md is missing or can't be read.`} />
        ) : (
          <Markdown headingLevelStart={2} density="compact" components={markdownComponents}>
            {source.docs}
          </Markdown>
        )}
      </Section>
      <PanelSection title="Uses">
        <Text>{usedNames(state, source.uses)}</Text>
      </PanelSection>
    </VStack>
  );
}

export function usedNames(state: EditorProps["state"], uses: string[]) {
  return uses.map((id) => own(state.components, id)?.name ?? id).join(", ") || "None";
}
