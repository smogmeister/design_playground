import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { HStack, Layout, LayoutContent, LayoutHeader, LayoutPanel, VStack } from "@astryxdesign/core/Layout";
import { List, ListItem } from "@astryxdesign/core/List";
import { MoreMenu } from "@astryxdesign/core/MoreMenu";
import { Tab, TabList } from "@astryxdesign/core/TabList";
import { Text } from "@astryxdesign/core/Text";
import { useRef, useState } from "react";
import { own } from "../lib/schema";
import type { Saves } from "./autosave";
import type { EditorProps } from "./editor";
import { ModalPresence } from "./modal-presence";
import { NameDialog } from "./name-dialog";
import { SaveMessages } from "./save-messages";
import { currentMode } from "./store";
import { StyleDots } from "./style-dots";
import { ColorFields, TypeFields } from "./style-fields";

type Props = EditorProps & { saves: Saves; isOpen: boolean; onOpenChange: (isOpen: boolean) => void };

const HEIGHT = "min(760px, 85dvh)";

/** Every change applies at once and is saved by itself. Mounted each time it opens, so it starts with the active style. */
export function StylesModal({ state, dispatch, saves, isOpen, onOpenChange }: Props) {
  return (
    <Dialog isOpen={isOpen} onOpenChange={onOpenChange} width="min(920px, 95vw)" maxHeight={HEIGHT}>
      <VStack height={HEIGHT}>
        <Layout
          header={
            <>
              <DialogHeader title="Styles" hasDivider onOpenChange={onOpenChange} />
              {/* Also here, because the ones under the toolbar can't be seen or reached while this is open. */}
              <SaveMessages saves={saves} />
            </>
          }
          content={<StyleEditor state={state} dispatch={dispatch} saves={saves} />}
        />
      </VStack>
    </Dialog>
  );
}

/** A new style starts as a copy of `style`. */
type Naming = { action: "create" | "duplicate" | "rename"; style: string };

const PANEL = "style-values";

