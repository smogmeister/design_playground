import { CodeBlock } from "@astryxdesign/core/CodeBlock";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { VStack } from "@astryxdesign/core/Layout";
import { Markdown, type MarkdownComponents } from "@astryxdesign/core/Markdown";
import { Heading, Text } from "@astryxdesign/core/Text";
import { own } from "../../lib/schema";
import type { EditorProps } from "../editor";

/** What page.tsx reads from a component's folder for the Docs and Specs tabs. Null when a file is missing. */
export type ComponentSource = { docs: string | null; code: string | null; uses: string[] };
export type Sources = Record<string, ComponentSource>;

/** `component` is the selected preview's, and `source` what page.tsx read from its folder. */
export type AboutProps = { state: EditorProps["state"]; component?: string; source?: ComponentSource };

/** Read-only, also without the copy button that Astryx adds by default. */
export function SourceCode({ code, language, title }: { code: string; language?: string; title?: string }) {
  return (
    // Wrapped, because a keyboard can't scroll it sideways.
    <CodeBlock
      code={code}
      language={language}
      title={title}
      hasLanguageLabel={!title}
      hasCopyButton={false}
      hasLineNumbers={!!title}
      isWrapped
      size="sm"
      width="100%"
    />
  );
}

const markdownComponents: Partial<MarkdownComponents> = { code: SourceCode };

export function DocsTab({ state, component, source }: AboutProps) {
  if (component === undefined) return null;
  // A folder added while the app is open has no source until the files are read again.
  if (!source) return <EmptyState isCompact title="Not loaded yet" description="Reload the page to see this component's files." />;

  return (
    <VStack gap={6} paddingBlockStart={4}>
      {source.docs === null ? (
        <EmptyState isCompact title="No docs to show" description={`components/${component}/docs.md is missing or can't be read.`} />
      ) : (
        <Markdown headingLevelStart={2} density="compact" components={markdownComponents}>
          {source.docs}
        </Markdown>
      )}
      {source.uses.length > 0 && (
        <VStack gap={2}>
          <Heading level={3}>Uses</Heading>
          <Text>{usedNames(state, source.uses)}</Text>
        </VStack>
      )}
    </VStack>
  );
}

export function usedNames(state: EditorProps["state"], uses: string[]) {
  return uses.map((id) => own(state.components, id)?.name ?? id).join(", ") || "None";
}
