import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { HStack, Layout, LayoutContent, LayoutFooter, LayoutHeader, LayoutPanel, VStack } from "@astryxdesign/core/Layout";
import { List, ListItem } from "@astryxdesign/core/List";
import { MoreMenu } from "@astryxdesign/core/MoreMenu";
import { Tab, TabList } from "@astryxdesign/core/TabList";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useEffect, useRef, useState } from "react";
import { nameSchema, own, toId } from "../lib/schema";
import type { Saves } from "./autosave";
import type { EditorProps } from "./editor";
import { SaveMessages } from "./save-messages";
import { ColorFields, TypeFields } from "./style-fields";

type Props = EditorProps & { saves: Saves; isOpen: boolean; onOpenChange: (isOpen: boolean) => void };

const HEIGHT = "85dvh";
const NAME_ERROR = "Use 1 to 60 characters";
const parseName = (text: string) => nameSchema.safeParse(text).data;

/** Every change applies at once and is saved by itself. */
export function StylesModal({ state, dispatch, saves, isOpen, onOpenChange }: Props) {
  return (
    <Dialog isOpen={isOpen} onOpenChange={onOpenChange} width="min(920px, 95vw)" maxHeight={HEIGHT}>
      <VStack height={HEIGHT}>
        <Layout
          header={
            <>
              <DialogHeader title="Styles" hasDivider onOpenChange={onOpenChange} />
              {/* Also here, because the ones under the toolbar can't be seen or reached while this is open. */}
              {isOpen && <SaveMessages saves={saves} />}
            </>
          }
          // Starts again each time it opens, with the active style.
          content={isOpen && <StyleEditor state={state} dispatch={dispatch} />}
        />
      </VStack>
    </Dialog>
  );
}

/** A new style starts as a copy of `style`. */
type Naming = { action: "create" | "duplicate" | "rename"; style: string };

const PANEL = "styles-panel";

function StyleEditor({ state, dispatch }: EditorProps) {
  const { styles, workspace } = state;
  const [chosen, setChosen] = useState(workspace.activeStyle);
  const [tab, setTab] = useState("colours");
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
      dispatch(naming.action === "duplicate" ? { type: "duplicateStyle", style: naming.style, name } : { type: "createStyle", name });
      choose(toId(name, Object.keys(styles), "style")); // the id the store gives it
    }
    setNaming(null);
  };
  const askToDelete = (id: string) => {
    choose(id); // so the reason or the question is about the style you see
    if (id === workspace.activeStyle) setIsRefused(true);
    else setIsDeleting(true);
  };

  return (
    <>
      <Layout
        start={
          <LayoutPanel width={240} padding={3} hasDivider label="All styles">
            <VStack gap={3}>
              <List density="compact">
                {Object.entries(styles).map(([other, { name }]) => (
                  <ListItem
                    key={other}
                    label={name}
                    isSelected={other === id}
                    onClick={() => choose(other)}
                    endContent={
                      <MoreMenu
                        label={`Options for ${name}`}
                        size="sm"
                        alignment="end"
                        items={[
                          { label: "Rename", onClick: () => setNaming({ action: "rename", style: other }) },
                          { label: "Duplicate", onClick: () => setNaming({ action: "duplicate", style: other }) },
                          { type: "divider" },
                          { label: "Delete", variant: "destructive", onClick: () => askToDelete(other) },
                        ]}
                      />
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
                      description="It is the active style, so choose another one in the toolbar first."
                    />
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
      {naming && (
        <NameDialog
          action={naming.action}
          source={styles[naming.style]?.name ?? ""}
          onSubmit={submitName}
          onClose={() => setNaming(null)}
        />
      )}
      <AlertDialog
        isOpen={isDeleting}
        onOpenChange={setIsDeleting}
        title={`Delete ${style.name}?`}
        description="Its file is removed from the styles folder. You can't undo this here."
        actionLabel="Delete style"
        onAction={() => {
          setIsDeleting(false);
          dispatch({ type: "deleteStyle", style: id });
        }}
      />
    </>
  );
}

const nameDialogs = {
  create: { title: "New style", submit: "Create style", initialName: () => "" },
  duplicate: { title: "Duplicate style", submit: "Create style", initialName: (source: string) => `${source} copy` },
  rename: { title: "Rename style", submit: "Rename", initialName: (source: string) => source },
};

type NameDialogProps = { action: Naming["action"]; source: string; onSubmit: (name: string) => void; onClose: () => void };

function NameDialog({ action, source, onSubmit, onClose }: NameDialogProps) {
  const { title, submit: submitLabel, initialName } = nameDialogs[action];
  const subtitle = action === "rename" ? undefined : `Starts as a copy of ${source}.`;
  const [text, setText] = useState(() => initialName(source));
  const [hasTried, setHasTried] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  // Not hasAutoFocus: in development React runs effects twice, and the second time the title takes the focus.
  useEffect(() => input.current?.focus(), []);

  const name = parseName(text);
  const submit = () => (name === undefined ? setHasTried(true) : onSubmit(name));
  return (
    <Dialog isOpen purpose="form" onOpenChange={onClose}>
      <Layout
        height="auto"
        header={<DialogHeader title={title} subtitle={subtitle} onOpenChange={onClose} />}
        content={
          <LayoutContent>
            <TextInput
              label="Name"
              width="100%"
              ref={input}
              value={text}
              status={hasTried && name === undefined ? { type: "error", message: NAME_ERROR } : undefined}
              onChange={setText}
              onKeyDown={(event) => {
                if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
                event.preventDefault(); // the focus goes back to the button, which would get this Enter too
                submit();
              }}
            />
          </LayoutContent>
        }
        footer={
          <LayoutFooter>
            <HStack gap={2} hAlign="end">
              <Button label="Cancel" variant="ghost" onClick={onClose} />
              <Button label={submitLabel} variant="primary" onClick={submit} />
            </HStack>
          </LayoutFooter>
        }
      />
    </Dialog>
  );
}
