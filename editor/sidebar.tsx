import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Icon } from "@astryxdesign/core/Icon";
import { IconButton } from "@astryxdesign/core/IconButton";
import { HStack } from "@astryxdesign/core/Layout";
import { MoreMenu } from "@astryxdesign/core/MoreMenu";
import { SideNav, SideNavItem, SideNavSection } from "@astryxdesign/core/SideNav";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { Group } from "../lib/schema";
import type { Saves } from "./autosave";
import type { EditorProps } from "./editor";
import { ModalPresence } from "./modal-presence";
import { NameDialog } from "./name-dialog";
import { nameOf, parentOf } from "./store";

const groups: Record<Group, string> = { atom: "Atoms", molecule: "Molecules", organism: "Organisms" };

/**
 * The line from a component to its variations, drawn in each row's indent. `before` comes down from the row
 * above and curves to the name. `after` goes on from where that curve starts, so the last one has none.
 */
const branch =
  "relative before:pointer-events-none before:absolute before:start-1 before:top-0 before:bottom-1/2 before:w-3 before:rounded-es-md before:border-s before:border-b before:border-border-strong/50";
const branchGoesOn =
  "after:pointer-events-none after:absolute after:start-1 after:top-1/2 after:-mt-2 after:bottom-0 after:border-s after:border-border-strong/50";

/**
 * Makes a name only as wide as its text, so the fold button can sit right behind it. `after` covers the whole
 * row, so a click anywhere else still shows the component. The row's own buttons are `relative` to stay above it.
 */
const besideFold = "flex-initial after:absolute after:inset-0 [&+span]:grow";

/** Hidden until you need it: on hover, with the keyboard, while the menu is open, and always on a touch screen. */
const rowMenu =
  "relative ms-auto opacity-0 transition-opacity in-[.astryx-side-nav-item:hover]:opacity-100 has-focus-visible:opacity-100 has-[[aria-haspopup][aria-expanded=true]]:opacity-100 pointer-coarse:opacity-100";

type Open = { dialog: "rename" | "copy" | "delete"; component: string };

