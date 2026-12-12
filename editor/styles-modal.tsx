import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Grid } from "@astryxdesign/core/Grid";
import { HStack, Layout, LayoutContent, LayoutFooter, LayoutPanel, VStack } from "@astryxdesign/core/Layout";
import { List, ListItem } from "@astryxdesign/core/List";
import { Heading, Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { nameSchema, own, styleUses, toId, type Group, type StyleUse } from "../lib/schema";
import type { Saves } from "./autosave";
import type { EditorProps } from "./editor";
import { PreviewFrame } from "./preview-frame";
import { SaveMessages } from "./save-messages";
import { previewState, type EditorState } from "./store";
import { CheckedInput, ColorFields, TypeFields } from "./style-fields";

type Props = EditorProps & { saves: Saves; isOpen: boolean; onOpenChange: (isOpen: boolean) => void };

const HEIGHT = "85dvh";
const NAME_ERROR = "Use 1 to 60 characters";
const parseName = (text: string) => nameSchema.safeParse(text).data;

/** Every change applies at once and is saved by itself. */
export function StylesModal({ state, dispatch, saves, isOpen, onOpenChange }: Props) {
  return (
    <Dialog isOpen={isOpen} onOpenChange={onOpenChange} width="min(1360px, 95vw)" maxHeight={HEIGHT}>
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

/** `from` is the style that the new one starts as a copy of. */
type Naming = { from: string; isDuplicate: boolean };

function StyleEditor({ state, dispatch }: EditorProps) {
  const { styles, looks, workspace } = state;
  const [chosen, setChosen] = useState(workspace.activeStyle);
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
  const create = (name: string) => {
    if (!naming) return;
    dispatch(naming.isDuplicate ? { type: "duplicateStyle", style: naming.from, name } : { type: "createStyle", name });
    choose(toId(name, Object.keys(styles), "style")); // the id the store gives it
    setNaming(null);
  };
  const uses = styleUses(id, workspace, looks);

  return (
    <>
      <Layout
        start={
          <LayoutPanel width={220} padding={3} hasDivider label="All styles">
            <VStack gap={3}>
              <List density="compact">
                {Object.entries(styles).map(([other, { name }]) => (
                  <ListItem key={other} label={name} isSelected={other === id} onClick={() => choose(other)} />
                ))}
              </List>
              <Button label="New style" onClick={() => setNaming({ from: workspace.activeStyle, isDuplicate: false })} />
            </VStack>
          </LayoutPanel>
        }
        content={
          <LayoutContent padding={4}>
            {/* The keys drop half-typed values when another style is shown. */}
            <VStack gap={6}>
              <VStack gap={3}>
                <HStack gap={2} vAlign="end">
                  <CheckedInput
                    key={id}
                    label="Name"
                    width="100%"
                    value={style.name}
                    parse={parseName}
                    error={NAME_ERROR}
                    onChange={(name) => dispatch({ type: "renameStyle", style: id, name })}
                  />
                  <Button label="Duplicate" className="shrink-0" onClick={() => setNaming({ from: id, isDuplicate: true })} />
                  <Button
                    label="Delete"
                    className="shrink-0"
                    onClick={() => (uses.length > 0 ? setIsRefused(true) : setIsDeleting(true))}
                  />
                </HStack>
                {isRefused && uses.length > 0 && (
                  <Banner
                    role="alert"
                    status="warning"
                    title={`${style.name} can't be deleted, because it is still used`}
                    description={uses.map((use) => describeUse(use, state)).join(" ")}
                  />
                )}
              </VStack>
              <Fields title="Colours">
                <ColorFields key={id} values={style.colors} onChange={(values) => dispatch({ type: "editStyle", style: id, values })} />
              </Fields>
              <Fields title="Typography">
                <TypeFields key={id} values={style.type} onChange={(values) => dispatch({ type: "editStyle", style: id, values })} />
              </Fields>
            </VStack>
          </LayoutContent>
        }
        end={
          // In a narrow window the fields keep their room, and the previews stack.
          <LayoutPanel width="min(50%, 100% - 670px)" padding={4} hasDivider label="Previews">
            <Previews state={state} style={id} />
          </LayoutPanel>
        }
      />
      {naming && (
        <NameDialog
          title={naming.isDuplicate ? "Duplicate style" : "New style"}
          source={styles[naming.from]?.name ?? ""}
          initialName={naming.isDuplicate ? `${styles[naming.from]?.name} copy` : ""}
          onCreate={create}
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

function Fields({ title, children }: { title: string; children: ReactNode }) {
  return (
    <VStack gap={2}>
      <Heading level={3}>{title}</Heading>
      {children}
    </VStack>
  );
}

// Room for one component at its defaults. A taller one scrolls.
const previewHeights: Record<Group, number> = { atom: 120, molecule: 300, organism: 480 };

/** Every component at its defaults, in light and dark. */
function Previews({ state, style }: { state: EditorState; style: string }) {
  return (
    <VStack gap={4}>
      {Object.entries(state.components).map(([component, { name, group, states }]) => (
        <VStack key={component} gap={2}>
          <Text weight="medium">{name}</Text>
          <Grid columns={{ minWidth: 240, max: 2 }} gap={2}>
            {(["light", "dark"] as const).map((mode) => {
              const shown = previewState(state, { component, look: null, drafts: {}, state: states[0] }, { style, mode });
              return (
                shown && (
                  <VStack key={mode} height={previewHeights[group]} className="overflow-hidden rounded-lg border border-border">
                    <PreviewFrame title={`${name}, ${mode}`} state={shown} width="full" zoom={1} loading="lazy" />
                  </VStack>
                )
              );
            })}
          </Grid>
        </VStack>
      ))}
    </VStack>
  );
}

type NameDialogProps = { title: string; source: string; initialName: string; onCreate: (name: string) => void; onClose: () => void };

function NameDialog({ title, source, initialName, onCreate, onClose }: NameDialogProps) {
  const [text, setText] = useState(initialName);
  const [hasTried, setHasTried] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  // Not hasAutoFocus: in development React runs effects twice, and the second time the title takes the focus.
  useEffect(() => input.current?.focus(), []);

  const name = parseName(text);
  const submit = () => (name === undefined ? setHasTried(true) : onCreate(name));
  return (
    <Dialog isOpen purpose="form" onOpenChange={onClose}>
      <Layout
        height="auto"
        header={<DialogHeader title={title} subtitle={`Starts as a copy of ${source}.`} onOpenChange={onClose} />}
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
              <Button label="Create style" variant="primary" onClick={submit} />
            </HStack>
          </LayoutFooter>
        }
      />
    </Dialog>
  );
}

function describeUse(use: StyleUse, { components, looks, workspace }: EditorState): string {
  if (use.where === "toolbar") return "It is the active style, so choose another one in the toolbar first.";
  const component = own(components, use.component)?.name ?? use.component;
  const look = use.look === null ? undefined : (own(own(looks, use.component) ?? {}, use.look)?.name ?? use.look);
  if (use.where === "look") return `The look “${look}” of ${component} uses it.`;
  const preview = workspace.previews.length > 1 ? ` in preview ${use.preview + 1}` : "";
  return `Your changes to ${look ? `the look “${look}” of ${component}` : component}${preview} use it.`;
}
