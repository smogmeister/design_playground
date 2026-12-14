import { Layout, LayoutContent, LayoutHeader } from "@astryxdesign/core/Layout";
import { useAnimatedLayout } from "@astryxdesign/core/hooks";
import { Tab, TabList } from "@astryxdesign/core/TabList";
import { useRef, useState } from "react";
import type { Sources } from "../lib/component-source";
import { own } from "../lib/schema";
import type { EditorProps } from "./editor";
import { ControlsTab } from "./tabs/controls";
import { DocsTab } from "./tabs/docs";
import { SpecsTab } from "./tabs/specs";

const PANEL = "inspector-panel";

/** The right panel, which only Focus shows. Every tab is about the selected preview. */
export function Inspector({ state, dispatch, sources }: EditorProps & { sources: Sources }) {
  const [tab, setTab] = useState("controls");
  // Kept here, so the sections of Specs stay as you left them when you switch tabs.
  const [openSpecs, setOpenSpecs] = useState(["settings"]);
  const panel = useRef<HTMLDivElement>(null);
  const animatedLayout = useAnimatedLayout({ containerRef: panel });
  const component = state.workspace.previews[state.workspace.selected]?.component;
  const about = { state, component, source: component === undefined ? undefined : own(sources, component) };

  return (
    <Layout
      header={
        <LayoutHeader padding={0} className="pt-2">
          <TabList role="tablist" aria-label="Component details" layout="fill" hasDivider value={tab} onChange={setTab}>
            <Tab id="tab-controls" value="controls" label="Controls" panelId={PANEL} />
            <Tab id="tab-docs" value="docs" label="Docs" panelId={PANEL} />
            <Tab id="tab-specs" value="specs" label="Specs" panelId={PANEL} />
          </TabList>
        </LayoutHeader>
      }
      content={
        // The key makes each tab start at the top.
        <LayoutContent
          key={tab}
          ref={panel}
          padding={0}
          // useAnimatedLayout reads its duration here. Astryx's 300 ms feels slow for something you open this often.
          className="[--duration-medium:var(--duration-medium-min)]"
          id={PANEL}
          role="tabpanel"
          aria-labelledby={`tab-${tab}`}
          tabIndex={0}
        >
          {tab === "controls" && <ControlsTab state={state} dispatch={dispatch} />}
          {tab === "docs" && <DocsTab {...about} />}
          {tab === "specs" && (
            <SpecsTab
              {...about}
              sources={sources}
              open={openSpecs}
              onOpenChange={setOpenSpecs}
              animatedLayout={animatedLayout}
            />
          )}
        </LayoutContent>
      }
    />
  );
}
