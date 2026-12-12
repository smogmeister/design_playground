import { EmptyState } from "@astryxdesign/core/EmptyState";
import { SideNav, SideNavItem, SideNavSection } from "@astryxdesign/core/SideNav";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useState } from "react";
import type { Group } from "../lib/schema";
import type { EditorProps } from "./editor";

const groups: Record<Group, string> = { atom: "Atoms", molecule: "Molecules", organism: "Organisms" };

export function Sidebar({ state, dispatch }: EditorProps) {
  const [search, setSearch] = useState("");
  const { view, previews, selected } = state.workspace;
  const query = search.trim().toLowerCase();
  const found = Object.entries(state.components)
    .filter(([id, { name }]) => name.toLowerCase().includes(query) || id.includes(query))
    .sort(([, a], [, b]) => a.name.localeCompare(b.name, "en"));

  const open = (component: string) => {
    dispatch({ type: "show", component, look: null });
    if (view === "grid") dispatch({ type: "grid", target: { component } });
  };

  return (
    <SideNav
      aria-label="Components"
      topContent={
        <TextInput
          label="Search components"
          isLabelHidden
          type="search"
          placeholder="Search components"
          startIcon="search"
          hasClear
          value={search}
          onChange={setSearch}
        />
      }
    >
      {(Object.keys(groups) as Group[]).map((group) => {
        const items = found.filter(([, component]) => component.group === group);
        if (items.length === 0) return null;
        return (
          <SideNavSection key={group} title={groups[group]}>
            {items.map(([id, { name }]) => (
              <SideNavItem
                key={id}
                label={name}
                isSelected={previews[selected]?.component === id}
                onClick={() => open(id)}
              />
            ))}
          </SideNavSection>
        );
      })}
      {found.length === 0 && query !== "" && (
        <EmptyState
          role="status"
          isCompact
          title="No components found"
          description={`Nothing matches “${search.trim()}”.`}
        />
      )}
    </SideNav>
  );
}