export function Sidebar({ state, dispatch, saves }: EditorProps & { saves: Saves }) {
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState<Open | null>(null);
  const [folded, setFolded] = useState<string[]>([]);
  const rows = useRef(new Map<string, HTMLElement | null>());
  const searchField = useRef<HTMLInputElement>(null);
  const { view, previews, selected } = state.workspace;
  const query = search.trim().toLowerCase();

  const name = (id: string) => nameOf(state, id);
  const matches = (id: string) => name(id).toLowerCase().includes(query) || id.includes(query);
  const sorted = Object.keys(state.components).sort((a, b) => name(a).localeCompare(name(b), "en"));
  // A variation that matches brings its component along, so you can see where it belongs.
  const found = sorted
    .filter((id) => parentOf(state, id) === undefined)
    .map((id) => {
      const variations = sorted.filter((other) => parentOf(state, other) === id);
      return { id, variations: matches(id) ? variations : variations.filter(matches) };
    })
    .filter(({ id, variations }) => matches(id) || variations.length > 0);

  const show = (component: string) => {
    dispatch({ type: "show", component });
    if (view === "grid") dispatch({ type: "grid", target: { component } });
  };
  const item = (id: string) => ({
    label: name(id),
    isSelected: previews[selected]?.component === id,
    onClick: () => show(id),
  });
  const buttons = (id: string, isVariation: boolean, canFold = false) => (
    <>
      {canFold && (
        <IconButton
          className="relative -ms-2"
          label={folded.includes(id) ? `Show variations of ${name(id)}` : `Hide variations of ${name(id)}`}
          variant="ghost"
          aria-expanded={!folded.includes(id)}
          icon={
            <Icon
              icon="chevronDown"
              className={`transition-[rotate] motion-reduce:transition-none ${folded.includes(id) ? "-rotate-90" : ""}`}
            />
          }
          onClick={() => setFolded(folded.includes(id) ? folded.filter((other) => other !== id) : [...folded, id])}
        />
      )}
      <HStack className={rowMenu}>
        <MoreMenu
          label={`Options for ${name(id)}`}
          alignment="end"
          items={[
            { label: "Rename", onClick: () => setOpen({ dialog: "rename", component: id }) },
            { label: isVariation ? "Duplicate" : "New variation", onClick: () => setOpen({ dialog: "copy", component: id }) },
            { type: "divider" },
            { label: "Delete", variant: "destructive", onClick: () => setOpen({ dialog: "delete", component: id }) },
          ]}
        />
      </HStack>
    </>
  );

  return (
    <>
      <SideNav
        aria-label="Components"
        className="[&_.astryx-side-nav-item]:relative"
        topContent={
          <TextInput
            ref={searchField}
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
          const items = found.filter(({ id }) => state.components[id].group === group);
          if (items.length === 0) return null;
          return (
            <SideNavSection key={group} title={groups[group]}>
              {items.map(({ id, variations }) => {
                // A search always shows what it found, so there is nothing to fold then.
                const canFold = variations.length > 0 && query === "";
                return (
                  <SideNavItem
                    key={id}
                    ref={(row: HTMLElement | null) => void rows.current.set(id, row)}
                    {...item(id)}
                    className={canFold ? besideFold : undefined}
                    // Astryx's own fold button points up and down, and has other corners than our buttons.
                    collapsible={false}
                    actions={buttons(id, false, canFold)}
                  >
                    {variations.length > 0 &&
                      (query !== "" || !folded.includes(id)) &&
                      variations.map((variation, index) => (
                        <SideNavItem
                          key={variation}
                          {...item(variation)}
                          className={index < variations.length - 1 ? `${branch} ${branchGoesOn}` : branch}
                          actions={buttons(variation, true)}
                        />
                      ))}
                  </SideNavItem>
                );
              })}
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

      <ModalPresence isOpen={open !== null}>
        {(isOpen) =>
          open && (
            <>
              {open.dialog === "rename" && (
                <NameDialog
                  isOpen={isOpen}
                  title={`Rename ${name(open.component)}`}
                  submitLabel="Rename"
                  initialName={name(open.component)}
                  onSubmit={(name) => {
                    dispatch({ type: "renameComponent", component: open.component, name });
                    setOpen(null);
                  }}
                  onClose={() => setOpen(null)}
                />
              )}
              {open.dialog === "copy" && (
                <NameDialog
                  isOpen={isOpen}
                  title={`New variation of ${name(parentOf(state, open.component) ?? open.component)}`}
                  subtitle={`Starts as a copy of ${name(open.component)}, with its own code.`}
                  submitLabel="Create variation"
                  initialName={parentOf(state, open.component) === undefined ? "" : `${name(open.component)} copy`}
                  onSubmit={async (name) => {
                    const problem = await saves.copy(open.component, name);
                    if (problem !== undefined) return problem;
                    const parent = parentOf(state, open.component) ?? open.component;
                    setFolded((folded) => folded.filter((id) => id !== parent)); // so you can see the new one
                    setOpen(null);
                  }}
                  onClose={() => setOpen(null)}
                />
              )}
              {open.dialog === "delete" && (
                <DeleteDialog
                  isOpen={isOpen}
                  name={name(open.component)}
                  isVariation={parentOf(state, open.component) !== undefined}
                  variations={sorted.filter((id) => parentOf(state, id) === open.component).length}
                  onDelete={async () => {
                    const parent = parentOf(state, open.component);
                    const problem = await saves.remove(open.component);
                    if (problem !== undefined) return problem;
                    // The menu button that opened this is gone, so the focus moves to the component it belonged to, or to the search.
                    flushSync(() => setOpen(null));
                    (parent === undefined ? searchField.current : rows.current.get(parent))?.focus();
                  }}
                  onClose={() => setOpen(null)}
                />
              )}
            </>
          )
        }
      </ModalPresence>
    </>
  );
}

/** `onDelete` closes the dialog, or answers with the reason why it didn't work. */
type DeleteDialogProps = {
  isOpen: boolean;
  name: string;
  isVariation: boolean;
  /** How many variations go with it. */
  variations: number;
  onDelete: () => Promise<string | undefined>;
  onClose: () => void;
};

function DeleteDialog({ isOpen, onDelete, onClose, ...current }: DeleteDialogProps) {
  // The deleted component loses its name and variations before this has closed.
  const [{ name, isVariation, variations }] = useState(current);
  const [problem, setProblem] = useState<string>();
  const [isBusy, setIsBusy] = useState(false);
  const remove = async () => {
    setIsBusy(true);
    setProblem(await onDelete());
    setIsBusy(false);
  };
  return (
    <AlertDialog
      isOpen={isOpen}
      onOpenChange={onClose}
      title={problem === undefined ? `Delete ${name}?` : `${name} was not deleted`}
      description={
        problem ??
        (variations === 0
          ? "Its folder moves to .trash in the project. To get it back, move the folder to components again."
          : `This also deletes its ${variations === 1 ? "variation" : `${variations} variations`}. The folders move to .trash in the project. To get them back, move the folders to components again.`)
      }
      actionLabel={problem === undefined ? (isVariation ? "Delete variation" : "Delete component") : "Try again"}
      isActionLoading={isBusy}
      onAction={() => void remove()}
    />
  );
}
