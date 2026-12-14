import { VStack } from "@astryxdesign/core/Layout";
import { Section } from "@astryxdesign/core/Section";
import { Heading } from "@astryxdesign/core/Text";
import type { ReactNode } from "react";

/** One block of the right panel, with a line above it. Controls and Docs use it. Specs has an accordion that looks the same. */
export function PanelSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Section variant="transparent" padding={4} dividers={["top"]}>
      <VStack gap={3}>
        <Heading level={4} accessibilityLevel={3}>
          {title}
        </Heading>
        {children}
      </VStack>
    </Section>
  );
}
