import { Layout, LayoutContent, LayoutHeader } from "@astryxdesign/core/Layout";
import { Tab, TabList } from "@astryxdesign/core/TabList";
import { useState } from "react";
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
        <LayoutContent key={tab} padding={0} id={PANEL} role="tabpanel" aria-labelledby={`tab-${tab}`} tabIndex={0}>
          {tab === "controls" && <ControlsTab state={state} dispatch={dispatch} />}
          {tab === "docs" && <DocsTab {...about} />}
          {tab === "specs" && <SpecsTab {...about} />}
        </LayoutContent>
      }
    />
  );
}
