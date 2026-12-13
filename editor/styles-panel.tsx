import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Icon } from "@astryxdesign/core/Icon";
import { IconButton } from "@astryxdesign/core/IconButton";
import { HStack, Layout, LayoutContent, LayoutHeader, VStack } from "@astryxdesign/core/Layout";
import { List, ListItem } from "@astryxdesign/core/List";
import { MoreMenu } from "@astryxdesign/core/MoreMenu";
import { Section } from "@astryxdesign/core/Section";
import { Tab, TabList } from "@astryxdesign/core/TabList";
import { Heading, Text } from "@astryxdesign/core/Text";
import { useEffect, useRef, useState } from "react";
import { own } from "../lib/schema";
import type { Saves } from "./autosave";
import type { EditorProps } from "./editor";
import { ModalPresence } from "./modal-presence";
import { NameDialog } from "./name-dialog";
import { currentMode } from "./store";
import { StyleDots } from "./style-dots";
import { ColorFields, TypeFields } from "./style-fields";
import { PanelSection } from "./tabs/section";

type Props = EditorProps & { saves: Saves; onClose: () => void };

/**
 * Takes the place of the component details, so the previews stay in view. Every change applies at once and is
 * saved by itself. Mounted each time it opens, so it starts with the active style.
 */
export function StylesPanel({ state, dispatch, saves, onClose }: Props) {
  const title = useRef<HTMLHeadingElement>(null);
  // After the menu that opened it has given the focus back to its button.
  useEffect(() => {
    const frame = requestAnimationFrame(() => title.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <Layout
      header={
        <LayoutHeader hasDivider padding={2}>
          <HStack hAlign="between" vAlign="center" className="ps-2">
            <Heading ref={title} level={2} tabIndex={-1} className="outline-none">
              Styles
            </Heading>
            <IconButton label="Close styles" tooltip="Close" variant="ghost" icon={<Icon icon="close" />} onClick={onClose} />
          </HStack>
        </LayoutHeader>
      }
      content={<StyleEditor state={state} dispatch={dispatch} saves={saves} />}
    />
  );
}

/** A new style starts as a copy of `style`. */
type Naming = { action: "create" | "duplicate" | "rename"; style: string };

const PANEL = "styles-panel";

function StyleEditor({ state, dispatch, saves }: Omit<Props, "onClose">) {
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
      <LayoutContent padding={0} className="overscroll-contain">
        <Section variant="transparent" padding={3}>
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
        </Section>
        <PanelSection title={style.name}>
          {isRefused && id === workspace.activeStyle && (
            <Banner
              role="alert"
              status="warning"
              title={`${style.name} can't be deleted, because it is still used`}
              description="It is the active style, so choose another one in the toolbar first."
            />
          )}
          {id !== workspace.activeStyle && (
            <>
              <Text type="supporting">The previews use another style, so you won't see changes to this one yet.</Text>
              <Button
                label="Use this style"
                variant="primary"
                onClick={() => {
                  panel.current?.focus({ preventScroll: true }); // the button is about to disappear
                  dispatch({ type: "activeStyle", style: id });
                }}
              />
            </>
          )}
        </PanelSection>
        <TabList role="tablist" aria-label={`Values of ${style.name}`} layout="fill" hasDivider value={tab} onChange={setTab}>
          <Tab id="styles-tab-colours" value="colours" label="Colours" panelId={PANEL} />
          <Tab id="styles-tab-typography" value="typography" label="Typography" panelId={PANEL} />
        </TabList>
        {/* The key drops half-typed values when another style is shown. */}
        <VStack
          key={`${id} ${tab}`}
          gap={4}
          padding={3}
          ref={panel}
          id={PANEL}
          role="tabpanel"
          aria-labelledby={`styles-tab-${tab}`}
          tabIndex={0}
        >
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