function StyleEditor({ state, dispatch, saves }: EditorProps & { saves: Saves }) {
  const { styles, workspace } = state;
  const [chosen, setChosen] = useState(workspace.activeStyle);
  const [tab, setTab] = useState("colours");
  const panel = useRef<HTMLDivElement>(null);
  const [naming, setNaming] = useState<Naming | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isRefused, setIsRefused] = useState(false);

  // The chosen style can disappear, here or on disk.
  const id = own(styles, chosen) ? chosen : workspace.activeStyle;
  const style = own(styles, id);
  if (!style) return <EmptyState title="No styles yet" description="Ask Claude Code to add one to the styles folder." />;

  const choose = (id: string) => {
    setChosen(id);
    setIsRefused(false);
  };
  const submitName = (name: string) => {
    if (!naming) return;
    if (naming.action === "rename") dispatch({ type: "renameStyle", style: naming.style, name });
    else {
      const id = saves.newStyleId(name);
      dispatch({ type: "addStyle", id, from: naming.style, name });
      choose(id);
    }
    setNaming(null);
  };
  const source = (naming && own(styles, naming.style)?.name) ?? "";
  const askToDelete = (id: string) => {
    choose(id); // so the reason or the question is about the style you see
    if (id === workspace.activeStyle) setIsRefused(true);
    else setIsDeleting(true);
  };

  return (
    <>
      <Layout
        start={
          <LayoutPanel width={280} padding={3} hasDivider label="All styles">
            <VStack gap={3}>
              <List density="compact">
                {Object.entries(styles).map(([other, style]) => (
                  <ListItem
                    key={other}
                    label={style.name}
                    startContent={<StyleDots style={style} mode={currentMode(state)} />}
                    isSelected={other === id}
                    onClick={() => choose(other)}
                    endContent={
                      <HStack gap={2} vAlign="center">
                        {other === workspace.activeStyle && <Text type="supporting">Active</Text>}
                        <MoreMenu
                          label={`Options for ${style.name}`}
                          size="sm"
                          alignment="end"
                          items={[
                            { label: "Rename", onClick: () => setNaming({ action: "rename", style: other }) },
                            { label: "Duplicate", onClick: () => setNaming({ action: "duplicate", style: other }) },
                            { type: "divider" },
                            { label: "Delete", variant: "destructive", onClick: () => askToDelete(other) },
                          ]}
                        />
                      </HStack>
                    }
                  />
                ))}
              </List>
              <Button label="New style" onClick={() => setNaming({ action: "create", style: workspace.activeStyle })} />
            </VStack>
          </LayoutPanel>
        }
        content={
          <Layout
            header={
              <LayoutHeader padding={0} className="pt-2">
                <TabList role="tablist" aria-label={`Values of ${style.name}`} hasDivider value={tab} onChange={setTab}>
                  <Tab id="styles-tab-colours" value="colours" label="Colours" panelId={PANEL} />
                  <Tab id="styles-tab-typography" value="typography" label="Typography" panelId={PANEL} />
                </TabList>
              </LayoutHeader>
            }
            content={
              // The key makes each tab start at the top, and drops half-typed values when another style is shown.
              <LayoutContent
                key={`${id} ${tab}`}
                ref={panel}
                padding={4}
                className="overscroll-contain"
                id={PANEL}
                role="tabpanel"
                aria-labelledby={`styles-tab-${tab}`}
                tabIndex={0}
              >
                <VStack gap={4}>
                  {isRefused && id === workspace.activeStyle && (
                    <Banner
                      role="alert"
                      status="warning"
                      title={`${style.name} can't be deleted, because it is still used`}
                      description="It is the active style, so use another one first."
                    />
                  )}
                  {id !== workspace.activeStyle && (
                    <HStack gap={3} vAlign="center" hAlign="between">
                      <Text type="supporting">The previews use another style, so they don't show changes to this one.</Text>
                      <Button
                        label="Use this style"
                        variant="primary"
                        className="shrink-0"
                        onClick={() => {
                          panel.current?.focus({ preventScroll: true }); // the button is about to disappear
                          dispatch({ type: "activeStyle", style: id });
                        }}
                      />
                    </HStack>
                  )}
                  {tab === "colours" && (
                    <ColorFields
                      values={style.colors}
                      names={style.colorNames}
                      onChange={(values) => dispatch({ type: "editStyle", style: id, values })}
                      onRename={(color, name) => dispatch({ type: "renameColor", style: id, color, name })}
                    />
                  )}
                  {tab === "typography" && (
                    <TypeFields values={style.type} onChange={(values) => dispatch({ type: "editStyle", style: id, values })} />
                  )}
                </VStack>
              </LayoutContent>
            }
          />
        }
      />
      <ModalPresence isOpen={naming !== null}>
        {(isOpen) =>
          naming && (
            <NameDialog
              isOpen={isOpen}
              {...nameDialogs[naming.action]}
              initialName={nameDialogs[naming.action].initialName(source)}
              taken={Object.entries(styles).flatMap(([id, { name }]) =>
                naming.action === "rename" && id === naming.style ? [] : name,
              )}
              subtitle={naming.action === "rename" ? undefined : `Starts as a copy of ${source}.`}
              onSubmit={submitName}
              onClose={() => setNaming(null)}
            />
          )
        }
      </ModalPresence>
      {/* Keeps the deleted style's name in the title while it closes. */}
      <ModalPresence isOpen={isDeleting}>
        {(isOpen) => (
          <AlertDialog
            isOpen={isOpen}
            onOpenChange={setIsDeleting}
            title={`Delete ${style.name}?`}
            description="Its file moves to .trash in the project. To get it back, move the file to styles again."
            actionLabel="Delete style"
            onAction={() => {
              setIsDeleting(false);
              dispatch({ type: "deleteStyle", style: id });
            }}
          />
        )}
      </ModalPresence>
    </>
  );
}

const nameDialogs = {
  create: { title: "New style", submitLabel: "Create style", initialName: () => "" },
  duplicate: { title: "Duplicate style", submitLabel: "Create style", initialName: (source: string) => `${source} copy` },
  rename: { title: "Rename style", submitLabel: "Rename", initialName: (source: string) => source },
};
